import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import QRCode from 'qrcode';
import { db, writeAuditLog } from '../db/database.js';
import { env } from '../config/env.js';
import {
  authenticate,
  getResellerEntitlements,
  requireResellerScope,
  type AuthenticatedRequest,
} from '../middleware/auth.js';
import {
  generateId,
  generateShortCode,
  hashPassword,
  slugify,
  validateGstinFormat,
} from '../services/security.js';
import { PRODUCT_MODULES } from '../data/catalog.js';

const mediaStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, env.uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, '');
    cb(null, `media-${Date.now()}-${generateId().slice(0, 8)}${ext}`);
  },
});

const mediaUpload = multer({
  storage: mediaStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml', 'application/pdf'];
    if (!allowed.includes(file.mimetype)) {
      cb(new Error('Unsupported file format.'));
      return;
    }
    cb(null, true);
  },
});

export const resellerRouter = Router();

resellerRouter.use(authenticate, requireResellerScope);

// 1. Overview & Usage
resellerRouter.get('/overview', (req: AuthenticatedRequest, res) => {
  const resellerId = req.auth!.resellerId!;
  const reseller = db.prepare(`SELECT * FROM reseller_accounts WHERE id = ?`).get(resellerId) as Record<string, unknown>;
  const entitlements = getResellerEntitlements(resellerId);

  const revenueRow = db.prepare(`SELECT COALESCE(SUM(selling_price_inr), 0) as total FROM clients WHERE reseller_id = ?`).get(resellerId) as { total: number };
  const pendingRow = db.prepare(`SELECT COALESCE(SUM(selling_price_inr), 0) as total FROM clients WHERE reseller_id = ? AND billing_status = 'pending_payment'`).get(resellerId) as { total: number };
  const activeSitesRow = db.prepare(`SELECT COUNT(*) as c FROM mini_websites WHERE reseller_id = ? AND status = 'published'`).get(resellerId) as { c: number };
  const totalScansRow = db.prepare(`SELECT COALESCE(SUM(scan_count), 0) as c FROM qr_codes WHERE reseller_id = ?`).get(resellerId) as { c: number };
  const recentLogs = db.prepare(`SELECT action, entity_type, metadata, created_at FROM audit_logs WHERE reseller_id = ? ORDER BY created_at DESC LIMIT 10`).all(resellerId);
  const notifications = db.prepare(`SELECT * FROM notifications WHERE reseller_id = ? ORDER BY created_at DESC LIMIT 10`).all(resellerId);

  res.json({
    reseller: {
      ...reseller,
      agency_site_config: JSON.parse(String(reseller.agency_site_config || '{}')),
    },
    entitlements,
    metrics: {
      totalClients: entitlements.usage.clients,
      activeMiniWebsites: activeSitesRow.c,
      totalMiniWebsites: entitlements.usage.websites,
      publishedQrCodes: entitlements.usage.qrCodes,
      totalQrScans: totalScansRow.c,
      totalLeads: entitlements.usage.leads,
      estimatedClientRevenueInr: revenueRow.total,
      pendingClientPaymentsInr: pendingRow.total,
      packageExpiry: entitlements.subscription?.expires_at || null,
    },
    recentActivity: recentLogs,
    notifications,
  });
});

// Media upload for Logos, Covers, Gallery images
resellerRouter.post('/upload', mediaUpload.single('file'), (req: AuthenticatedRequest, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'No file uploaded' });
    return;
  }
  res.json({
    url: `/uploads/${req.file.filename}`,
    fileName: req.file.originalname,
    mimeType: req.file.mimetype,
    size: req.file.size,
  });
});

// 2. Clients CRUD (with quota check & optional portal account provisioning)
resellerRouter.get('/clients', (req: AuthenticatedRequest, res) => {
  const resellerId = req.auth!.resellerId!;
  const clients = db.prepare(`
    SELECT c.*,
      (SELECT COUNT(*) FROM mini_websites w WHERE w.client_id = c.id) as website_count,
      (SELECT COUNT(*) FROM qr_codes q WHERE q.client_id = c.id) as qr_count,
      (SELECT COUNT(*) FROM leads l WHERE l.client_id = c.id) as lead_count
    FROM clients c WHERE c.reseller_id = ? ORDER BY c.created_at DESC
  `).all(resellerId);
  res.json({ clients });
});

resellerRouter.post('/clients', (req: AuthenticatedRequest, res) => {
  const resellerId = req.auth!.resellerId!;
  const entitlements = getResellerEntitlements(resellerId);
  if (!entitlements.subscription) {
    res.status(403).json({ error: 'Active reseller package required before adding clients.' });
    return;
  }
  if (entitlements.usage.clients >= entitlements.limits.client_accounts) {
    res.status(403).json({ error: `Client limit reached (${entitlements.limits.client_accounts}). Upgrade package or purchase an add-on.` });
    return;
  }

  const { businessName, contactName, email, phone, category, city, sellingPriceInr, billingStatus, notes, portalPassword } = req.body || {};
  if (!businessName || !contactName || !email || !phone) {
    res.status(400).json({ error: 'Business name, contact name, email, and phone are required.' });
    return;
  }

  let clientUserId: string | null = null;
  if (portalPassword && String(portalPassword).length >= 6) {
    const cleanEmail = String(email).trim().toLowerCase();
    const exists = db.prepare(`SELECT id FROM users WHERE lower(email) = ?`).get(cleanEmail);
    if (exists) {
      res.status(409).json({ error: 'A user account with this email already exists.' });
      return;
    }
    clientUserId = generateId();
    db.prepare(`INSERT INTO users (id, email, password_hash, is_active) VALUES (?, ?, ?, 1)`).run(
      clientUserId,
      cleanEmail,
      hashPassword(String(portalPassword)),
    );
    db.prepare(`INSERT INTO profiles (id, user_id, role_code, full_name, mobile, city) VALUES (?, ?, 'end_client', ?, ?, ?)`).run(
      generateId(),
      clientUserId,
      String(contactName).trim(),
      String(phone).trim(),
      city ? String(city).trim() : null,
    );
  }

  const clientId = generateId();
  db.prepare(`
    INSERT INTO clients (id, reseller_id, user_id, business_name, contact_name, email, phone, category, city, selling_price_inr, billing_status, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    clientId,
    resellerId,
    clientUserId,
    String(businessName).trim(),
    String(contactName).trim(),
    String(email).trim().toLowerCase(),
    String(phone).trim(),
    category ? String(category).trim() : 'General Business',
    city ? String(city).trim() : null,
    Number(sellingPriceInr) || 0,
    billingStatus || 'active',
    notes ? String(notes).trim() : null,
  );

  writeAuditLog({
    actorUserId: req.auth!.userId,
    actorRole: req.auth!.role,
    resellerId,
    action: 'client.created',
    entityType: 'client',
    entityId: clientId,
    metadata: { businessName },
  });

  const created = db.prepare(`SELECT * FROM clients WHERE id = ?`).get(clientId);
  res.status(201).json({ client: created });
});

resellerRouter.put('/clients/:id', (req: AuthenticatedRequest, res) => {
  const resellerId = req.auth!.resellerId!;
  const existing = db.prepare(`SELECT * FROM clients WHERE id = ? AND reseller_id = ?`).get(String(req.params.id), resellerId);
  if (!existing) {
    res.status(404).json({ error: 'Client not found in your workspace.' });
    return;
  }
  const { businessName, contactName, email, phone, category, city, sellingPriceInr, billingStatus, notes } = req.body || {};
  db.prepare(`
    UPDATE clients
    SET business_name = COALESCE(?, business_name),
        contact_name = COALESCE(?, contact_name),
        email = COALESCE(?, email),
        phone = COALESCE(?, phone),
        category = COALESCE(?, category),
        city = COALESCE(?, city),
        selling_price_inr = COALESCE(?, selling_price_inr),
        billing_status = COALESCE(?, billing_status),
        notes = COALESCE(?, notes),
        updated_at = datetime('now')
    WHERE id = ? AND reseller_id = ?
  `).run(
    businessName ?? null,
    contactName ?? null,
    email ?? null,
    phone ?? null,
    category ?? null,
    city ?? null,
    sellingPriceInr !== undefined ? Number(sellingPriceInr) : null,
    billingStatus ?? null,
    notes ?? null,
    String(req.params.id),
    resellerId,
  );
  const updated = db.prepare(`SELECT * FROM clients WHERE id = ?`).get(String(req.params.id));
  res.json({ client: updated });
});

resellerRouter.delete('/clients/:id', (req: AuthenticatedRequest, res) => {
  const resellerId = req.auth!.resellerId!;
  const result = db.prepare(`DELETE FROM clients WHERE id = ? AND reseller_id = ?`).run(String(req.params.id), resellerId);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Client not found.' });
    return;
  }
  res.json({ ok: true });
});

// 3. Mini Website Builder
resellerRouter.get('/websites', (req: AuthenticatedRequest, res) => {
  const resellerId = req.auth!.resellerId!;
  const websites = db.prepare(`
    SELECT w.*, c.business_name as client_business_name, r.slug as reseller_slug
    FROM mini_websites w
    JOIN clients c ON c.id = w.client_id
    JOIN reseller_accounts r ON r.id = w.reseller_id
    WHERE w.reseller_id = ?
    ORDER BY w.updated_at DESC
  `).all(resellerId) as Array<Record<string, unknown>>;

  res.json({
    websites: websites.map((w) => ({
      ...w,
      theme_config: JSON.parse(String(w.theme_config || '{}')),
    })),
  });
});

resellerRouter.get('/websites/:id', (req: AuthenticatedRequest, res) => {
  const resellerId = req.auth!.resellerId!;
  const site = db.prepare(`
    SELECT w.*, r.slug as reseller_slug
    FROM mini_websites w
    JOIN reseller_accounts r ON r.id = w.reseller_id
    WHERE w.id = ? AND w.reseller_id = ?
  `).get(String(req.params.id), resellerId) as Record<string, unknown> | undefined;

  if (!site) {
    res.status(404).json({ error: 'Mini website not found.' });
    return;
  }

  const sections = db.prepare(`SELECT * FROM website_sections WHERE website_id = ? ORDER BY sort_order ASC`).all(site.id as string) as Array<Record<string, unknown>>;
  const revisions = db.prepare(`SELECT id, version_number, note, created_at FROM website_revisions WHERE website_id = ? ORDER BY version_number DESC LIMIT 15`).all(site.id as string);
  const qr = db.prepare(`SELECT id, short_code, scan_count FROM qr_codes WHERE website_id = ? LIMIT 1`).get(site.id as string);

  res.json({
    website: {
      ...site,
      theme_config: JSON.parse(String(site.theme_config || '{}')),
      sections: sections.map((s) => ({
        ...s,
        is_visible: Boolean(s.is_visible),
        content: JSON.parse(String(s.content || '{}')),
      })),
    },
    revisions,
    qrCode: qr || null,
  });
});

resellerRouter.post('/websites', (req: AuthenticatedRequest, res) => {
  const resellerId = req.auth!.resellerId!;
  const entitlements = getResellerEntitlements(resellerId);
  if (!entitlements.subscription) {
    res.status(403).json({ error: 'Active subscription required.' });
    return;
  }
  if (entitlements.usage.websites >= entitlements.limits.mini_websites) {
    res.status(403).json({ error: `Mini website quota (${entitlements.limits.mini_websites}) reached.` });
    return;
  }

  const { clientId, templateId, businessName, slug } = req.body || {};
  if (!clientId || !businessName) {
    res.status(400).json({ error: 'Client and business name are required.' });
    return;
  }

  const client = db.prepare(`SELECT id FROM clients WHERE id = ? AND reseller_id = ?`).get(clientId, resellerId);
  if (!client) {
    res.status(404).json({ error: 'Client not found in your reseller workspace.' });
    return;
  }

  const tpl = (templateId
    ? db.prepare(`SELECT * FROM website_templates WHERE id = ?`).get(templateId)
    : db.prepare(`SELECT * FROM website_templates LIMIT 1`).get()) as
    | { id: string; default_theme: string; default_sections: string }
    | undefined;

  const baseSlug = slugify(slug || businessName);
  const collision = db.prepare(`SELECT id FROM mini_websites WHERE reseller_id = ? AND slug = ?`).get(resellerId, baseSlug);
  const finalSlug = collision ? `${baseSlug}-${generateShortCode(4)}` : baseSlug;

  const websiteId = generateId();
  const themeConfig = tpl ? JSON.parse(tpl.default_theme) : { primaryColor: '#0F4C3A', accentColor: '#B45309', backgroundColor: '#FAF9F6', fontFamily: 'Plus Jakarta Sans' };
  const sections = tpl ? (JSON.parse(tpl.default_sections) as Array<{ section_type: string; title: string; is_visible: boolean; content: unknown }>) : [];

  db.prepare(`
    INSERT INTO mini_websites (id, reseller_id, client_id, template_id, slug, business_name, status, theme_config, seo_title, custom_footer)
    VALUES (?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?)
  `).run(websiteId, resellerId, clientId, tpl?.id || null, finalSlug, String(businessName).trim(), JSON.stringify(themeConfig), String(businessName).trim(), `© ${String(businessName).trim()}`);

  const insertSec = db.prepare(`
    INSERT INTO website_sections (id, website_id, section_type, title, sort_order, is_visible, content)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  sections.forEach((sec, idx) => {
    insertSec.run(generateId(), websiteId, sec.section_type, sec.title, idx, sec.is_visible ? 1 : 0, JSON.stringify(sec.content));
  });

  // Automatically provision a linked Dynamic QR Code for the mini website
  const resellerRow = db.prepare(`SELECT slug FROM reseller_accounts WHERE id = ?`).get(resellerId) as { slug: string };
  const shortCode = generateShortCode(7);
  db.prepare(`
    INSERT INTO qr_codes (id, reseller_id, client_id, website_id, short_code, title, module_type, target_url, config)
    VALUES (?, ?, ?, ?, ?, ?, 'mini_business_website', ?, ?)
  `).run(
    generateId(),
    resellerId,
    clientId,
    websiteId,
    shortCode,
    `${String(businessName).trim()} Website QR`,
    `/r/${resellerRow.slug}/${finalSlug}`,
    JSON.stringify({ websiteSlug: finalSlug, resellerSlug: resellerRow.slug }),
  );

  res.status(201).json({ websiteId, slug: finalSlug, shortCode });
});

// Save draft (theme, metadata, ordered sections + create revision snapshot)
resellerRouter.put('/websites/:id', (req: AuthenticatedRequest, res) => {
  const resellerId = req.auth!.resellerId!;
  const websiteId = String(req.params.id);
  const site = db.prepare(`SELECT * FROM mini_websites WHERE id = ? AND reseller_id = ?`).get(websiteId, resellerId) as Record<string, unknown> | undefined;
  if (!site) {
    res.status(404).json({ error: 'Mini website not found.' });
    return;
  }

  const { businessName, slug, themeConfig, seoTitle, seoDescription, customFooter, sections, revisionNote } = req.body || {};

  let finalSlug = String(site.slug);
  if (slug && slugify(slug) !== finalSlug) {
    const candidate = slugify(slug);
    const conflict = db.prepare(`SELECT id FROM mini_websites WHERE reseller_id = ? AND slug = ? AND id != ?`).get(resellerId, candidate, websiteId);
    if (conflict) {
      res.status(409).json({ error: `Slug "${candidate}" is already in use by another website in your agency.` });
      return;
    }
    finalSlug = candidate;
  }

  const nextTheme = themeConfig ? JSON.stringify(themeConfig) : String(site.theme_config);
  db.prepare(`
    UPDATE mini_websites
    SET business_name = COALESCE(?, business_name),
        slug = ?,
        theme_config = ?,
        seo_title = COALESCE(?, seo_title),
        seo_description = COALESCE(?, seo_description),
        custom_footer = COALESCE(?, custom_footer),
        updated_at = datetime('now')
    WHERE id = ? AND reseller_id = ?
  `).run(businessName ?? null, finalSlug, nextTheme, seoTitle ?? null, seoDescription ?? null, customFooter ?? null, websiteId, resellerId);

  if (Array.isArray(sections)) {
    db.prepare(`DELETE FROM website_sections WHERE website_id = ?`).run(websiteId);
    const insertSec = db.prepare(`
      INSERT INTO website_sections (id, website_id, section_type, title, sort_order, is_visible, content)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    sections.forEach((sec: { id?: string; section_type: string; title?: string; is_visible?: boolean; content?: unknown }, idx: number) => {
      insertSec.run(
        sec.id || generateId(),
        websiteId,
        sec.section_type,
        sec.title || sec.section_type,
        idx,
        sec.is_visible === false ? 0 : 1,
        JSON.stringify(sec.content || {}),
      );
    });
  }

  // Save revision snapshot
  const lastVer = db.prepare(`SELECT COALESCE(MAX(version_number), 0) as v FROM website_revisions WHERE website_id = ?`).get(websiteId) as { v: number };
  db.prepare(`
    INSERT INTO website_revisions (id, website_id, version_number, snapshot, created_by, note)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    generateId(),
    websiteId,
    lastVer.v + 1,
    JSON.stringify({ theme_config: themeConfig || JSON.parse(String(site.theme_config)), sections: sections || [] }),
    req.auth!.userId,
    revisionNote || 'Draft saved',
  );

  // Sync linked QR target_url if slug changed
  const resellerRow = db.prepare(`SELECT slug FROM reseller_accounts WHERE id = ?`).get(resellerId) as { slug: string };
  db.prepare(`UPDATE qr_codes SET target_url = ? WHERE website_id = ?`).run(`/r/${resellerRow.slug}/${finalSlug}`, websiteId);

  res.json({ ok: true, slug: finalSlug, version: lastVer.v + 1 });
});

resellerRouter.post('/websites/:id/publish', (req: AuthenticatedRequest, res) => {
  const resellerId = req.auth!.resellerId!;
  const { publish } = req.body || {};
  const nextStatus = publish === false ? 'unpublished' : 'published';
  const result = db.prepare(`
    UPDATE mini_websites
    SET status = ?, published_at = CASE WHEN ? = 'published' THEN datetime('now') ELSE published_at END, updated_at = datetime('now')
    WHERE id = ? AND reseller_id = ?
  `).run(nextStatus, nextStatus, String(req.params.id), resellerId);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Mini website not found.' });
    return;
  }
  writeAuditLog({
    actorUserId: req.auth!.userId,
    resellerId,
    action: `website.${nextStatus}`,
    entityType: 'mini_website',
    entityId: String(req.params.id),
  });
  res.json({ ok: true, status: nextStatus });
});

resellerRouter.post('/websites/:id/restore/:revisionId', (req: AuthenticatedRequest, res) => {
  const resellerId = req.auth!.resellerId!;
  const site = db.prepare(`SELECT id FROM mini_websites WHERE id = ? AND reseller_id = ?`).get(String(req.params.id), resellerId);
  if (!site) {
    res.status(404).json({ error: 'Mini website not found.' });
    return;
  }
  const rev = db.prepare(`SELECT * FROM website_revisions WHERE id = ? AND website_id = ?`).get(String(req.params.revisionId), String(req.params.id)) as
    | { snapshot: string; version_number: number }
    | undefined;
  if (!rev) {
    res.status(404).json({ error: 'Revision not found.' });
    return;
  }
  const snap = JSON.parse(rev.snapshot) as { theme_config: unknown; sections: Array<{ section_type: string; title: string; is_visible: boolean; content: unknown }> };
  db.prepare(`UPDATE mini_websites SET theme_config = ?, updated_at = datetime('now') WHERE id = ?`).run(
    JSON.stringify(snap.theme_config || {}),
    String(req.params.id),
  );
  if (Array.isArray(snap.sections)) {
    db.prepare(`DELETE FROM website_sections WHERE website_id = ?`).run(String(req.params.id));
    const ins = db.prepare(`INSERT INTO website_sections (id, website_id, section_type, title, sort_order, is_visible, content) VALUES (?, ?, ?, ?, ?, ?, ?)`);
    snap.sections.forEach((s, i) => ins.run(generateId(), String(req.params.id), s.section_type, s.title, i, s.is_visible === false ? 0 : 1, JSON.stringify(s.content || {})));
  }
  res.json({ ok: true, restoredVersion: rev.version_number });
});

// 4. QR Tools (25 Modules) & Operational Entries
resellerRouter.get('/qr-tools', (req: AuthenticatedRequest, res) => {
  const resellerId = req.auth!.resellerId!;
  const qrCodes = db.prepare(`
    SELECT q.*, c.business_name as client_business_name
    FROM qr_codes q
    LEFT JOIN clients c ON c.id = q.client_id
    WHERE q.reseller_id = ?
    ORDER BY q.created_at DESC
  `).all(resellerId) as Array<Record<string, unknown>>;

  res.json({
    qrCodes: qrCodes.map((q) => ({
      ...q,
      is_dynamic: Boolean(q.is_dynamic),
      is_active: Boolean(q.is_active),
      config: JSON.parse(String(q.config || '{}')),
    })),
  });
});

resellerRouter.post('/qr-tools', (req: AuthenticatedRequest, res) => {
  const resellerId = req.auth!.resellerId!;
  const entitlements = getResellerEntitlements(resellerId);
  if (!entitlements.subscription) {
    res.status(403).json({ error: 'Active package required to provision QR tools.' });
    return;
  }
  if (entitlements.usage.qrCodes >= entitlements.limits.qr_business_tools) {
    res.status(403).json({ error: `QR tools limit (${entitlements.limits.qr_business_tools}) reached.` });
    return;
  }

  const { title, moduleType, clientId, websiteId, targetUrl, config } = req.body || {};
  const spec = PRODUCT_MODULES.find((m) => m.key === moduleType);
  if (!spec) {
    res.status(400).json({ error: 'Invalid QR module type.' });
    return;
  }
  if (!title) {
    res.status(400).json({ error: 'QR title is required.' });
    return;
  }

  const shortCode = generateShortCode(7);
  const qrId = generateId();
  const finalConfig = { ...spec.defaultConfig, ...(config || {}) };
  const resolvedTarget = targetUrl || `/m/${shortCode}`;

  db.prepare(`
    INSERT INTO qr_codes (id, reseller_id, client_id, website_id, short_code, title, module_type, target_url, config, is_dynamic, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1)
  `).run(qrId, resellerId, clientId || null, websiteId || null, shortCode, String(title).trim(), moduleType, resolvedTarget, JSON.stringify(finalConfig));

  const created = db.prepare(`SELECT * FROM qr_codes WHERE id = ?`).get(qrId) as Record<string, unknown>;
  res.status(201).json({
    qrCode: { ...created, config: JSON.parse(String(created.config)) },
  });
});

resellerRouter.put('/qr-tools/:id', (req: AuthenticatedRequest, res) => {
  const resellerId = req.auth!.resellerId!;
  const existing = db.prepare(`SELECT * FROM qr_codes WHERE id = ? AND reseller_id = ?`).get(String(req.params.id), resellerId) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'QR tool not found.' });
    return;
  }
  const { title, targetUrl, config, isActive, clientId } = req.body || {};
  db.prepare(`
    UPDATE qr_codes
    SET title = COALESCE(?, title),
        target_url = COALESCE(?, target_url),
        config = COALESCE(?, config),
        is_active = COALESCE(?, is_active),
        client_id = COALESCE(?, client_id),
        updated_at = datetime('now')
    WHERE id = ? AND reseller_id = ?
  `).run(
    title ?? null,
    targetUrl ?? null,
    config ? JSON.stringify(config) : null,
    isActive !== undefined ? (isActive ? 1 : 0) : null,
    clientId !== undefined ? clientId : null,
    String(req.params.id),
    resellerId,
  );
  const updated = db.prepare(`SELECT * FROM qr_codes WHERE id = ?`).get(String(req.params.id)) as Record<string, unknown>;
  res.json({ qrCode: { ...updated, config: JSON.parse(String(updated.config)) } });
});

resellerRouter.delete('/qr-tools/:id', (req: AuthenticatedRequest, res) => {
  const result = db.prepare(`DELETE FROM qr_codes WHERE id = ? AND reseller_id = ?`).run(String(req.params.id), req.auth!.resellerId!);
  if (result.changes === 0) {
    res.status(404).json({ error: 'QR tool not found.' });
    return;
  }
  res.json({ ok: true });
});

resellerRouter.get('/qr-tools/:id/image', async (req: AuthenticatedRequest, res) => {
  const qr = db.prepare(`SELECT short_code FROM qr_codes WHERE id = ? AND reseller_id = ?`).get(String(req.params.id), req.auth!.resellerId!) as
    | { short_code: string }
    | undefined;
  if (!qr) {
    res.status(404).json({ error: 'QR code not found' });
    return;
  }
  const origin = String(req.query.origin || `${req.protocol}://${req.get('host')}`);
  const target = `${origin}/q/${qr.short_code}`;
  const format = req.query.format === 'svg' ? 'svg' : 'png';
  if (format === 'svg') {
    const svg = await QRCode.toString(target, { type: 'svg', margin: 2, width: 320 });
    res.type('image/svg+xml').send(svg);
  } else {
    const dataUrl = await QRCode.toDataURL(target, { margin: 2, width: 480 });
    res.json({ dataUrl, url: target });
  }
});

// Operational Module Entries (Queue next token, Visitor Approve/Reject, Complaints status, Bookings, etc.)
resellerRouter.get('/qr-tools/:id/entries', (req: AuthenticatedRequest, res) => {
  const entries = db.prepare(`
    SELECT * FROM module_entries WHERE qr_code_id = ? AND reseller_id = ? ORDER BY created_at DESC LIMIT 100
  `).all(String(req.params.id), req.auth!.resellerId!) as Array<Record<string, unknown>>;
  res.json({
    entries: entries.map((e) => ({ ...e, payload: JSON.parse(String(e.payload || '{}')) })),
  });
});

resellerRouter.patch('/module-entries/:entryId', (req: AuthenticatedRequest, res) => {
  const { status } = req.body || {};
  if (!status) {
    res.status(400).json({ error: 'Status is required.' });
    return;
  }
  const entry = db.prepare(`SELECT * FROM module_entries WHERE id = ? AND reseller_id = ?`).get(String(req.params.entryId), req.auth!.resellerId!) as
    | { id: string; qr_code_id: string; entry_type: string; payload: string }
    | undefined;
  if (!entry) {
    res.status(404).json({ error: 'Entry not found.' });
    return;
  }
  db.prepare(`UPDATE module_entries SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(String(status), entry.id);

  // If queue token moved to 'serving', update QR config activeServingNumber
  if (entry.entry_type === 'queue_token' && status === 'serving') {
    const payload = JSON.parse(entry.payload) as { tokenNumber?: number };
    const qr = db.prepare(`SELECT config FROM qr_codes WHERE id = ?`).get(entry.qr_code_id) as { config: string };
    const cfg = JSON.parse(qr.config || '{}');
    cfg.activeServingNumber = payload.tokenNumber || cfg.activeServingNumber;
    db.prepare(`UPDATE qr_codes SET config = ? WHERE id = ?`).run(JSON.stringify(cfg), entry.qr_code_id);
  }

  res.json({ ok: true });
});

// 5. Custom Domains
resellerRouter.get('/domains', (req: AuthenticatedRequest, res) => {
  const domains = db.prepare(`
    SELECT d.*, w.business_name as website_name
    FROM custom_domains d
    LEFT JOIN mini_websites w ON w.id = d.website_id
    WHERE d.reseller_id = ?
    ORDER BY d.created_at DESC
  `).all(req.auth!.resellerId!);
  res.json({ domains });
});

resellerRouter.post('/domains', (req: AuthenticatedRequest, res) => {
  const resellerId = req.auth!.resellerId!;
  const entitlements = getResellerEntitlements(resellerId);
  if (!entitlements.limits.custom_domain_support) {
    res.status(403).json({ error: 'Custom domain mapping is not included in your current package. Upgrade or add the Custom Domain Pack.' });
    return;
  }
  const { domain, scope, websiteId } = req.body || {};
  if (!domain || !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(String(domain).trim())) {
    res.status(400).json({ error: 'Enter a valid domain name (e.g., portal.youragency.com).' });
    return;
  }
  const cleanDomain = String(domain).trim().toLowerCase();
  const exists = db.prepare(`SELECT id FROM custom_domains WHERE lower(domain) = ?`).get(cleanDomain);
  if (exists) {
    res.status(409).json({ error: 'This domain is already registered on the platform.' });
    return;
  }
  const id = generateId();
  const token = `arwc-verify=${generateShortCode(12)}`;
  db.prepare(`
    INSERT INTO custom_domains (id, reseller_id, website_id, domain, scope, dns_target, verification_token, verification_status)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')
  `).run(id, resellerId, websiteId || null, cleanDomain, scope === 'client_site' ? 'client_site' : 'reseller_brand', `cname.${env.platformDomain}`, token);

  const created = db.prepare(`SELECT * FROM custom_domains WHERE id = ?`).get(id);
  res.status(201).json({ domain: created });
});

resellerRouter.delete('/domains/:id', (req: AuthenticatedRequest, res) => {
  db.prepare(`DELETE FROM custom_domains WHERE id = ? AND reseller_id = ?`).run(String(req.params.id), req.auth!.resellerId!);
  res.json({ ok: true });
});

// 6. Orders, Payments & Invoices
resellerRouter.get('/orders', (req: AuthenticatedRequest, res) => {
  const resellerId = req.auth!.resellerId!;
  const orders = db.prepare(`
    SELECT o.*, p.name as package_name, a.name as addon_name,
      (SELECT status FROM payments pay WHERE pay.order_id = o.id ORDER BY pay.created_at DESC LIMIT 1) as payment_status,
      (SELECT gateway FROM payments pay WHERE pay.order_id = o.id ORDER BY pay.created_at DESC LIMIT 1) as payment_gateway
    FROM orders o
    LEFT JOIN packages p ON p.id = o.package_id
    LEFT JOIN add_ons a ON a.id = o.add_on_id
    WHERE o.reseller_id = ?
    ORDER BY o.created_at DESC
  `).all(resellerId);
  res.json({ orders });
});

resellerRouter.get('/payments', (req: AuthenticatedRequest, res) => {
  const payments = db.prepare(`
    SELECT pay.*, o.order_number, o.order_scope
    FROM payments pay
    JOIN orders o ON o.id = pay.order_id
    WHERE pay.reseller_id = ?
    ORDER BY pay.created_at DESC
  `).all(req.auth!.resellerId!);
  res.json({ payments });
});

resellerRouter.get('/invoices', (req: AuthenticatedRequest, res) => {
  const invoices = db.prepare(`SELECT * FROM invoices WHERE reseller_id = ? ORDER BY issued_at DESC`).all(req.auth!.resellerId!) as Array<Record<string, unknown>>;
  const items = db.prepare(`SELECT * FROM invoice_items WHERE invoice_id IN (SELECT id FROM invoices WHERE reseller_id = ?)`).all(req.auth!.resellerId!) as Array<Record<string, unknown>>;
  const byInv = new Map<string, Array<Record<string, unknown>>>();
  for (const it of items) {
    const id = String(it.invoice_id);
    if (!byInv.has(id)) byInv.set(id, []);
    byInv.get(id)!.push(it);
  }
  res.json({
    invoices: invoices.map((inv) => ({ ...inv, items: byInv.get(String(inv.id)) || [] })),
  });
});

// 7. Leads CRM
resellerRouter.get('/leads', (req: AuthenticatedRequest, res) => {
  const leads = db.prepare(`
    SELECT l.*, c.business_name as client_business_name, w.business_name as website_name, q.title as qr_title
    FROM leads l
    LEFT JOIN clients c ON c.id = l.client_id
    LEFT JOIN mini_websites w ON w.id = l.website_id
    LEFT JOIN qr_codes q ON q.id = l.qr_code_id
    WHERE l.reseller_id = ?
    ORDER BY l.created_at DESC
  `).all(req.auth!.resellerId!);
  res.json({ leads });
});

resellerRouter.patch('/leads/:id', (req: AuthenticatedRequest, res) => {
  const { status } = req.body || {};
  db.prepare(`UPDATE leads SET status = ? WHERE id = ? AND reseller_id = ?`).run(String(status), String(req.params.id), req.auth!.resellerId!);
  res.json({ ok: true });
});

// 8. Analytics
resellerRouter.get('/analytics', (req: AuthenticatedRequest, res) => {
  const resellerId = req.auth!.resellerId!;
  const topQr = db.prepare(`SELECT id, title, module_type, short_code, scan_count FROM qr_codes WHERE reseller_id = ? ORDER BY scan_count DESC LIMIT 10`).all(resellerId);
  const topSites = db.prepare(`SELECT id, business_name, slug, visit_count, status FROM mini_websites WHERE reseller_id = ? ORDER BY visit_count DESC LIMIT 10`).all(resellerId);
  const scansByDevice = db.prepare(`SELECT COALESCE(device_type, 'mobile') as device, COUNT(*) as count FROM qr_scans WHERE reseller_id = ? GROUP BY device`).all(resellerId);
  const recentScans = db.prepare(`SELECT date(scanned_at) as day, COUNT(*) as count FROM qr_scans WHERE reseller_id = ? GROUP BY day ORDER BY day DESC LIMIT 14`).all(resellerId);

  res.json({ topQr, topSites, scansByDevice, recentScans });
});

// 9. Branding Settings & White-Label Agency Site
resellerRouter.get('/branding', (req: AuthenticatedRequest, res) => {
  const reseller = db.prepare(`SELECT * FROM reseller_accounts WHERE id = ?`).get(req.auth!.resellerId!) as Record<string, unknown>;
  res.json({
    branding: {
      ...reseller,
      white_label_enabled: Boolean(reseller.white_label_enabled),
      agency_site_config: JSON.parse(String(reseller.agency_site_config || '{}')),
    },
  });
});

resellerRouter.put('/branding', (req: AuthenticatedRequest, res) => {
  const b = req.body || {};
  const resellerId = req.auth!.resellerId!;
  if (b.subdomain) {
    const cleanSub = slugify(String(b.subdomain));
    const conflict = db.prepare(`SELECT id FROM reseller_accounts WHERE lower(subdomain) = ? AND id != ?`).get(cleanSub, resellerId);
    if (conflict) {
      res.status(409).json({ error: 'Subdomain is already taken by another partner.' });
      return;
    }
  }
  db.prepare(`
    UPDATE reseller_accounts
    SET agency_name = COALESCE(?, agency_name),
        subdomain = COALESCE(?, subdomain),
        white_label_enabled = COALESCE(?, white_label_enabled),
        brand_primary_color = COALESCE(?, brand_primary_color),
        brand_accent_color = COALESCE(?, brand_accent_color),
        brand_font_family = COALESCE(?, brand_font_family),
        logo_url = COALESCE(?, logo_url),
        favicon_url = COALESCE(?, favicon_url),
        login_banner_title = COALESCE(?, login_banner_title),
        login_banner_subtitle = COALESCE(?, login_banner_subtitle),
        email_sender_name = COALESCE(?, email_sender_name),
        footer_text = COALESCE(?, footer_text),
        support_email = COALESCE(?, support_email),
        support_phone = COALESCE(?, support_phone),
        support_whatsapp = COALESCE(?, support_whatsapp),
        agency_site_config = COALESCE(?, agency_site_config),
        updated_at = datetime('now')
    WHERE id = ?
  `).run(
    b.agency_name ?? null,
    b.subdomain ? slugify(String(b.subdomain)) : null,
    b.white_label_enabled !== undefined ? (b.white_label_enabled ? 1 : 0) : null,
    b.brand_primary_color ?? null,
    b.brand_accent_color ?? null,
    b.brand_font_family ?? null,
    b.logo_url ?? null,
    b.favicon_url ?? null,
    b.login_banner_title ?? null,
    b.login_banner_subtitle ?? null,
    b.email_sender_name ?? null,
    b.footer_text ?? null,
    b.support_email ?? null,
    b.support_phone ?? null,
    b.support_whatsapp ?? null,
    b.agency_site_config ? JSON.stringify(b.agency_site_config) : null,
    resellerId,
  );
  res.json({ ok: true });
});

// 10. Team Management
resellerRouter.get('/team', (req: AuthenticatedRequest, res) => {
  const members = db.prepare(`
    SELECT m.*, u.email, p.full_name, p.mobile
    FROM reseller_team_members m
    JOIN users u ON u.id = m.user_id
    JOIN profiles p ON p.user_id = u.id
    WHERE m.reseller_id = ?
  `).all(req.auth!.resellerId!);
  res.json({ members });
});

resellerRouter.post('/team', (req: AuthenticatedRequest, res) => {
  const resellerId = req.auth!.resellerId!;
  const entitlements = getResellerEntitlements(resellerId);
  if (entitlements.usage.teamMembers >= entitlements.limits.team_members) {
    res.status(403).json({ error: `Team seat limit (${entitlements.limits.team_members}) reached for your plan.` });
    return;
  }
  const { fullName, email, mobile, password, roleTitle } = req.body || {};
  if (!fullName || !email || !password || String(password).length < 8) {
    res.status(400).json({ error: 'Full name, email, and password (min 8 chars) are required.' });
    return;
  }
  const cleanEmail = String(email).trim().toLowerCase();
  if (db.prepare(`SELECT id FROM users WHERE lower(email) = ?`).get(cleanEmail)) {
    res.status(409).json({ error: 'User with this email already exists.' });
    return;
  }
  const userId = generateId();
  db.prepare(`INSERT INTO users (id, email, password_hash, is_active) VALUES (?, ?, ?, 1)`).run(userId, cleanEmail, hashPassword(String(password)));
  db.prepare(`INSERT INTO profiles (id, user_id, role_code, full_name, mobile) VALUES (?, ?, 'reseller_staff', ?, ?)`).run(
    generateId(),
    userId,
    String(fullName).trim(),
    mobile ? String(mobile).trim() : null,
  );
  const memberId = generateId();
  db.prepare(`INSERT INTO reseller_team_members (id, reseller_id, user_id, role_title) VALUES (?, ?, ?, ?)`).run(
    memberId,
    resellerId,
    userId,
    roleTitle || 'Account Manager',
  );
  res.status(201).json({ ok: true, id: memberId });
});

resellerRouter.delete('/team/:id', (req: AuthenticatedRequest, res) => {
  db.prepare(`DELETE FROM reseller_team_members WHERE id = ? AND reseller_id = ?`).run(String(req.params.id), req.auth!.resellerId!);
  res.json({ ok: true });
});

// 11. Support Tickets
resellerRouter.get('/tickets', (req: AuthenticatedRequest, res) => {
  const tickets = db.prepare(`SELECT * FROM support_tickets WHERE reseller_id = ? ORDER BY updated_at DESC`).all(req.auth!.resellerId!) as Array<Record<string, unknown>>;
  res.json({ tickets: tickets.map((t) => ({ ...t, messages: JSON.parse(String(t.messages || '[]')) })) });
});

resellerRouter.post('/tickets', (req: AuthenticatedRequest, res) => {
  const { subject, category, priority, message } = req.body || {};
  if (!subject || !message) {
    res.status(400).json({ error: 'Subject and message are required.' });
    return;
  }
  const id = generateId();
  const num = `TKT-${Math.floor(10000 + Math.random() * 90000)}`;
  const initialMsgs = [{ senderRole: req.auth!.role, text: String(message).trim(), at: new Date().toISOString() }];
  db.prepare(`
    INSERT INTO support_tickets (id, ticket_number, reseller_id, created_by, subject, category, priority, status, messages)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'open', ?)
  `).run(id, num, req.auth!.resellerId!, req.auth!.userId, String(subject).trim(), category || 'technical', priority || 'normal', JSON.stringify(initialMsgs));
  res.status(201).json({ ok: true, ticketNumber: num, id });
});

resellerRouter.post('/tickets/:id/reply', (req: AuthenticatedRequest, res) => {
  const { message } = req.body || {};
  const ticket = db.prepare(`SELECT * FROM support_tickets WHERE id = ? AND reseller_id = ?`).get(String(req.params.id), req.auth!.resellerId!) as
    | { id: string; messages: string }
    | undefined;
  if (!ticket || !message) {
    res.status(404).json({ error: 'Ticket not found or message missing.' });
    return;
  }
  const msgs = JSON.parse(ticket.messages || '[]') as Array<unknown>;
  msgs.push({ senderRole: req.auth!.role, text: String(message).trim(), at: new Date().toISOString() });
  db.prepare(`UPDATE support_tickets SET messages = ?, updated_at = datetime('now') WHERE id = ?`).run(JSON.stringify(msgs), ticket.id);
  res.json({ ok: true });
});

// 12. Account Settings (Business & Tax Details)
resellerRouter.get('/account-settings', (req: AuthenticatedRequest, res) => {
  const resellerId = req.auth!.resellerId!;
  const profile = db.prepare(`SELECT full_name, mobile, address, city, state, pin_code FROM profiles WHERE user_id = ?`).get(req.auth!.userId);
  const business = db.prepare(`SELECT * FROM reseller_business_details WHERE reseller_id = ?`).get(resellerId);
  const documents = db.prepare(`SELECT id, doc_type, file_name, review_status, uploaded_at FROM reseller_documents WHERE reseller_id = ?`).all(resellerId);
  res.json({ profile, business, documents });
});

resellerRouter.put('/account-settings', (req: AuthenticatedRequest, res) => {
  const { fullName, mobile, address, city, state, pinCode, gstin } = req.body || {};
  db.prepare(`
    UPDATE profiles
    SET full_name = COALESCE(?, full_name),
        mobile = COALESCE(?, mobile),
        address = COALESCE(?, address),
        city = COALESCE(?, city),
        state = COALESCE(?, state),
        pin_code = COALESCE(?, pin_code),
        updated_at = datetime('now')
    WHERE user_id = ?
  `).run(fullName ?? null, mobile ?? null, address ?? null, city ?? null, state ?? null, pinCode ?? null, req.auth!.userId);

  if (gstin !== undefined) {
    const cleaned = String(gstin).trim().toUpperCase();
    if (cleaned && !validateGstinFormat(cleaned)) {
      res.status(400).json({ error: 'GSTIN format is invalid.' });
      return;
    }
    db.prepare(`
      UPDATE reseller_business_details
      SET gst_registered = ?, gstin = ?, gstin_format_valid = ?, updated_at = datetime('now')
      WHERE reseller_id = ?
    `).run(cleaned ? 1 : 0, cleaned || null, cleaned ? 1 : 0, req.auth!.resellerId!);
  }

  res.json({ ok: true });
});
