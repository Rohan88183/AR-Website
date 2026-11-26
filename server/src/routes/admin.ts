import { Router } from 'express';
import { db, getSetting, setSetting, writeAuditLog } from '../db/database.js';
import { authenticate, requireRole, type AuthenticatedRequest } from '../middleware/auth.js';
import { fulfillVerifiedOrder } from '../services/billing.js';
import { generateId, validateGstinFormat, validateUdyamFormat } from '../services/security.js';

export const adminRouter = Router();

adminRouter.use(authenticate, requireRole('super_admin'));

// 1. Dashboard Metrics
adminRouter.get('/dashboard', (_req, res) => {
  const resellersTotal = (db.prepare(`SELECT COUNT(*) as c FROM reseller_accounts`).get() as { c: number }).c;
  const resellersActive = (db.prepare(`SELECT COUNT(*) as c FROM reseller_accounts WHERE status = 'active'`).get() as { c: number }).c;
  const resellersPending = (db.prepare(`SELECT COUNT(*) as c FROM reseller_accounts WHERE status = 'pending_verification'`).get() as { c: number }).c;
  const clientsTotal = (db.prepare(`SELECT COUNT(*) as c FROM clients`).get() as { c: number }).c;
  const websitesPublished = (db.prepare(`SELECT COUNT(*) as c FROM mini_websites WHERE status = 'published'`).get() as { c: number }).c;
  const qrTotal = (db.prepare(`SELECT COUNT(*) as c FROM qr_codes`).get() as { c: number }).c;
  const totalScans = (db.prepare(`SELECT COALESCE(SUM(scan_count), 0) as c FROM qr_codes`).get() as { c: number }).c;
  const revenueRow = (db.prepare(`SELECT COALESCE(SUM(total_inr), 0) as total FROM orders WHERE status = 'paid'`).get() as { total: number }).total;
  const pendingPayments = (db.prepare(`SELECT COUNT(*) as c FROM payments WHERE status = 'pending_verification'`).get() as { c: number }).c;
  const openTickets = (db.prepare(`SELECT COUNT(*) as c FROM support_tickets WHERE status IN ('open', 'in_progress')`).get() as { c: number }).c;

  res.json({
    metrics: {
      resellersTotal,
      resellersActive,
      resellersPending,
      clientsTotal,
      websitesPublished,
      qrTotal,
      totalScans,
      platformRevenueInr: revenueRow,
      pendingPayments,
      openTickets,
    },
    recentOrders: db.prepare(`
      SELECT o.*, ra.agency_name FROM orders o
      JOIN reseller_accounts ra ON ra.id = o.reseller_id
      ORDER BY o.created_at DESC LIMIT 8
    `).all(),
    recentAuditLogs: db.prepare(`SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 12`).all(),
  });
});

// 2. Reseller Management (Approvals, Suspensions, Package assignment, KYC inspection)
adminRouter.get('/resellers', (_req, res) => {
  const resellers = db.prepare(`
    SELECT ra.*, u.email as owner_email, p.full_name as owner_name, p.mobile as owner_mobile, p.city, p.state,
           rbd.business_type, rbd.business_email, rbd.business_phone, rbd.gst_registered, rbd.gstin, rbd.gstin_format_valid,
           rbd.pan_number, rbd.udyam_registered, rbd.udyam_number, rbd.admin_verified,
           pkg.name as active_package_name, s.status as subscription_status, s.expires_at,
           (SELECT COUNT(*) FROM clients c WHERE c.reseller_id = ra.id) as client_count,
           (SELECT COUNT(*) FROM mini_websites w WHERE w.reseller_id = ra.id) as website_count
    FROM reseller_accounts ra
    JOIN users u ON u.id = ra.owner_user_id
    JOIN profiles p ON p.user_id = u.id
    LEFT JOIN reseller_business_details rbd ON rbd.reseller_id = ra.id
    LEFT JOIN subscriptions s ON s.reseller_id = ra.id AND s.status = 'active'
    LEFT JOIN packages pkg ON pkg.id = s.package_id
    ORDER BY ra.created_at DESC
  `).all() as Array<Record<string, unknown>>;

  const docs = db.prepare(`SELECT * FROM reseller_documents`).all() as Array<Record<string, unknown>>;
  const byReseller = new Map<string, Array<Record<string, unknown>>>();
  for (const d of docs) {
    const rid = String(d.reseller_id);
    if (!byReseller.has(rid)) byReseller.set(rid, []);
    byReseller.get(rid)!.push(d);
  }

  res.json({
    resellers: resellers.map((r) => ({ ...r, documents: byReseller.get(String(r.id)) || [] })),
  });
});

adminRouter.patch('/resellers/:id/status', (req: AuthenticatedRequest, res) => {
  const { status, verificationNotes, verifyBusinessDetails } = req.body || {};
  const allowed = ['pending_verification', 'active', 'suspended', 'rejected'];
  if (!allowed.includes(String(status))) {
    res.status(400).json({ error: 'Invalid status value.' });
    return;
  }
  db.prepare(`UPDATE reseller_accounts SET status = ?, verification_notes = COALESCE(?, verification_notes), updated_at = datetime('now') WHERE id = ?`).run(
    String(status),
    verificationNotes ?? null,
    String(req.params.id),
  );
  if (verifyBusinessDetails) {
    db.prepare(`
      UPDATE reseller_business_details SET admin_verified = 1, verified_by = ?, verified_at = datetime('now') WHERE reseller_id = ?
    `).run(req.auth!.userId, String(req.params.id));
    db.prepare(`UPDATE reseller_documents SET review_status = 'verified' WHERE reseller_id = ?`).run(String(req.params.id));
  }
  writeAuditLog({
    actorUserId: req.auth!.userId,
    actorRole: req.auth!.role,
    resellerId: String(req.params.id),
    action: `admin.reseller_status_${status}`,
    entityType: 'reseller_account',
    entityId: String(req.params.id),
    metadata: { status, verificationNotes },
  });
  res.json({ ok: true });
});

adminRouter.post('/resellers/:id/assign-package', (req: AuthenticatedRequest, res) => {
  const { packageId, durationDays, customClientLimit, customWebsiteLimit, customQrLimit } = req.body || {};
  const pkg = db.prepare(`SELECT * FROM packages WHERE id = ?`).get(packageId) as { id: string; name: string; duration_days: number } | undefined;
  if (!pkg) {
    res.status(404).json({ error: 'Package not found.' });
    return;
  }
  db.prepare(`UPDATE subscriptions SET status = 'upgraded', updated_at = datetime('now') WHERE reseller_id = ? AND status = 'active'`).run(String(req.params.id));
  db.prepare(`
    INSERT INTO subscriptions (id, reseller_id, package_id, status, starts_at, expires_at, custom_client_limit, custom_website_limit, custom_qr_limit)
    VALUES (?, ?, ?, 'active', datetime('now'), datetime('now', '+' || ? || ' days'), ?, ?, ?)
  `).run(
    generateId(),
    String(req.params.id),
    pkg.id,
    Number(durationDays) || pkg.duration_days,
    customClientLimit !== undefined && customClientLimit !== '' ? Number(customClientLimit) : null,
    customWebsiteLimit !== undefined && customWebsiteLimit !== '' ? Number(customWebsiteLimit) : null,
    customQrLimit !== undefined && customQrLimit !== '' ? Number(customQrLimit) : null,
  );
  db.prepare(`UPDATE reseller_accounts SET status = 'active', updated_at = datetime('now') WHERE id = ? AND status = 'pending_verification'`).run(String(req.params.id));
  writeAuditLog({
    actorUserId: req.auth!.userId,
    actorRole: req.auth!.role,
    resellerId: String(req.params.id),
    action: 'admin.package_assigned',
    entityType: 'subscription',
    metadata: { packageName: pkg.name },
  });
  res.json({ ok: true });
});

// 3. Client Management (Platform-wide)
adminRouter.get('/clients', (_req, res) => {
  const clients = db.prepare(`
    SELECT c.*, ra.agency_name,
      (SELECT COUNT(*) FROM mini_websites w WHERE w.client_id = c.id) as website_count,
      (SELECT COUNT(*) FROM qr_codes q WHERE q.client_id = c.id) as qr_count
    FROM clients c
    JOIN reseller_accounts ra ON ra.id = c.reseller_id
    ORDER BY c.created_at DESC
  `).all();
  res.json({ clients });
});

// 4. Package & Feature Quota Management
adminRouter.get('/packages', (_req, res) => {
  const packages = db.prepare(`SELECT * FROM packages ORDER BY sort_order ASC`).all() as Array<Record<string, unknown>>;
  const features = db.prepare(`SELECT * FROM package_features`).all() as Array<Record<string, unknown>>;
  const byPkg = new Map<string, Array<Record<string, unknown>>>();
  for (const f of features) {
    const pid = String(f.package_id);
    if (!byPkg.has(pid)) byPkg.set(pid, []);
    byPkg.get(pid)!.push(f);
  }
  res.json({
    packages: packages.map((p) => ({ ...p, features: byPkg.get(String(p.id)) || [] })),
  });
});

adminRouter.put('/packages/:id', (req: AuthenticatedRequest, res) => {
  const { name, tagline, price_inr, setup_fee_inr, renewal_price_inr, duration_days, hosting_terms, domain_terms, is_featured, is_active, features } =
    req.body || {};
  db.prepare(`
    UPDATE packages
    SET name = COALESCE(?, name),
        tagline = COALESCE(?, tagline),
        price_inr = COALESCE(?, price_inr),
        setup_fee_inr = COALESCE(?, setup_fee_inr),
        renewal_price_inr = COALESCE(?, renewal_price_inr),
        duration_days = COALESCE(?, duration_days),
        hosting_terms = COALESCE(?, hosting_terms),
        domain_terms = COALESCE(?, domain_terms),
        is_featured = COALESCE(?, is_featured),
        is_active = COALESCE(?, is_active),
        updated_at = datetime('now')
    WHERE id = ?
  `).run(
    name ?? null,
    tagline ?? null,
    price_inr !== undefined ? Number(price_inr) : null,
    setup_fee_inr !== undefined ? Number(setup_fee_inr) : null,
    renewal_price_inr !== undefined ? Number(renewal_price_inr) : null,
    duration_days !== undefined ? Number(duration_days) : null,
    hosting_terms ?? null,
    domain_terms ?? null,
    is_featured !== undefined ? (is_featured ? 1 : 0) : null,
    is_active !== undefined ? (is_active ? 1 : 0) : null,
    String(req.params.id),
  );

  if (Array.isArray(features)) {
    const updFeat = db.prepare(`
      UPDATE package_features
      SET limit_value = ?, is_enabled = ?, display_value = ?
      WHERE package_id = ? AND feature_key = ?
    `);
    for (const f of features) {
      updFeat.run(
        f.limit_value !== undefined && f.limit_value !== null && f.limit_value !== '' ? Number(f.limit_value) : null,
        f.is_enabled ? 1 : 0,
        String(f.display_value || ''),
        String(req.params.id),
        String(f.feature_key),
      );
    }
  }

  writeAuditLog({
    actorUserId: req.auth!.userId,
    actorRole: req.auth!.role,
    action: 'admin.package_updated',
    entityType: 'package',
    entityId: String(req.params.id),
    metadata: { price_inr, renewal_price_inr },
  });
  res.json({ ok: true });
});

// 5. Product & Add-on Management
adminRouter.get('/products', (_req, res) => {
  const modules = db.prepare(`SELECT * FROM product_modules ORDER BY number ASC`).all();
  const addOns = db.prepare(`SELECT * FROM add_ons`).all();
  res.json({ modules, addOns });
});

adminRouter.patch('/products/modules/:key', (req: AuthenticatedRequest, res) => {
  const { is_enabled, short_desc } = req.body || {};
  db.prepare(`UPDATE product_modules SET is_enabled = COALESCE(?, is_enabled), short_desc = COALESCE(?, short_desc) WHERE key = ?`).run(
    is_enabled !== undefined ? (is_enabled ? 1 : 0) : null,
    short_desc ?? null,
    String(req.params.key),
  );
  res.json({ ok: true });
});

adminRouter.put('/products/addons/:id', (req: AuthenticatedRequest, res) => {
  const { name, price_inr, quota_increment, is_active } = req.body || {};
  db.prepare(`
    UPDATE add_ons SET name = COALESCE(?, name), price_inr = COALESCE(?, price_inr), quota_increment = COALESCE(?, quota_increment), is_active = COALESCE(?, is_active)
    WHERE id = ?
  `).run(name ?? null, price_inr !== undefined ? Number(price_inr) : null, quota_increment !== undefined ? Number(quota_increment) : null, is_active !== undefined ? (is_active ? 1 : 0) : null, String(req.params.id));
  res.json({ ok: true });
});

// 6. Website & QR Tool Moderation
adminRouter.get('/websites', (_req, res) => {
  const websites = db.prepare(`
    SELECT w.*, ra.agency_name, ra.slug as reseller_slug, c.business_name as client_business_name
    FROM mini_websites w
    JOIN reseller_accounts ra ON ra.id = w.reseller_id
    JOIN clients c ON c.id = w.client_id
    ORDER BY w.updated_at DESC
  `).all();
  res.json({ websites });
});

adminRouter.patch('/websites/:id/status', (req: AuthenticatedRequest, res) => {
  const { status } = req.body || {};
  db.prepare(`UPDATE mini_websites SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(String(status), String(req.params.id));
  res.json({ ok: true });
});

adminRouter.get('/qr-tools', (_req, res) => {
  const qrCodes = db.prepare(`
    SELECT q.*, ra.agency_name, c.business_name as client_business_name
    FROM qr_codes q
    JOIN reseller_accounts ra ON ra.id = q.reseller_id
    LEFT JOIN clients c ON c.id = q.client_id
    ORDER BY q.created_at DESC
  `).all();
  res.json({ qrCodes });
});

adminRouter.patch('/qr-tools/:id/toggle', (req: AuthenticatedRequest, res) => {
  const { is_active } = req.body || {};
  db.prepare(`UPDATE qr_codes SET is_active = ? WHERE id = ?`).run(is_active ? 1 : 0, String(req.params.id));
  res.json({ ok: true });
});

// 7. Orders, Payments Verification & Refunds
adminRouter.get('/orders', (_req, res) => {
  const orders = db.prepare(`
    SELECT o.*, ra.agency_name, p.name as package_name, a.name as addon_name
    FROM orders o
    JOIN reseller_accounts ra ON ra.id = o.reseller_id
    LEFT JOIN packages p ON p.id = o.package_id
    LEFT JOIN add_ons a ON a.id = o.add_on_id
    ORDER BY o.created_at DESC
  `).all();
  res.json({ orders });
});

adminRouter.get('/payments', (_req, res) => {
  const payments = db.prepare(`
    SELECT pay.*, o.order_number, o.order_scope, ra.agency_name
    FROM payments pay
    JOIN orders o ON o.id = pay.order_id
    JOIN reseller_accounts ra ON ra.id = pay.reseller_id
    ORDER BY pay.created_at DESC
  `).all();
  res.json({ payments });
});

adminRouter.post('/payments/:id/verify-manual', (req: AuthenticatedRequest, res) => {
  const payment = db.prepare(`SELECT * FROM payments WHERE id = ?`).get(String(req.params.id)) as
    | { id: string; order_id: string; reseller_id: string; status: string }
    | undefined;
  if (!payment) {
    res.status(404).json({ error: 'Payment not found.' });
    return;
  }
  const { approve } = req.body || {};
  if (approve === false) {
    db.prepare(`UPDATE payments SET status = 'failed', verified_by = ?, verified_at = datetime('now') WHERE id = ?`).run(req.auth!.userId, payment.id);
    db.prepare(`UPDATE orders SET status = 'failed', updated_at = datetime('now') WHERE id = ?`).run(payment.order_id);
  } else {
    db.prepare(`UPDATE payments SET status = 'verified', verified_by = ?, verified_at = datetime('now') WHERE id = ?`).run(req.auth!.userId, payment.id);
    fulfillVerifiedOrder(payment.order_id, req.auth!.userId);
  }
  writeAuditLog({
    actorUserId: req.auth!.userId,
    actorRole: req.auth!.role,
    resellerId: payment.reseller_id,
    action: approve === false ? 'admin.manual_payment_rejected' : 'admin.manual_payment_verified',
    entityType: 'payment',
    entityId: payment.id,
  });
  res.json({ ok: true });
});

adminRouter.post('/payments/:id/refund', (req: AuthenticatedRequest, res) => {
  const { reason } = req.body || {};
  const payment = db.prepare(`SELECT * FROM payments WHERE id = ?`).get(String(req.params.id)) as { id: string; order_id: string; reseller_id: string } | undefined;
  if (!payment) {
    res.status(404).json({ error: 'Payment not found.' });
    return;
  }
  const refundId = `RFND-${Date.now()}`;
  db.prepare(`UPDATE payments SET status = 'refunded', refund_id = ?, refund_reason = ? WHERE id = ?`).run(refundId, reason || 'Admin approved refund', payment.id);
  db.prepare(`UPDATE orders SET status = 'refunded', updated_at = datetime('now') WHERE id = ?`).run(payment.order_id);
  writeAuditLog({
    actorUserId: req.auth!.userId,
    actorRole: req.auth!.role,
    resellerId: payment.reseller_id,
    action: 'admin.payment_refunded',
    entityType: 'payment',
    entityId: payment.id,
    metadata: { refundId, reason },
  });
  res.json({ ok: true, refundId });
});

// 8. GST & Billing Compliance Settings
adminRouter.get('/gst-billing', (_req, res) => {
  res.json({
    operator_name: getSetting('operator_name', 'AR Website Creators'),
    operator_email: getSetting('operator_email', ''),
    operator_phone: getSetting('operator_phone', ''),
    operator_address: getSetting('operator_address', ''),
    operator_state: getSetting('operator_state', 'Maharashtra'),
    gst_enabled: getSetting('gst_enabled', false),
    operator_gstin: getSetting('operator_gstin', ''),
    gst_rate_percent: getSetting('gst_rate_percent', 18),
    udyam_number: getSetting('udyam_number', ''),
    invoice_prefix: getSetting('invoice_prefix', 'ARWC-REC'),
    tax_invoice_prefix: getSetting('tax_invoice_prefix', 'ARWC-TAX'),
  });
});

adminRouter.put('/gst-billing', (req: AuthenticatedRequest, res) => {
  const b = req.body || {};
  const gstEnabled = Boolean(b.gst_enabled);
  const gstin = String(b.operator_gstin || '').trim().toUpperCase();
  const udyam = String(b.udyam_number || '').trim().toUpperCase();

  if (gstEnabled) {
    if (!gstin || !validateGstinFormat(gstin)) {
      res.status(400).json({ error: 'Cannot enable GST billing without a structurally valid 15-character operator GSTIN.' });
      return;
    }
  }
  if (udyam && !validateUdyamFormat(udyam)) {
    res.status(400).json({ error: 'Invalid Udyam format (expected UDYAM-XX-00-0000000).' });
    return;
  }

  for (const key of ['operator_name', 'operator_email', 'operator_phone', 'operator_address', 'operator_state', 'gst_rate_percent', 'invoice_prefix', 'tax_invoice_prefix']) {
    if (b[key] !== undefined) setSetting(key, b[key]);
  }
  setSetting('gst_enabled', gstEnabled);
  setSetting('operator_gstin', gstin);
  setSetting('udyam_number', udyam);

  writeAuditLog({
    actorUserId: req.auth!.userId,
    actorRole: req.auth!.role,
    action: 'admin.gst_settings_updated',
    entityType: 'platform_settings',
    metadata: { gstEnabled, hasGstin: Boolean(gstin) },
  });
  res.json({ ok: true });
});

// 9. Invoices
adminRouter.get('/invoices', (_req, res) => {
  const invoices = db.prepare(`SELECT * FROM invoices ORDER BY issued_at DESC`).all() as Array<Record<string, unknown>>;
  const items = db.prepare(`SELECT * FROM invoice_items`).all() as Array<Record<string, unknown>>;
  const byInv = new Map<string, Array<Record<string, unknown>>>();
  for (const it of items) {
    const id = String(it.invoice_id);
    if (!byInv.has(id)) byInv.set(id, []);
    byInv.get(id)!.push(it);
  }
  res.json({ invoices: invoices.map((i) => ({ ...i, items: byInv.get(String(i.id)) || [] })) });
});

// 10. Coupons
adminRouter.get('/coupons', (_req, res) => {
  res.json({ coupons: db.prepare(`SELECT * FROM coupons ORDER BY created_at DESC`).all() });
});

adminRouter.post('/coupons', (req: AuthenticatedRequest, res) => {
  const { code, discount_type, discount_value, max_uses } = req.body || {};
  if (!code || !discount_value) {
    res.status(400).json({ error: 'Coupon code and discount value are required.' });
    return;
  }
  const id = generateId();
  db.prepare(`INSERT INTO coupons (id, code, discount_type, discount_value, max_uses, is_active) VALUES (?, ?, ?, ?, ?, 1)`).run(
    id,
    String(code).trim().toUpperCase(),
    discount_type === 'fixed' ? 'fixed' : 'percent',
    Number(discount_value),
    max_uses ? Number(max_uses) : null,
  );
  res.status(201).json({ ok: true, id });
});

adminRouter.delete('/coupons/:id', (req, res) => {
  db.prepare(`DELETE FROM coupons WHERE id = ?`).run(String(req.params.id));
  res.json({ ok: true });
});

// 11. Domain Management
adminRouter.get('/domains', (_req, res) => {
  const domains = db.prepare(`
    SELECT d.*, ra.agency_name, w.business_name as website_name
    FROM custom_domains d
    JOIN reseller_accounts ra ON ra.id = d.reseller_id
    LEFT JOIN mini_websites w ON w.id = d.website_id
    ORDER BY d.created_at DESC
  `).all();
  res.json({ domains });
});

adminRouter.patch('/domains/:id', (req: AuthenticatedRequest, res) => {
  const { verification_status, ssl_status } = req.body || {};
  db.prepare(`
    UPDATE custom_domains
    SET verification_status = COALESCE(?, verification_status),
        ssl_status = COALESCE(?, ssl_status),
        verified_at = CASE WHEN ? = 'verified' THEN datetime('now') ELSE verified_at END
    WHERE id = ?
  `).run(verification_status ?? null, ssl_status ?? null, verification_status ?? null, String(req.params.id));
  res.json({ ok: true });
});

// 12. Support Tickets & Contact Inquiries
adminRouter.get('/tickets', (_req, res) => {
  const tickets = db.prepare(`
    SELECT t.*, ra.agency_name
    FROM support_tickets t
    JOIN reseller_accounts ra ON ra.id = t.reseller_id
    ORDER BY t.updated_at DESC
  `).all() as Array<Record<string, unknown>>;
  const inquiries = db.prepare(`SELECT * FROM contact_inquiries ORDER BY created_at DESC LIMIT 50`).all();
  res.json({
    tickets: tickets.map((t) => ({ ...t, messages: JSON.parse(String(t.messages || '[]')) })),
    inquiries,
  });
});

adminRouter.post('/tickets/:id/reply', (req: AuthenticatedRequest, res) => {
  const { message, status } = req.body || {};
  const ticket = db.prepare(`SELECT * FROM support_tickets WHERE id = ?`).get(String(req.params.id)) as { id: string; messages: string; status: string } | undefined;
  if (!ticket) {
    res.status(404).json({ error: 'Ticket not found.' });
    return;
  }
  const msgs = JSON.parse(ticket.messages || '[]') as Array<unknown>;
  if (message) {
    msgs.push({ senderRole: 'super_admin', text: String(message).trim(), at: new Date().toISOString() });
  }
  db.prepare(`UPDATE support_tickets SET messages = ?, status = COALESCE(?, status), updated_at = datetime('now') WHERE id = ?`).run(
    JSON.stringify(msgs),
    status ?? null,
    ticket.id,
  );
  res.json({ ok: true });
});

// 13. Analytics
adminRouter.get('/analytics', (_req, res) => {
  const scansByModule = db.prepare(`
    SELECT module_type, COUNT(*) as tool_count, COALESCE(SUM(scan_count), 0) as total_scans
    FROM qr_codes GROUP BY module_type ORDER BY total_scans DESC
  `).all();
  const topResellers = db.prepare(`
    SELECT ra.id, ra.agency_name, ra.status,
      (SELECT COUNT(*) FROM clients c WHERE c.reseller_id = ra.id) as clients,
      (SELECT COUNT(*) FROM mini_websites w WHERE w.reseller_id = ra.id) as websites,
      (SELECT COALESCE(SUM(scan_count), 0) FROM qr_codes q WHERE q.reseller_id = ra.id) as scans
    FROM reseller_accounts ra ORDER BY clients DESC LIMIT 10
  `).all();
  res.json({ scansByModule, topResellers });
});

// 14. CMS
adminRouter.get('/cms', (_req, res) => {
  const pages = db.prepare(`SELECT * FROM cms_pages`).all();
  const announcement = getSetting('platform_announcement', '');
  res.json({ pages, announcement });
});

adminRouter.put('/cms', (req: AuthenticatedRequest, res) => {
  const { faqs, announcement } = req.body || {};
  if (Array.isArray(faqs)) {
    db.prepare(`
      INSERT INTO cms_pages (slug, title, content, updated_at) VALUES ('faqs', 'Frequently Asked Questions', ?, datetime('now'))
      ON CONFLICT(slug) DO UPDATE SET content = excluded.content, updated_at = datetime('now')
    `).run(JSON.stringify(faqs));
  }
  if (announcement !== undefined) setSetting('platform_announcement', String(announcement));
  res.json({ ok: true });
});

// 15. Notifications Broadcast
adminRouter.get('/notifications', (_req, res) => {
  const notifications = db.prepare(`
    SELECT n.*, ra.agency_name FROM notifications n LEFT JOIN reseller_accounts ra ON ra.id = n.reseller_id
    ORDER BY n.created_at DESC LIMIT 50
  `).all();
  res.json({ notifications });
});

adminRouter.post('/notifications/broadcast', (req: AuthenticatedRequest, res) => {
  const { title, body, resellerId, type } = req.body || {};
  if (!title || !body) {
    res.status(400).json({ error: 'Title and body are required.' });
    return;
  }
  if (resellerId) {
    db.prepare(`INSERT INTO notifications (id, reseller_id, title, body, type) VALUES (?, ?, ?, ?, ?)`).run(
      generateId(),
      resellerId,
      String(title),
      String(body),
      type || 'info',
    );
  } else {
    const resellers = db.prepare(`SELECT id FROM reseller_accounts`).all() as Array<{ id: string }>;
    const ins = db.prepare(`INSERT INTO notifications (id, reseller_id, title, body, type) VALUES (?, ?, ?, ?, ?)`);
    for (const r of resellers) ins.run(generateId(), r.id, String(title), String(body), type || 'info');
  }
  res.status(201).json({ ok: true });
});

// 16. Audit Logs
adminRouter.get('/audit-logs', (_req, res) => {
  const logs = db.prepare(`
    SELECT a.*, u.email as actor_email
    FROM audit_logs a
    LEFT JOIN users u ON u.id = a.actor_user_id
    ORDER BY a.created_at DESC LIMIT 150
  `).all();
  res.json({ logs });
});

// 17. Platform Payment Gateway Settings
adminRouter.get('/platform-settings', (_req, res) => {
  res.json({
    razorpay_enabled: getSetting('razorpay_enabled', true),
    razorpay_mode: getSetting('razorpay_mode', 'test'),
    manual_upi_enabled: getSetting('manual_upi_enabled', true),
    manual_upi_id: getSetting('manual_upi_id', 'arwebsitecreators@upi'),
    manual_bank_details: getSetting('manual_bank_details', ''),
    razorpay_configured_in_env: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
  });
});

adminRouter.put('/platform-settings', (req: AuthenticatedRequest, res) => {
  const b = req.body || {};
  for (const k of ['razorpay_enabled', 'razorpay_mode', 'manual_upi_enabled', 'manual_upi_id', 'manual_bank_details']) {
    if (b[k] !== undefined) setSetting(k, b[k]);
  }
  writeAuditLog({
    actorUserId: req.auth!.userId,
    actorRole: req.auth!.role,
    action: 'admin.platform_settings_updated',
    entityType: 'platform_settings',
  });
  res.json({ ok: true });
});
