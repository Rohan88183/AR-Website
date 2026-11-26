import { db, getSetting, writeAuditLog } from '../db/database.js';
import { generateId, validateGstinFormat } from './security.js';

export interface TaxCalculation {
  gstEnabled: boolean;
  documentType: 'tax_invoice' | 'payment_receipt';
  subtotalInr: number;
  discountInr: number;
  taxableValueInr: number;
  cgstInr: number;
  sgstInr: number;
  igstInr: number;
  totalInr: number;
  gstRatePercent: number;
  issuerGstin: string | null;
  issuerState: string;
}

export function calculateOrderTotals(params: {
  baseAmountInr: number;
  discountInr?: number;
  buyerState?: string | null;
}): TaxCalculation {
  const gstEnabled = Boolean(getSetting('gst_enabled', false));
  const operatorGstin = String(getSetting('operator_gstin', '')).trim().toUpperCase();
  const operatorState = String(getSetting('operator_state', 'Maharashtra')).trim();
  const gstRate = Number(getSetting('gst_rate_percent', 18));

  const subtotal = Math.max(0, Number(params.baseAmountInr) || 0);
  const discount = Math.min(subtotal, Math.max(0, Number(params.discountInr) || 0));
  const taxable = Math.max(0, Number((subtotal - discount).toFixed(2)));

  // Crucial compliance rule: never charge GST or generate a GST tax invoice unless
  // operator GST is explicitly enabled AND a structurally valid GSTIN is configured.
  const canApplyGst = gstEnabled && operatorGstin.length > 0 && validateGstinFormat(operatorGstin);

  if (!canApplyGst) {
    return {
      gstEnabled: false,
      documentType: 'payment_receipt',
      subtotalInr: subtotal,
      discountInr: discount,
      taxableValueInr: taxable,
      cgstInr: 0,
      sgstInr: 0,
      igstInr: 0,
      totalInr: taxable,
      gstRatePercent: 0,
      issuerGstin: null,
      issuerState: operatorState,
    };
  }

  const buyerStateClean = (params.buyerState || '').trim().toLowerCase();
  const sameState = buyerStateClean !== '' && buyerStateClean === operatorState.toLowerCase();

  let cgst = 0;
  let sgst = 0;
  let igst = 0;

  if (sameState) {
    const halfRate = gstRate / 2;
    cgst = Number(((taxable * halfRate) / 100).toFixed(2));
    sgst = Number(((taxable * halfRate) / 100).toFixed(2));
  } else {
    igst = Number(((taxable * gstRate) / 100).toFixed(2));
  }

  const total = Number((taxable + cgst + sgst + igst).toFixed(2));

  return {
    gstEnabled: true,
    documentType: 'tax_invoice',
    subtotalInr: subtotal,
    discountInr: discount,
    taxableValueInr: taxable,
    cgstInr: cgst,
    sgstInr: sgst,
    igstInr: igst,
    totalInr: total,
    gstRatePercent: gstRate,
    issuerGstin: operatorGstin,
    issuerState: operatorState,
  };
}

export function issueDocumentForPaidOrder(orderId: string, description: string, actorUserId?: string) {
  const existing = db.prepare(`SELECT id FROM invoices WHERE order_id = ?`).get(orderId);
  if (existing) return existing;

  const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(orderId) as {
    id: string;
    order_number: string;
    reseller_id: string;
    client_id: string | null;
    subtotal_inr: number;
    discount_inr: number;
    cgst_inr: number;
    sgst_inr: number;
    igst_inr: number;
    total_inr: number;
    gst_applied: number;
  };
  if (!order) throw new Error('Order not found');

  const reseller = db.prepare(`
    SELECT ra.agency_name, p.address, p.city, p.state, p.pin_code, rbd.gstin
    FROM reseller_accounts ra
    JOIN profiles p ON p.user_id = ra.owner_user_id
    LEFT JOIN reseller_business_details rbd ON rbd.reseller_id = ra.id
    WHERE ra.id = ?
  `).get(order.reseller_id) as {
    agency_name: string;
    address: string | null;
    city: string | null;
    state: string | null;
    pin_code: string | null;
    gstin: string | null;
  };

  const docType = order.gst_applied ? 'tax_invoice' : 'payment_receipt';
  const prefix = docType === 'tax_invoice'
    ? String(getSetting('tax_invoice_prefix', 'ARWC-TAX'))
    : String(getSetting('invoice_prefix', 'ARWC-REC'));
  const seq = (db.prepare(`SELECT COUNT(*) as c FROM invoices`).get() as { c: number }).c + 1001;
  const invoiceNumber = `${prefix}-${seq}`;

  const issuerName = String(getSetting('operator_name', 'AR Website Creators'));
  const issuerGstin = order.gst_applied ? String(getSetting('operator_gstin', '')) : null;
  const issuerState = String(getSetting('operator_state', 'Maharashtra'));
  const buyerAddress = [reseller.address, reseller.city, reseller.state, reseller.pin_code].filter(Boolean).join(', ');

  const invoiceId = generateId();
  db.prepare(`
    INSERT INTO invoices (
      id, invoice_number, document_type, order_id, reseller_id, client_id,
      issuer_name, issuer_gstin, issuer_state, buyer_name, buyer_gstin, buyer_address, buyer_state,
      subtotal_inr, cgst_inr, sgst_inr, igst_inr, total_inr
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    invoiceId,
    invoiceNumber,
    docType,
    order.id,
    order.reseller_id,
    order.client_id,
    issuerName,
    issuerGstin,
    issuerState,
    reseller.agency_name,
    reseller.gstin,
    buyerAddress,
    reseller.state,
    Number((order.subtotal_inr - order.discount_inr).toFixed(2)),
    order.cgst_inr,
    order.sgst_inr,
    order.igst_inr,
    order.total_inr,
  );

  db.prepare(`
    INSERT INTO invoice_items (id, invoice_id, description, hsn_sac_code, quantity, unit_price_inr, line_total_inr)
    VALUES (?, ?, ?, ?, 1, ?, ?)
  `).run(
    generateId(),
    invoiceId,
    description,
    order.gst_applied ? '998314' : null,
    Number((order.subtotal_inr - order.discount_inr).toFixed(2)),
    Number((order.subtotal_inr - order.discount_inr).toFixed(2)),
  );

  writeAuditLog({
    actorUserId: actorUserId || null,
    resellerId: order.reseller_id,
    action: 'invoice.issued',
    entityType: 'invoice',
    entityId: invoiceId,
    metadata: { invoiceNumber, docType, totalInr: order.total_inr },
  });

  return { id: invoiceId, invoiceNumber, documentType: docType };
}

export function fulfillVerifiedOrder(orderId: string, verifiedByUserId?: string) {
  const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(orderId) as {
    id: string;
    order_scope: string;
    reseller_id: string;
    package_id: string | null;
    add_on_id: string | null;
  } | undefined;
  if (!order) throw new Error('Order not found');

  db.prepare(`UPDATE orders SET status = 'paid', updated_at = datetime('now') WHERE id = ?`).run(orderId);

  if ((order.order_scope === 'reseller_package' || order.order_scope === 'reseller_renewal') && order.package_id) {
    const pkg = db.prepare(`SELECT * FROM packages WHERE id = ?`).get(order.package_id) as {
      id: string;
      name: string;
      duration_days: number;
    };
    // Mark prior active subscriptions as upgraded/replaced
    db.prepare(`UPDATE subscriptions SET status = 'upgraded', updated_at = datetime('now') WHERE reseller_id = ? AND status = 'active'`).run(order.reseller_id);
    db.prepare(`
      INSERT INTO subscriptions (id, reseller_id, package_id, status, starts_at, expires_at)
      VALUES (?, ?, ?, 'active', datetime('now'), datetime('now', '+' || ? || ' days'))
    `).run(generateId(), order.reseller_id, pkg.id, pkg.duration_days);

    // Activate reseller if previously pending payment (keep suspended/rejected untouched)
    db.prepare(`UPDATE reseller_accounts SET status = 'active', updated_at = datetime('now') WHERE id = ? AND status = 'pending_verification'`).run(order.reseller_id);

    issueDocumentForPaidOrder(orderId, `${pkg.name} — ${pkg.duration_days} Days License`, verifiedByUserId);
  } else if (order.order_scope === 'reseller_addon' && order.add_on_id) {
    const addon = db.prepare(`SELECT * FROM add_ons WHERE id = ?`).get(order.add_on_id) as {
      id: string;
      name: string;
      quota_key: string | null;
      quota_increment: number;
    };
    const activeSub = db.prepare(`SELECT * FROM subscriptions WHERE reseller_id = ? AND status = 'active' ORDER BY created_at DESC LIMIT 1`).get(order.reseller_id) as {
      id: string;
      custom_client_limit: number | null;
      custom_website_limit: number | null;
      custom_qr_limit: number | null;
    } | undefined;

    if (activeSub && addon.quota_increment > 0) {
      if (addon.quota_key === 'client_accounts') {
        const nextClients = (activeSub.custom_client_limit || 0) + addon.quota_increment;
        const nextWebsites = (activeSub.custom_website_limit || 0) + addon.quota_increment;
        db.prepare(`UPDATE subscriptions SET custom_client_limit = ?, custom_website_limit = ?, updated_at = datetime('now') WHERE id = ?`).run(
          nextClients,
          nextWebsites,
          activeSub.id,
        );
      } else if (addon.quota_key === 'qr_business_tools') {
        const nextQr = (activeSub.custom_qr_limit || 0) + addon.quota_increment;
        db.prepare(`UPDATE subscriptions SET custom_qr_limit = ?, updated_at = datetime('now') WHERE id = ?`).run(nextQr, activeSub.id);
      }
    }
    issueDocumentForPaidOrder(orderId, `Add-on: ${addon.name}`, verifiedByUserId);
  }

  db.prepare(`
    INSERT INTO notifications (id, reseller_id, title, body, type)
    VALUES (?, ?, 'Payment Verified & Activated', 'Your order has been verified server-side and your entitlement is now active.', 'success')
  `).run(generateId(), order.reseller_id);
}
