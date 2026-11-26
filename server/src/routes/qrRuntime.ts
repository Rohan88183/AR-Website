import { Router } from 'express';
import crypto from 'node:crypto';
import { db } from '../db/database.js';
import { generateId, generateShortCode } from '../services/security.js';
import { rateLimit } from '../middleware/auth.js';

export const qrRuntimeRouter = Router();

function logQrScan(qrId: string, resellerId: string, req: { ip?: string; headers: Record<string, string | string[] | undefined> }) {
  const ua = String(req.headers['user-agent'] || '');
  const device = /mobile|android|iphone/i.test(ua) ? 'mobile' : /tablet|ipad/i.test(ua) ? 'tablet' : 'desktop';
  const ipHash = crypto.createHash('sha256').update(String(req.ip || 'local')).digest('hex').slice(0, 16);
  db.prepare(`UPDATE qr_codes SET scan_count = scan_count + 1 WHERE id = ?`).run(qrId);
  db.prepare(`
    INSERT INTO qr_scans (id, qr_code_id, reseller_id, ip_hash, user_agent, device_type, referrer)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(generateId(), qrId, resellerId, ipHash, ua.slice(0, 200), device, String(req.headers.referer || 'direct'));
}

// Dynamic QR Router: GET /q/:shortCode
export function handleDynamicQrRedirect(req: { params: { shortCode: string }; ip?: string; headers: Record<string, string | string[] | undefined> }, res: { status: (c: number) => { send: (s: string) => void }; redirect: (code: number, url: string) => void }) {
  const code = String(req.params.shortCode).trim().toLowerCase();
  const qr = db.prepare(`SELECT * FROM qr_codes WHERE lower(short_code) = ?`).get(code) as
    | { id: string; reseller_id: string; short_code: string; module_type: string; target_url: string | null; config: string; is_active: number }
    | undefined;

  if (!qr || !qr.is_active) {
    res.status(404).send('QR code not found or deactivated.');
    return;
  }

  logQrScan(qr.id, qr.reseller_id, req);

  const cfg = JSON.parse(qr.config || '{}') as Record<string, unknown>;
  if (qr.module_type === 'mini_business_website' && qr.target_url && qr.target_url.startsWith('/r/')) {
    res.redirect(302, qr.target_url);
    return;
  }
  if (qr.module_type === 'google_review_link' && cfg.instantRedirect && typeof cfg.googleReviewUrl === 'string') {
    res.redirect(302, cfg.googleReviewUrl);
    return;
  }
  if (qr.module_type === 'whatsapp_direct_chat' && cfg.instantRedirect && cfg.whatsappNumber) {
    const num = String(cfg.whatsappNumber).replace(/[^0-9]/g, '');
    const msg = encodeURIComponent(String(cfg.prefilledMessage || 'Hello'));
    res.redirect(302, `https://wa.me/${num}?text=${msg}`);
    return;
  }

  res.redirect(302, `/m/${qr.short_code}`);
}

// Fetch live module runtime data
qrRuntimeRouter.get('/:shortCode', (req, res) => {
  const code = String(req.params.shortCode).trim().toLowerCase();
  const qr = db.prepare(`
    SELECT q.*, ra.agency_name, ra.slug as reseller_slug, ra.brand_primary_color, ra.brand_accent_color,
           ra.logo_url, ra.footer_text, ra.white_label_enabled, c.business_name as client_business_name
    FROM qr_codes q
    JOIN reseller_accounts ra ON ra.id = q.reseller_id
    LEFT JOIN clients c ON c.id = q.client_id
    WHERE lower(q.short_code) = ? AND q.is_active = 1
  `).get(code) as Record<string, unknown> | undefined;

  if (!qr) {
    res.status(404).json({ error: 'Module not found or inactive.' });
    return;
  }

  const config = JSON.parse(String(qr.config || '{}')) as Record<string, unknown>;
  const entries = db.prepare(`
    SELECT id, entry_type, reference_code, status, payload, created_at
    FROM module_entries WHERE qr_code_id = ? ORDER BY created_at DESC LIMIT 50
  `).all(String(qr.id)) as Array<{ id: string; entry_type: string; reference_code: string; status: string; payload: string; created_at: string }>;

  // Aggregate live poll results if poll_and_voting
  let pollResults: Record<string, number> | null = null;
  if (qr.module_type === 'poll_and_voting') {
    pollResults = {};
    const options = Array.isArray(config.options) ? (config.options as string[]) : [];
    for (const opt of options) pollResults[opt] = 0;
    for (const e of entries) {
      const p = JSON.parse(e.payload || '{}') as { option?: string };
      if (p.option && pollResults[p.option] !== undefined) pollResults[p.option] += 1;
    }
  }

  // Queue stats
  let queueStats: { totalIssued: number; waiting: number; nowServing: number } | null = null;
  if (qr.module_type === 'queue_token_management') {
    const waitingCount = entries.filter((e) => e.status === 'waiting').length;
    queueStats = {
      totalIssued: entries.length,
      waiting: waitingCount,
      nowServing: Number(config.activeServingNumber || 0),
    };
  }

  // Coupon redemption count
  let couponRedemptions = 0;
  if (qr.module_type === 'digital_coupons') {
    couponRedemptions = entries.length;
  }

  res.json({
    qr: {
      id: qr.id,
      shortCode: qr.short_code,
      title: qr.title,
      moduleType: qr.module_type,
      targetUrl: qr.target_url,
      scanCount: qr.scan_count,
      config,
    },
    brand: {
      agencyName: qr.agency_name,
      resellerSlug: qr.reseller_slug,
      primaryColor: qr.brand_primary_color,
      accentColor: qr.brand_accent_color,
      logoUrl: qr.logo_url,
      footerText: qr.footer_text,
      whiteLabelEnabled: Boolean(qr.white_label_enabled),
      clientBusinessName: qr.client_business_name,
    },
    pollResults,
    queueStats,
    couponRedemptions,
  });
});

// Download .vcf vCard for Digital Visiting Cards
qrRuntimeRouter.get('/:shortCode/vcard', (req, res) => {
  const code = String(req.params.shortCode).trim().toLowerCase();
  const qr = db.prepare(`SELECT title, config FROM qr_codes WHERE lower(short_code) = ? AND is_active = 1`).get(code) as
    | { title: string; config: string }
    | undefined;
  if (!qr) {
    res.status(404).send('Card not found');
    return;
  }
  const c = JSON.parse(qr.config || '{}') as Record<string, string>;
  const vcf = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${c.fullName || qr.title}`,
    c.company ? `ORG:${c.company}` : '',
    c.designation ? `TITLE:${c.designation}` : '',
    c.phone ? `TEL;TYPE=CELL:${c.phone}` : '',
    c.email ? `EMAIL:${c.email}` : '',
    c.website ? `URL:${c.website}` : '',
    c.address ? `ADR:;;${c.address};;;;` : '',
    'END:VCARD',
  ]
    .filter(Boolean)
    .join('\r\n');

  res.setHeader('Content-Type', 'text/vcard; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${code}.vcf"`);
  res.send(vcf);
});

// Interactive submissions for dynamic QR modules
qrRuntimeRouter.post('/:shortCode/submit', rateLimit(30, 60_000), (req, res) => {
  const code = String(req.params.shortCode).trim().toLowerCase();
  const qr = db.prepare(`SELECT * FROM qr_codes WHERE lower(short_code) = ? AND is_active = 1`).get(code) as
    | { id: string; reseller_id: string; client_id: string | null; module_type: string; config: string }
    | undefined;

  if (!qr) {
    res.status(404).json({ error: 'QR tool not found.' });
    return;
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const entryId = generateId();
  let referenceCode = generateShortCode(6).toUpperCase();
  let status = 'submitted';
  let entryType = qr.module_type;

  if (qr.module_type === 'queue_token_management') {
    const cfg = JSON.parse(qr.config || '{}') as { prefix?: string };
    const count = (db.prepare(`SELECT COUNT(*) as c FROM module_entries WHERE qr_code_id = ?`).get(qr.id) as { c: number }).c + 1;
    referenceCode = `${cfg.prefix || 'TKN'}-${String(count).padStart(3, '0')}`;
    status = 'waiting';
    entryType = 'queue_token';
    body.tokenNumber = count;
  } else if (qr.module_type === 'visitor_management_approval') {
    status = 'pending_approval';
    referenceCode = `VIS-${generateShortCode(5).toUpperCase()}`;
  } else if (qr.module_type === 'customer_complaint_register') {
    status = 'open';
    referenceCode = `CMP-${generateShortCode(5).toUpperCase()}`;
  } else if (qr.module_type === 'appointment_booking') {
    status = 'requested';
    referenceCode = `APT-${generateShortCode(5).toUpperCase()}`;
  } else if (qr.module_type === 'event_registration') {
    status = 'confirmed';
    referenceCode = `EVT-${generateShortCode(5).toUpperCase()}`;
  } else if (qr.module_type === 'digital_coupons') {
    status = 'claimed';
    referenceCode = `CPN-${generateShortCode(5).toUpperCase()}`;
  }

  db.prepare(`
    INSERT INTO module_entries (id, qr_code_id, reseller_id, client_id, entry_type, reference_code, status, payload)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(entryId, qr.id, qr.reseller_id, qr.client_id, entryType, referenceCode, status, JSON.stringify(body));

  // If lead generation form or contact collection card, also insert into leads table!
  if (
    qr.module_type === 'lead_generation_form' ||
    qr.module_type === 'digital_visiting_card_contact' ||
    qr.module_type === 'product_catalogue' ||
    qr.module_type === 'service_provider_profile'
  ) {
    db.prepare(`
      INSERT INTO leads (id, reseller_id, client_id, qr_code_id, source, name, email, phone, message, metadata)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      generateId(),
      qr.reseller_id,
      qr.client_id,
      qr.id,
      qr.module_type,
      String(body.name || 'QR Visitor'),
      body.email ? String(body.email) : null,
      body.phone ? String(body.phone) : null,
      body.message || body.notes ? String(body.message || body.notes) : `Submitted via ${qr.module_type}`,
      JSON.stringify(body),
    );
  }

  res.status(201).json({
    ok: true,
    entryId,
    referenceCode,
    status,
    payload: body,
  });
});

// Check live status of a Visitor Pass, Queue Token, or Complaint by reference code
qrRuntimeRouter.get('/:shortCode/status/:refCode', (req, res) => {
  const code = String(req.params.shortCode).trim().toLowerCase();
  const ref = String(req.params.refCode).trim().toUpperCase();
  const qr = db.prepare(`SELECT id FROM qr_codes WHERE lower(short_code) = ?`).get(code) as { id: string } | undefined;
  if (!qr) {
    res.status(404).json({ error: 'QR not found' });
    return;
  }
  const entry = db.prepare(`
    SELECT reference_code, status, payload, created_at, updated_at
    FROM module_entries WHERE qr_code_id = ? AND upper(reference_code) = ?
  `).get(qr.id, ref) as { reference_code: string; status: string; payload: string; created_at: string; updated_at: string } | undefined;

  if (!entry) {
    res.status(404).json({ error: 'Reference code not found.' });
    return;
  }
  res.json({ ...entry, payload: JSON.parse(entry.payload || '{}') });
});
