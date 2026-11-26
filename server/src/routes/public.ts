import { Router } from 'express';
import { db, getSetting } from '../db/database.js';
import { PRODUCT_MODULES } from '../data/catalog.js';
import { generateId } from '../services/security.js';
import { rateLimit } from '../middleware/auth.js';

export const publicRouter = Router();

// Platform & White-Label Context Resolution (by slug, subdomain, or custom domain)
publicRouter.get('/tenant', (req, res) => {
  const slug = req.query.slug ? String(req.query.slug).trim().toLowerCase() : '';
  const host = (req.query.host ? String(req.query.host) : req.headers.host || '').split(':')[0].toLowerCase();

  let reseller: Record<string, unknown> | undefined;

  if (slug) {
    reseller = db.prepare(`
      SELECT id, agency_name, slug, subdomain, status, white_label_enabled,
             brand_primary_color, brand_accent_color, brand_font_family,
             logo_url, favicon_url, login_banner_title, login_banner_subtitle,
             footer_text, support_email, support_phone, support_whatsapp, agency_site_config
      FROM reseller_accounts WHERE slug = ? AND status = 'active'
    `).get(slug) as Record<string, unknown> | undefined;
  } else if (host && host !== 'localhost' && host !== '127.0.0.1') {
    const domainMatch = db.prepare(`
      SELECT reseller_id, website_id, scope FROM custom_domains WHERE lower(domain) = ? AND verification_status = 'verified'
    `).get(host) as { reseller_id: string; website_id: string | null; scope: string } | undefined;

    if (domainMatch) {
      reseller = db.prepare(`
        SELECT id, agency_name, slug, subdomain, status, white_label_enabled,
               brand_primary_color, brand_accent_color, brand_font_family,
               logo_url, favicon_url, login_banner_title, login_banner_subtitle,
               footer_text, support_email, support_phone, support_whatsapp, agency_site_config
        FROM reseller_accounts WHERE id = ? AND status = 'active'
      `).get(domainMatch.reseller_id) as Record<string, unknown> | undefined;
    } else if (host.includes('.')) {
      const sub = host.split('.')[0];
      if (sub && sub !== 'www' && sub !== 'arwebsitecreators') {
        reseller = db.prepare(`
          SELECT id, agency_name, slug, subdomain, status, white_label_enabled,
                 brand_primary_color, brand_accent_color, brand_font_family,
                 logo_url, favicon_url, login_banner_title, login_banner_subtitle,
                 footer_text, support_email, support_phone, support_whatsapp, agency_site_config
          FROM reseller_accounts WHERE lower(subdomain) = ? AND status = 'active'
        `).get(sub) as Record<string, unknown> | undefined;
      }
    }
  }

  const gstEnabled = Boolean(getSetting('gst_enabled', false));
  const gstRatePercent = Number(getSetting('gst_rate_percent', 18));

  res.json({
    platform: {
      name: String(getSetting('operator_name', 'AR Website Creators')),
      gstEnabled,
      gstRatePercent: gstEnabled ? gstRatePercent : 0,
      announcement: String(getSetting('platform_announcement', '')),
    },
    tenant: reseller
      ? {
          ...reseller,
          agency_site_config: JSON.parse(String(reseller.agency_site_config || '{}')),
        }
      : null,
  });
});

publicRouter.get('/packages', (_req, res) => {
  const packages = db.prepare(`SELECT * FROM packages WHERE is_active = 1 ORDER BY sort_order ASC`).all() as Array<Record<string, unknown>>;
  const features = db.prepare(`SELECT * FROM package_features`).all() as Array<Record<string, unknown>>;
  const addOns = db.prepare(`SELECT * FROM add_ons WHERE is_active = 1`).all();

  const byPkg = new Map<string, Array<Record<string, unknown>>>();
  for (const f of features) {
    const pid = String(f.package_id);
    if (!byPkg.has(pid)) byPkg.set(pid, []);
    byPkg.get(pid)!.push(f);
  }

  const gstEnabled = Boolean(getSetting('gst_enabled', false));
  const gstRatePercent = Number(getSetting('gst_rate_percent', 18));

  res.json({
    gstEnabled,
    gstRatePercent: gstEnabled ? gstRatePercent : 0,
    gstDisclosure: gstEnabled
      ? `GST (${gstRatePercent}%) applies as CGST+SGST or IGST based on billing state.`
      : 'Operator GST registration is currently not enabled; Payment Receipts are issued without GST surcharge.',
    packages: packages.map((p) => ({
      ...p,
      features: byPkg.get(String(p.id)) || [],
    })),
    addOns,
  });
});

publicRouter.get('/modules', (_req, res) => {
  const rows = db.prepare(`SELECT * FROM product_modules ORDER BY number ASC`).all() as Array<{
    key: string;
    number: number;
    name: string;
    category: string;
    short_desc: string;
    is_enabled: number;
    default_config: string;
  }>;
  res.json({
    modules: rows.map((r) => ({
      ...r,
      supportsSubmissions: PRODUCT_MODULES.find((m) => m.key === r.key)?.supportsSubmissions ?? false,
      dynamicRedirectRecommended: PRODUCT_MODULES.find((m) => m.key === r.key)?.dynamicRedirectRecommended ?? false,
      default_config: JSON.parse(r.default_config || '{}'),
    })),
  });
});

publicRouter.get('/templates', (_req, res) => {
  const rows = db.prepare(`SELECT * FROM website_templates WHERE is_active = 1`).all() as Array<{
    id: string;
    code: string;
    name: string;
    category: string;
    description: string;
    default_theme: string;
    default_sections: string;
  }>;
  res.json({
    templates: rows.map((t) => ({
      ...t,
      default_theme: JSON.parse(t.default_theme),
      default_sections: JSON.parse(t.default_sections),
    })),
  });
});

publicRouter.get('/faqs', (_req, res) => {
  const page = db.prepare(`SELECT content FROM cms_pages WHERE slug = 'faqs'`).get() as { content: string } | undefined;
  res.json({ faqs: page ? JSON.parse(page.content) : [] });
});

publicRouter.post('/contact', rateLimit(10, 60_000), (req, res) => {
  const { name, email, phone, company, topic, message } = req.body || {};
  if (!name || !email || !message) {
    res.status(400).json({ error: 'Name, email, and message are required.' });
    return;
  }
  const id = generateId();
  db.prepare(`
    INSERT INTO contact_inquiries (id, name, email, phone, company, topic, message)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, String(name).trim(), String(email).trim(), phone ? String(phone) : null, company ? String(company) : null, topic ? String(topic) : 'General', String(message).trim());
  res.status(201).json({ ok: true, id });
});

// Published Reseller Branded Website
publicRouter.get('/reseller-site/:resellerSlug', (req, res) => {
  const slug = String(req.params.resellerSlug).toLowerCase();
  const reseller = db.prepare(`
    SELECT id, agency_name, slug, subdomain, status, white_label_enabled,
           brand_primary_color, brand_accent_color, brand_font_family,
           logo_url, favicon_url, footer_text, support_email, support_phone, support_whatsapp, agency_site_config
    FROM reseller_accounts WHERE slug = ? AND status = 'active'
  `).get(slug) as Record<string, unknown> | undefined;

  if (!reseller) {
    res.status(404).json({ error: 'Agency site not found or inactive.' });
    return;
  }

  const publishedSites = db.prepare(`
    SELECT id, slug, business_name, seo_description, published_at
    FROM mini_websites WHERE reseller_id = ? AND status = 'published' ORDER BY published_at DESC LIMIT 6
  `).all(reseller.id as string);

  res.json({
    reseller: {
      ...reseller,
      agency_site_config: JSON.parse(String(reseller.agency_site_config || '{}')),
    },
    publishedSites,
  });
});

// Published Client Mini Website
publicRouter.get('/mini-site/:resellerSlug/:siteSlug', (req, res) => {
  const resellerSlug = String(req.params.resellerSlug).toLowerCase();
  const siteSlug = String(req.params.siteSlug).toLowerCase();

  const reseller = db.prepare(`
    SELECT id, agency_name, slug, white_label_enabled, brand_primary_color, brand_accent_color,
           logo_url, footer_text, support_email, support_phone, support_whatsapp
    FROM reseller_accounts WHERE slug = ? AND status = 'active'
  `).get(resellerSlug) as Record<string, unknown> | undefined;

  if (!reseller) {
    res.status(404).json({ error: 'Reseller workspace not found.' });
    return;
  }

  const site = db.prepare(`
    SELECT * FROM mini_websites WHERE reseller_id = ? AND slug = ? AND status = 'published'
  `).get(reseller.id as string, siteSlug) as Record<string, unknown> | undefined;

  if (!site) {
    res.status(404).json({ error: 'Published mini website not found.' });
    return;
  }

  db.prepare(`UPDATE mini_websites SET visit_count = visit_count + 1 WHERE id = ?`).run(site.id as string);

  const sections = db.prepare(`
    SELECT id, section_type, title, sort_order, is_visible, content
    FROM website_sections WHERE website_id = ? AND is_visible = 1 ORDER BY sort_order ASC
  `).all(site.id as string) as Array<Record<string, unknown>>;

  res.json({
    reseller,
    website: {
      ...site,
      theme_config: JSON.parse(String(site.theme_config || '{}')),
      sections: sections.map((s) => ({
        ...s,
        content: JSON.parse(String(s.content || '{}')),
      })),
    },
  });
});

// Public Lead Inquiry from a Client Mini Website
publicRouter.post('/mini-site/:websiteId/lead', rateLimit(20, 60_000), (req, res) => {
  const websiteId = String(req.params.websiteId);
  const { name, email, phone, message } = req.body || {};
  if (!name || (!email && !phone)) {
    res.status(400).json({ error: 'Please provide your name and phone or email.' });
    return;
  }

  const site = db.prepare(`SELECT id, reseller_id, client_id FROM mini_websites WHERE id = ? AND status = 'published'`).get(websiteId) as
    | { id: string; reseller_id: string; client_id: string }
    | undefined;
  if (!site) {
    res.status(404).json({ error: 'Mini website not found.' });
    return;
  }

  const leadId = generateId();
  db.prepare(`
    INSERT INTO leads (id, reseller_id, client_id, website_id, source, name, email, phone, message)
    VALUES (?, ?, ?, ?, 'mini_website', ?, ?, ?, ?)
  `).run(
    leadId,
    site.reseller_id,
    site.client_id,
    site.id,
    String(name).trim(),
    email ? String(email).trim() : null,
    phone ? String(phone).trim() : null,
    message ? String(message).trim() : null,
  );

  res.status(201).json({ ok: true, id: leadId });
});
