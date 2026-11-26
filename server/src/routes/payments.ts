import { Router } from 'express';
import crypto from 'node:crypto';
import { db, getSetting, writeAuditLog } from '../db/database.js';
import { env } from '../config/env.js';
import { authenticate, requireResellerScope, type AuthenticatedRequest } from '../middleware/auth.js';
import { calculateOrderTotals, fulfillVerifiedOrder } from '../services/billing.js';
import { generateId, verifyRazorpaySignature, verifyRazorpayWebhookSignature } from '../services/security.js';

export const paymentsRouter = Router();

// Create Order + Payment Session (Razorpay or Manual UPI/Bank)
paymentsRouter.post('/create-order', authenticate, requireResellerScope, async (req: AuthenticatedRequest, res) => {
  const resellerId = req.auth!.resellerId!;
  const { orderScope, packageId, addOnId, couponCode, gateway } = req.body || {};

  let baseAmount = 0;
  let description = '';
  let resolvedPackageId: string | null = null;
  let resolvedAddonId: string | null = null;

  if (orderScope === 'reseller_package' || orderScope === 'reseller_renewal') {
    const pkg = db.prepare(`SELECT * FROM packages WHERE id = ? AND is_active = 1`).get(packageId) as
      | { id: string; name: string; price_inr: number; setup_fee_inr: number; renewal_price_inr: number }
      | undefined;
    if (!pkg) {
      res.status(404).json({ error: 'Selected package not found.' });
      return;
    }
    resolvedPackageId = pkg.id;
    baseAmount = orderScope === 'reseller_renewal' ? pkg.renewal_price_inr : pkg.price_inr + pkg.setup_fee_inr;
    description = `${pkg.name} (${orderScope === 'reseller_renewal' ? 'Renewal' : 'Partner License'})`;
  } else if (orderScope === 'reseller_addon') {
    const addon = db.prepare(`SELECT * FROM add_ons WHERE id = ? AND is_active = 1`).get(addOnId) as
      | { id: string; name: string; price_inr: number }
      | undefined;
    if (!addon) {
      res.status(404).json({ error: 'Selected add-on not found.' });
      return;
    }
    resolvedAddonId = addon.id;
    baseAmount = addon.price_inr;
    description = addon.name;
  } else {
    res.status(400).json({ error: 'Unsupported order scope.' });
    return;
  }

  let discountInr = 0;
  let appliedCoupon: string | null = null;
  if (couponCode) {
    const coupon = db.prepare(`SELECT * FROM coupons WHERE upper(code) = ? AND is_active = 1`).get(String(couponCode).trim().toUpperCase()) as
      | { code: string; discount_type: string; discount_value: number; max_uses: number | null; used_count: number }
      | undefined;
    if (coupon && (!coupon.max_uses || coupon.used_count < coupon.max_uses)) {
      appliedCoupon = coupon.code;
      discountInr = coupon.discount_type === 'percent' ? Number(((baseAmount * coupon.discount_value) / 100).toFixed(2)) : coupon.discount_value;
    }
  }

  const buyerProfile = db.prepare(`
    SELECT p.state FROM reseller_accounts ra JOIN profiles p ON p.user_id = ra.owner_user_id WHERE ra.id = ?
  `).get(resellerId) as { state: string | null } | undefined;

  const tax = calculateOrderTotals({
    baseAmountInr: baseAmount,
    discountInr,
    buyerState: buyerProfile?.state,
  });

  const orderId = generateId();
  const orderNumber = `ORD-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

  db.prepare(`
    INSERT INTO orders (id, order_number, order_scope, reseller_id, package_id, add_on_id, coupon_code, subtotal_inr, discount_inr, cgst_inr, sgst_inr, igst_inr, total_inr, gst_applied, status, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)
  `).run(
    orderId,
    orderNumber,
    orderScope,
    resellerId,
    resolvedPackageId,
    resolvedAddonId,
    appliedCoupon,
    tax.subtotalInr,
    tax.discountInr,
    tax.cgstInr,
    tax.sgstInr,
    tax.igstInr,
    tax.totalInr,
    tax.gstEnabled ? 1 : 0,
    description,
  );

  if (appliedCoupon) {
    db.prepare(`UPDATE coupons SET used_count = used_count + 1 WHERE code = ?`).run(appliedCoupon);
  }

  const chosenGateway = gateway === 'manual_upi' || gateway === 'manual_bank' ? gateway : 'razorpay';
  const paymentId = generateId();

  if (chosenGateway === 'razorpay') {
    let gatewayOrderId = `order_sim_${crypto.randomBytes(6).toString('hex')}`;
    let liveRazorpay = false;

    if (env.razorpayKeyId && env.razorpayKeySecret) {
      const authHeader = Buffer.from(`${env.razorpayKeyId}:${env.razorpayKeySecret}`).toString('base64');
      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: Math.round(tax.totalInr * 100),
          currency: 'INR',
          receipt: orderNumber,
          notes: { orderId, resellerId },
        }),
      });
      if (rzpRes.ok) {
        const rzpJson = (await rzpRes.json()) as { id: string };
        gatewayOrderId = rzpJson.id;
        liveRazorpay = true;
      }
    }

    db.prepare(`
      INSERT INTO payments (id, order_id, reseller_id, gateway, gateway_order_id, amount_inr, currency, status)
      VALUES (?, ?, ?, 'razorpay', ?, ?, 'created', 'created')
    `).run(paymentId, orderId, resellerId, gatewayOrderId, tax.totalInr);

    res.status(201).json({
      orderId,
      orderNumber,
      paymentId,
      gateway: 'razorpay',
      liveRazorpay,
      razorpayKeyId: env.razorpayKeyId || null,
      gatewayOrderId,
      amountPaise: Math.round(tax.totalInr * 100),
      taxBreakdown: tax,
      notice: liveRazorpay
        ? 'Razorpay order initialized. Payment activates only after server-side signature or webhook verification.'
        : 'Razorpay API keys are not set in environment variables; order created in awaiting-verification state. Use Manual UPI/Bank submission or configure RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET for live checkout.',
    });
    return;
  }

  // Manual UPI / Bank transfer path
  db.prepare(`
    INSERT INTO payments (id, order_id, reseller_id, gateway, amount_inr, currency, status)
    VALUES (?, ?, ?, ?, ?, 'INR', 'created')
  `).run(paymentId, orderId, resellerId, chosenGateway, tax.totalInr);

  res.status(201).json({
    orderId,
    orderNumber,
    paymentId,
    gateway: chosenGateway,
    taxBreakdown: tax,
    manualInstructions: {
      upiId: getSetting('manual_upi_id', 'arwebsitecreators@upi'),
      bankDetails: getSetting('manual_bank_details', ''),
    },
  });
});

// Submit Manual UPI / Bank UTR Reference (stays pending_verification until Super Admin verifies!)
paymentsRouter.post('/manual-submit', authenticate, requireResellerScope, (req: AuthenticatedRequest, res) => {
  const { paymentId, manualReference } = req.body || {};
  if (!paymentId || !manualReference || String(manualReference).trim().length < 6) {
    res.status(400).json({ error: 'Valid UTR / payment reference (min 6 characters) is required.' });
    return;
  }
  const payment = db.prepare(`SELECT * FROM payments WHERE id = ? AND reseller_id = ?`).get(paymentId, req.auth!.resellerId!) as
    | { id: string; order_id: string }
    | undefined;
  if (!payment) {
    res.status(404).json({ error: 'Payment record not found.' });
    return;
  }
  db.prepare(`UPDATE payments SET manual_reference = ?, status = 'pending_verification' WHERE id = ?`).run(
    String(manualReference).trim(),
    payment.id,
  );
  writeAuditLog({
    actorUserId: req.auth!.userId,
    resellerId: req.auth!.resellerId!,
    action: 'payment.manual_reference_submitted',
    entityType: 'payment',
    entityId: payment.id,
    metadata: { manualReference },
  });
  res.json({
    ok: true,
    status: 'pending_verification',
    message: 'Reference submitted. Package will activate only after admin verification.',
  });
});

// Server-side Razorpay Checkout Verification (strict HMAC check — never trusts client-only success!)
paymentsRouter.post('/razorpay/verify', authenticate, requireResellerScope, (req: AuthenticatedRequest, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    res.status(400).json({ error: 'Razorpay payment verification parameters are required.' });
    return;
  }
  if (!env.razorpayKeySecret) {
    res.status(503).json({ error: 'RAZORPAY_KEY_SECRET is not configured on the server; cannot verify live Razorpay signature.' });
    return;
  }
  const valid = verifyRazorpaySignature(String(razorpay_order_id), String(razorpay_payment_id), String(razorpay_signature), env.razorpayKeySecret);
  if (!valid) {
    res.status(400).json({ error: 'Invalid Razorpay signature. Payment rejected.' });
    return;
  }

  const payment = db.prepare(`SELECT * FROM payments WHERE gateway_order_id = ? AND reseller_id = ?`).get(
    String(razorpay_order_id),
    req.auth!.resellerId!,
  ) as { id: string; order_id: string } | undefined;

  if (!payment) {
    res.status(404).json({ error: 'Matching payment order not found.' });
    return;
  }

  db.prepare(`
    UPDATE payments
    SET gateway_payment_id = ?, gateway_signature = ?, status = 'verified', verified_at = datetime('now')
    WHERE id = ?
  `).run(String(razorpay_payment_id), String(razorpay_signature), payment.id);

  fulfillVerifiedOrder(payment.order_id, req.auth!.userId);
  res.json({ ok: true, status: 'verified' });
});

// Razorpay Server-Side Webhook (raw body HMAC verification)
paymentsRouter.post('/razorpay/webhook', (req, res) => {
  const sig = req.headers['x-razorpay-signature'];
  const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
  if (!sig || !env.razorpayWebhookSecret || !verifyRazorpayWebhookSignature(rawBody, String(sig), env.razorpayWebhookSecret)) {
    res.status(401).json({ error: 'Invalid webhook signature' });
    return;
  }

  const event = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  if (event.event === 'payment.captured') {
    const entity = event.payload?.payment?.entity;
    const rzpOrderId = entity?.order_id;
    const rzpPaymentId = entity?.id;
    if (rzpOrderId) {
      const payment = db.prepare(`SELECT id, order_id, status FROM payments WHERE gateway_order_id = ?`).get(rzpOrderId) as
        | { id: string; order_id: string; status: string }
        | undefined;
      if (payment && payment.status !== 'verified') {
        db.prepare(`UPDATE payments SET gateway_payment_id = ?, status = 'verified', verified_at = datetime('now') WHERE id = ?`).run(
          rzpPaymentId,
          payment.id,
        );
        fulfillVerifiedOrder(payment.order_id);
      }
    }
  }
  res.json({ received: true });
});
