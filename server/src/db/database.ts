import { DatabaseSync } from 'node:sqlite';
import { env } from '../config/env.js';
import { DEFAULT_ADDONS, DEFAULT_PACKAGES, DEFAULT_TEMPLATES, PRODUCT_MODULES } from '../data/catalog.js';
import { generateId, generateShortCode, hashPassword } from '../services/security.js';

export const db = new DatabaseSync(env.dbPath);

db.exec(`PRAGMA journal_mode = WAL;`);
db.exec(`PRAGMA foreign_keys = ON;`);

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      last_login_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS roles (
      code TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT
    );

    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      role_code TEXT NOT NULL REFERENCES roles(code),
      full_name TEXT NOT NULL,
      mobile TEXT,
      address TEXT,
      city TEXT,
      state TEXT,
      pin_code TEXT,
      avatar_url TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reseller_accounts (
      id TEXT PRIMARY KEY,
      owner_user_id TEXT NOT NULL REFERENCES users(id),
      agency_name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      subdomain TEXT UNIQUE,
      status TEXT NOT NULL DEFAULT 'pending_verification',
      verification_notes TEXT,
      white_label_enabled INTEGER NOT NULL DEFAULT 1,
      brand_primary_color TEXT NOT NULL DEFAULT '#0F4C3A',
      brand_accent_color TEXT NOT NULL DEFAULT '#B45309',
      brand_font_family TEXT NOT NULL DEFAULT 'Plus Jakarta Sans',
      logo_url TEXT,
      favicon_url TEXT,
      login_banner_title TEXT,
      login_banner_subtitle TEXT,
      email_sender_name TEXT,
      footer_text TEXT,
      support_email TEXT,
      support_phone TEXT,
      support_whatsapp TEXT,
      agency_site_config TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reseller_business_details (
      id TEXT PRIMARY KEY,
      reseller_id TEXT NOT NULL UNIQUE REFERENCES reseller_accounts(id) ON DELETE CASCADE,
      business_type TEXT NOT NULL,
      website_url TEXT,
      business_email TEXT NOT NULL,
      business_phone TEXT NOT NULL,
      gst_registered INTEGER NOT NULL DEFAULT 0,
      gstin TEXT,
      gstin_format_valid INTEGER NOT NULL DEFAULT 0,
      pan_number TEXT,
      udyam_registered INTEGER NOT NULL DEFAULT 0,
      udyam_number TEXT,
      other_registration_details TEXT,
      admin_verified INTEGER NOT NULL DEFAULT 0,
      verified_by TEXT REFERENCES users(id),
      verified_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reseller_documents (
      id TEXT PRIMARY KEY,
      reseller_id TEXT NOT NULL REFERENCES reseller_accounts(id) ON DELETE CASCADE,
      doc_type TEXT NOT NULL,
      file_name TEXT NOT NULL,
      storage_path TEXT NOT NULL,
      mime_type TEXT,
      file_size_bytes INTEGER,
      review_status TEXT NOT NULL DEFAULT 'pending',
      uploaded_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reseller_team_members (
      id TEXT PRIMARY KEY,
      reseller_id TEXT NOT NULL REFERENCES reseller_accounts(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role_title TEXT NOT NULL DEFAULT 'Account Manager',
      permissions TEXT NOT NULL DEFAULT '[]',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(reseller_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS packages (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      tagline TEXT,
      price_inr REAL NOT NULL,
      setup_fee_inr REAL NOT NULL DEFAULT 0,
      renewal_price_inr REAL NOT NULL,
      duration_days INTEGER NOT NULL DEFAULT 365,
      hosting_terms TEXT NOT NULL,
      domain_terms TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_featured INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS package_features (
      id TEXT PRIMARY KEY,
      package_id TEXT NOT NULL REFERENCES packages(id) ON DELETE CASCADE,
      feature_key TEXT NOT NULL,
      feature_label TEXT NOT NULL,
      limit_value INTEGER,
      is_enabled INTEGER NOT NULL DEFAULT 1,
      display_value TEXT NOT NULL,
      UNIQUE(package_id, feature_key)
    );

    CREATE TABLE IF NOT EXISTS subscriptions (
      id TEXT PRIMARY KEY,
      reseller_id TEXT NOT NULL REFERENCES reseller_accounts(id) ON DELETE CASCADE,
      package_id TEXT NOT NULL REFERENCES packages(id),
      status TEXT NOT NULL DEFAULT 'pending_payment',
      starts_at TEXT,
      expires_at TEXT,
      auto_renew INTEGER NOT NULL DEFAULT 0,
      custom_client_limit INTEGER,
      custom_website_limit INTEGER,
      custom_qr_limit INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS product_modules (
      key TEXT PRIMARY KEY,
      number INTEGER NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      short_desc TEXT NOT NULL,
      is_enabled INTEGER NOT NULL DEFAULT 1,
      default_config TEXT NOT NULL DEFAULT '{}'
    );

    CREATE TABLE IF NOT EXISTS clients (
      id TEXT PRIMARY KEY,
      reseller_id TEXT NOT NULL REFERENCES reseller_accounts(id) ON DELETE CASCADE,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      business_name TEXT NOT NULL,
      contact_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      category TEXT,
      city TEXT,
      selling_price_inr REAL NOT NULL DEFAULT 0,
      billing_status TEXT NOT NULL DEFAULT 'active',
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS website_templates (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT,
      default_theme TEXT NOT NULL DEFAULT '{}',
      default_sections TEXT NOT NULL DEFAULT '[]',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS mini_websites (
      id TEXT PRIMARY KEY,
      reseller_id TEXT NOT NULL REFERENCES reseller_accounts(id) ON DELETE CASCADE,
      client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      template_id TEXT REFERENCES website_templates(id),
      slug TEXT NOT NULL,
      business_name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft',
      theme_config TEXT NOT NULL DEFAULT '{}',
      seo_title TEXT,
      seo_description TEXT,
      custom_footer TEXT,
      published_at TEXT,
      visit_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(reseller_id, slug)
    );

    CREATE TABLE IF NOT EXISTS website_sections (
      id TEXT PRIMARY KEY,
      website_id TEXT NOT NULL REFERENCES mini_websites(id) ON DELETE CASCADE,
      section_type TEXT NOT NULL,
      title TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_visible INTEGER NOT NULL DEFAULT 1,
      content TEXT NOT NULL DEFAULT '{}',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS website_revisions (
      id TEXT PRIMARY KEY,
      website_id TEXT NOT NULL REFERENCES mini_websites(id) ON DELETE CASCADE,
      version_number INTEGER NOT NULL,
      snapshot TEXT NOT NULL,
      created_by TEXT REFERENCES users(id),
      note TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS custom_domains (
      id TEXT PRIMARY KEY,
      reseller_id TEXT NOT NULL REFERENCES reseller_accounts(id) ON DELETE CASCADE,
      website_id TEXT REFERENCES mini_websites(id) ON DELETE CASCADE,
      domain TEXT NOT NULL UNIQUE,
      scope TEXT NOT NULL,
      dns_target TEXT NOT NULL,
      verification_token TEXT NOT NULL,
      verification_status TEXT NOT NULL DEFAULT 'pending',
      ssl_status TEXT NOT NULL DEFAULT 'pending',
      verified_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS qr_codes (
      id TEXT PRIMARY KEY,
      reseller_id TEXT NOT NULL REFERENCES reseller_accounts(id) ON DELETE CASCADE,
      client_id TEXT REFERENCES clients(id) ON DELETE SET NULL,
      website_id TEXT REFERENCES mini_websites(id) ON DELETE SET NULL,
      short_code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      module_type TEXT NOT NULL,
      target_url TEXT,
      config TEXT NOT NULL DEFAULT '{}',
      is_dynamic INTEGER NOT NULL DEFAULT 1,
      is_active INTEGER NOT NULL DEFAULT 1,
      scan_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS qr_scans (
      id TEXT PRIMARY KEY,
      qr_code_id TEXT NOT NULL REFERENCES qr_codes(id) ON DELETE CASCADE,
      reseller_id TEXT NOT NULL REFERENCES reseller_accounts(id) ON DELETE CASCADE,
      ip_hash TEXT,
      user_agent TEXT,
      device_type TEXT,
      referrer TEXT,
      scanned_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS module_entries (
      id TEXT PRIMARY KEY,
      qr_code_id TEXT NOT NULL REFERENCES qr_codes(id) ON DELETE CASCADE,
      reseller_id TEXT NOT NULL REFERENCES reseller_accounts(id) ON DELETE CASCADE,
      client_id TEXT REFERENCES clients(id) ON DELETE SET NULL,
      entry_type TEXT NOT NULL,
      reference_code TEXT,
      status TEXT NOT NULL DEFAULT 'open',
      payload TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS leads (
      id TEXT PRIMARY KEY,
      reseller_id TEXT NOT NULL REFERENCES reseller_accounts(id) ON DELETE CASCADE,
      client_id TEXT REFERENCES clients(id) ON DELETE SET NULL,
      website_id TEXT REFERENCES mini_websites(id) ON DELETE SET NULL,
      qr_code_id TEXT REFERENCES qr_codes(id) ON DELETE SET NULL,
      source TEXT NOT NULL DEFAULT 'mini_website',
      name TEXT NOT NULL,
      email TEXT,
      phone TEXT,
      message TEXT,
      metadata TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'new',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS add_ons (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT,
      price_inr REAL NOT NULL,
      unit_label TEXT NOT NULL,
      quota_key TEXT,
      quota_increment INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS coupons (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      discount_type TEXT NOT NULL,
      discount_value REAL NOT NULL,
      max_uses INTEGER,
      used_count INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      order_number TEXT NOT NULL UNIQUE,
      order_scope TEXT NOT NULL,
      reseller_id TEXT NOT NULL REFERENCES reseller_accounts(id) ON DELETE CASCADE,
      client_id TEXT REFERENCES clients(id) ON DELETE SET NULL,
      package_id TEXT REFERENCES packages(id),
      add_on_id TEXT REFERENCES add_ons(id),
      coupon_code TEXT,
      subtotal_inr REAL NOT NULL,
      discount_inr REAL NOT NULL DEFAULT 0,
      cgst_inr REAL NOT NULL DEFAULT 0,
      sgst_inr REAL NOT NULL DEFAULT 0,
      igst_inr REAL NOT NULL DEFAULT 0,
      total_inr REAL NOT NULL,
      gst_applied INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending',
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      reseller_id TEXT NOT NULL REFERENCES reseller_accounts(id) ON DELETE CASCADE,
      gateway TEXT NOT NULL,
      gateway_order_id TEXT,
      gateway_payment_id TEXT,
      gateway_signature TEXT,
      manual_reference TEXT,
      manual_proof_url TEXT,
      amount_inr REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'INR',
      status TEXT NOT NULL DEFAULT 'created',
      verified_by TEXT REFERENCES users(id),
      verified_at TEXT,
      refund_id TEXT,
      refund_reason TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id TEXT PRIMARY KEY,
      invoice_number TEXT NOT NULL UNIQUE,
      document_type TEXT NOT NULL,
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      reseller_id TEXT NOT NULL REFERENCES reseller_accounts(id) ON DELETE CASCADE,
      client_id TEXT REFERENCES clients(id) ON DELETE SET NULL,
      issuer_name TEXT NOT NULL,
      issuer_gstin TEXT,
      issuer_state TEXT,
      buyer_name TEXT NOT NULL,
      buyer_gstin TEXT,
      buyer_address TEXT,
      buyer_state TEXT,
      subtotal_inr REAL NOT NULL,
      cgst_inr REAL NOT NULL DEFAULT 0,
      sgst_inr REAL NOT NULL DEFAULT 0,
      igst_inr REAL NOT NULL DEFAULT 0,
      total_inr REAL NOT NULL,
      issued_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS invoice_items (
      id TEXT PRIMARY KEY,
      invoice_id TEXT NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
      description TEXT NOT NULL,
      hsn_sac_code TEXT,
      quantity INTEGER NOT NULL DEFAULT 1,
      unit_price_inr REAL NOT NULL,
      line_total_inr REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS support_tickets (
      id TEXT PRIMARY KEY,
      ticket_number TEXT NOT NULL UNIQUE,
      reseller_id TEXT NOT NULL REFERENCES reseller_accounts(id) ON DELETE CASCADE,
      created_by TEXT NOT NULL REFERENCES users(id),
      subject TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'technical',
      priority TEXT NOT NULL DEFAULT 'normal',
      status TEXT NOT NULL DEFAULT 'open',
      messages TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      reseller_id TEXT REFERENCES reseller_accounts(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'info',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_user_id TEXT REFERENCES users(id),
      actor_role TEXT,
      reseller_id TEXT REFERENCES reseller_accounts(id),
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      metadata TEXT NOT NULL DEFAULT '{}',
      ip_address TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS platform_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS cms_pages (
      slug TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS contact_inquiries (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT,
      company TEXT,
      topic TEXT,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  seedInitialData();
}

function seedInitialData() {
  const roles = [
    ['super_admin', 'Super Admin', 'Master platform administrator for AR Website Creators'],
    ['reseller_admin', 'Reseller Admin', 'Agency partner owner with white-label workspace'],
    ['reseller_staff', 'Reseller Staff', 'Team member within a reseller agency'],
    ['end_client', 'End Client', 'Client business accessing its own isolated mini-website & QR tools'],
  ];
  const insertRole = db.prepare(`INSERT OR IGNORE INTO roles (code, name, description) VALUES (?, ?, ?)`);
  for (const r of roles) insertRole.run(r[0], r[1], r[2]);

  // Seed 25 product modules
  const upsertModule = db.prepare(`
    INSERT OR IGNORE INTO product_modules (key, number, name, category, short_desc, is_enabled, default_config)
    VALUES (?, ?, ?, ?, ?, 1, ?)
  `);
  for (const m of PRODUCT_MODULES) {
    upsertModule.run(m.key, m.number, m.name, m.category, m.shortDesc, JSON.stringify(m.defaultConfig));
  }

  // Seed 5 packages & 14 features each
  const pkgCount = (db.prepare(`SELECT COUNT(*) as c FROM packages`).get() as { c: number }).c;
  if (pkgCount === 0) {
    const insertPkg = db.prepare(`
      INSERT INTO packages (id, code, name, tagline, price_inr, setup_fee_inr, renewal_price_inr, duration_days, hosting_terms, domain_terms, sort_order, is_featured, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);
    const insertFeat = db.prepare(`
      INSERT INTO package_features (id, package_id, feature_key, feature_label, limit_value, is_enabled, display_value)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const p of DEFAULT_PACKAGES) {
      const pkgId = generateId();
      insertPkg.run(
        pkgId,
        p.code,
        p.name,
        p.tagline,
        p.price_inr,
        p.setup_fee_inr,
        p.renewal_price_inr,
        p.duration_days,
        p.hosting_terms,
        p.domain_terms,
        p.sort_order,
        p.is_featured ? 1 : 0,
      );
      for (const f of p.features) {
        insertFeat.run(generateId(), pkgId, f.feature_key, f.feature_label, f.limit_value, f.is_enabled ? 1 : 0, f.display_value);
      }
    }
  }

  // Seed 5 website templates
  const tplCount = (db.prepare(`SELECT COUNT(*) as c FROM website_templates`).get() as { c: number }).c;
  if (tplCount === 0) {
    const insertTpl = db.prepare(`
      INSERT INTO website_templates (id, code, name, category, description, default_theme, default_sections, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1)
    `);
    for (const t of DEFAULT_TEMPLATES) {
      insertTpl.run(generateId(), t.code, t.name, t.category, t.description, JSON.stringify(t.default_theme), JSON.stringify(t.default_sections));
    }
  }

  // Seed Add-ons
  const addonCount = (db.prepare(`SELECT COUNT(*) as c FROM add_ons`).get() as { c: number }).c;
  if (addonCount === 0) {
    const insertAddon = db.prepare(`
      INSERT INTO add_ons (id, code, name, description, price_inr, unit_label, quota_key, quota_increment, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);
    for (const a of DEFAULT_ADDONS) {
      insertAddon.run(generateId(), a.code, a.name, a.description, a.price_inr, a.unit_label, a.quota_key, a.quota_increment);
    }
  }

  // Seed Coupons
  const couponCount = (db.prepare(`SELECT COUNT(*) as c FROM coupons`).get() as { c: number }).c;
  if (couponCount === 0) {
    db.prepare(`
      INSERT INTO coupons (id, code, discount_type, discount_value, max_uses, used_count, is_active)
      VALUES (?, 'PARTNER10', 'percent', 10, 100, 0, 1)
    `).run(generateId());
  }

  // Seed Platform Settings (GST disabled by default for strict compliance!)
  const defaultSettings: Record<string, unknown> = {
    operator_name: 'AR Website Creators',
    operator_email: 'desk@arwebsitecreators.com',
    operator_phone: '+91 98200 00100',
    operator_address: 'Mumbai, Maharashtra, India',
    operator_state: 'Maharashtra',
    gst_enabled: false,
    operator_gstin: '',
    gst_rate_percent: 18,
    udyam_number: '',
    invoice_prefix: 'ARWC-REC',
    tax_invoice_prefix: 'ARWC-TAX',
    razorpay_enabled: true,
    razorpay_mode: 'test',
    manual_upi_enabled: true,
    manual_upi_id: 'arwebsitecreators@upi',
    manual_bank_details: 'Account Name: AR Website Creators | Bank: HDFC Bank | IFSC: HDFC0000123 (Verify reference in Admin)',
    platform_announcement: 'Partner applications are reviewed within 24 business hours. GST invoicing activates only upon verified operator tax registration.',
  };
  const insertSetting = db.prepare(`INSERT OR IGNORE INTO platform_settings (key, value) VALUES (?, ?)`);
  for (const [k, v] of Object.entries(defaultSettings)) {
    insertSetting.run(k, JSON.stringify(v));
  }

  // Seed CMS FAQs
  const cmsExists = db.prepare(`SELECT slug FROM cms_pages WHERE slug = 'faqs'`).get();
  if (!cmsExists) {
    const faqs = [
      {
        q: 'How does the white-label reseller ecosystem work?',
        a: 'You register as an agency partner, customize your agency logo, colours, domain or subdomain, and onboard local business clients. Your clients interact with your brand when viewing their mini websites, QR tools, and client portal.',
      },
      {
        q: 'Can QR destinations be updated after printing?',
        a: 'Yes. Every QR code uses a dynamic /q/:shortCode router. You can edit the destination URL or module configuration inside the dashboard without reprinting physical standees or stickers.',
      },
      {
        q: 'Are hosting, domains, or renewals promised for lifetime?',
        a: 'No. We publish clear 12-month cycle terms, storage limits, annual renewal pricing, and domain ownership rules so agencies can quote clients sustainably without hidden surprises.',
      },
      {
        q: 'Is GSTIN or Udyam mandatory to apply as a reseller?',
        a: 'No. Proprietors and individuals without GST or Udyam registration may apply. Where GSTIN is supplied, we validate format structure only—final verification is handled during admin review.',
      },
      {
        q: 'How are payments and invoices handled?',
        a: 'Primary online payments run through Razorpay with server-side signature & webhook verification, alongside optional admin-verified UPI/Bank transfers. While the platform operator is not GST-registered, compliant Payment Receipts are issued instead of GST Tax Invoices.',
      },
    ];
    db.prepare(`INSERT INTO cms_pages (slug, title, content) VALUES ('faqs', 'Frequently Asked Questions', ?)`).run(JSON.stringify(faqs));
  }

  // Seed Super Admin, Demo Reseller, Demo Clients, Demo Mini Website & QR Tools
  const adminExists = db.prepare(`SELECT id FROM users WHERE email = 'admin@arwebsitecreators.com'`).get();
  if (!adminExists) {
    const adminId = generateId();
    db.prepare(`INSERT INTO users (id, email, password_hash, is_active) VALUES (?, 'admin@arwebsitecreators.com', ?, 1)`).run(
      adminId,
      hashPassword('Admin@AR2026!'),
    );
    db.prepare(`INSERT INTO profiles (id, user_id, role_code, full_name, mobile, city, state) VALUES (?, ?, 'super_admin', 'AR Platform Director', '+91 98200 00100', 'Mumbai', 'Maharashtra')`).run(
      generateId(),
      adminId,
    );

    // Demo Active Reseller: Apex Digital Studio
    const resellerUserId = generateId();
    const resellerId = generateId();
    db.prepare(`INSERT INTO users (id, email, password_hash, is_active) VALUES (?, 'partner@apexdigital.in', ?, 1)`).run(
      resellerUserId,
      hashPassword('Partner@2026!'),
    );
    db.prepare(`INSERT INTO profiles (id, user_id, role_code, full_name, mobile, address, city, state, pin_code) VALUES (?, ?, 'reseller_admin', 'Vikramaditya Joshi', '+91 98220 44120', 'FC Road, Shivajinagar', 'Pune', 'Maharashtra', '411004')`).run(
      generateId(),
      resellerUserId,
    );
    db.prepare(`
      INSERT INTO reseller_accounts (
        id, owner_user_id, agency_name, slug, subdomain, status, white_label_enabled,
        brand_primary_color, brand_accent_color, brand_font_family,
        login_banner_title, login_banner_subtitle, email_sender_name, footer_text,
        support_email, support_phone, support_whatsapp, agency_site_config
      ) VALUES (?, ?, 'Apex Digital Studio', 'apex-digital', 'apex', 'active', 1, '#0F4C3A', '#B45309', 'Plus Jakarta Sans',
        'Apex Digital Client & Partner Desk', 'Manage your digital presence, menus, and dynamic QR assets.',
        'Apex Digital Studio', 'Powered by Apex Digital Studio • Pune, India',
        'hello@apexdigital.example', '+91 98220 44120', '919822044120', ?)
    `).run(
      resellerId,
      resellerUserId,
      JSON.stringify({
        headline: 'Digital storefronts & smart QR infrastructure for Pune businesses.',
        subheadline: 'Launch your mini website, contactless menu, and lead-capture QR suite in 48 hours.',
        ctaText: 'Request Agency Setup',
        services: [
          { title: 'Business Mini Website', price: '₹4,999 / yr', desc: 'Mobile-optimized custom domain site with WhatsApp & lead CRM.' },
          { title: 'QR Hospitality Suite', price: '₹2,499 / yr', desc: 'Dynamic restaurant menu, Google review booster & digital coupon.' },
          { title: 'Smart Reception & Queue', price: '₹3,499 / yr', desc: 'Live token queue and visitor approval desk.' },
        ],
      }),
    );

    db.prepare(`
      INSERT INTO reseller_business_details (id, reseller_id, business_type, website_url, business_email, business_phone, gst_registered, udyam_registered, admin_verified, verified_by, verified_at)
      VALUES (?, ?, 'Proprietorship', 'https://apexdigital.example', 'hello@apexdigital.example', '+91 98220 44120', 0, 0, 1, ?, datetime('now'))
    `).run(generateId(), resellerId, adminId);

    const growthPkg = db.prepare(`SELECT id FROM packages WHERE code = 'growth_partner'`).get() as { id: string } | undefined;
    if (growthPkg) {
      db.prepare(`
        INSERT INTO subscriptions (id, reseller_id, package_id, status, starts_at, expires_at)
        VALUES (?, ?, ?, 'active', datetime('now'), datetime('now', '+365 days'))
      `).run(generateId(), resellerId, growthPkg.id);
    }

    // Demo Clients (with End Client portal accounts)
    const client1UserId = generateId();
    const client1Id = generateId();
    db.prepare(`INSERT INTO users (id, email, password_hash, is_active) VALUES (?, 'client@copperkettle.in', ?, 1)`).run(
      client1UserId,
      hashPassword('Client@2026!'),
    );
    db.prepare(`INSERT INTO profiles (id, user_id, role_code, full_name, mobile, city, state) VALUES (?, ?, 'end_client', 'Riya Sen', '+91 98450 22119', 'Bengaluru', 'Karnataka')`).run(
      generateId(),
      client1UserId,
    );
    db.prepare(`
      INSERT INTO clients (id, reseller_id, user_id, business_name, contact_name, email, phone, category, city, selling_price_inr, billing_status)
      VALUES (?, ?, ?, 'The Copper Kettle Bistro', 'Riya Sen', 'client@copperkettle.in', '+91 98450 22119', 'Restaurant & Cafe', 'Bengaluru', 4999, 'active')
    `).run(client1Id, resellerId, client1UserId);

    const client2UserId = generateId();
    const client2Id = generateId();
    db.prepare(`INSERT INTO users (id, email, password_hash, is_active) VALUES (?, 'client@crestrealty.in', ?, 1)`).run(
      client2UserId,
      hashPassword('Client@2026!'),
    );
    db.prepare(`INSERT INTO profiles (id, user_id, role_code, full_name, mobile, city, state) VALUES (?, ?, 'end_client', 'Kabir Malhotra', '+91 98201 77665', 'Pune', 'Maharashtra')`).run(
      generateId(),
      client2UserId,
    );
    db.prepare(`
      INSERT INTO clients (id, reseller_id, user_id, business_name, contact_name, email, phone, category, city, selling_price_inr, billing_status)
      VALUES (?, ?, ?, 'Crest Realty Advisory', 'Kabir Malhotra', 'client@crestrealty.in', '+91 98201 77665', 'Real Estate', 'Pune', 7999, 'active')
    `).run(client2Id, resellerId, client2UserId);

    // Demo Published Mini Website for Client 1
    const tplCafe = db.prepare(`SELECT id, default_theme, default_sections FROM website_templates WHERE code = 'restaurant_cafe'`).get() as {
      id: string;
      default_theme: string;
      default_sections: string;
    };
    const site1Id = generateId();
    db.prepare(`
      INSERT INTO mini_websites (id, reseller_id, client_id, template_id, slug, business_name, status, theme_config, seo_title, seo_description, custom_footer, published_at, visit_count)
      VALUES (?, ?, ?, ?, 'copper-kettle', 'The Copper Kettle Bistro', 'published', ?, 'The Copper Kettle Bistro — Artisanal Kitchen', 'Sourdough plates, specialty coffee, and private dining in Indiranagar.', '© The Copper Kettle Bistro • Managed by Apex Digital Studio', datetime('now'), 42)
    `).run(site1Id, resellerId, client1Id, tplCafe.id, tplCafe.default_theme);

    const sections = JSON.parse(tplCafe.default_sections) as Array<{ section_type: string; title: string; is_visible: boolean; content: unknown }>;
    const insertSec = db.prepare(`
      INSERT INTO website_sections (id, website_id, section_type, title, sort_order, is_visible, content)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    sections.forEach((sec, idx) => {
      insertSec.run(generateId(), site1Id, sec.section_type, sec.title, idx, sec.is_visible ? 1 : 0, JSON.stringify(sec.content));
    });
    db.prepare(`
      INSERT INTO website_revisions (id, website_id, version_number, snapshot, created_by, note)
      VALUES (?, ?, 1, ?, ?, 'Initial published version')
    `).run(generateId(), site1Id, JSON.stringify({ theme_config: JSON.parse(tplCafe.default_theme), sections }), resellerUserId);

    // Seed sample QR Tools across diverse modules
    const insertQr = db.prepare(`
      INSERT INTO qr_codes (id, reseller_id, client_id, website_id, short_code, title, module_type, target_url, config, is_dynamic, is_active, scan_count)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?)
    `);
    const sampleModules = [
      {
        shortCode: 'kettle01',
        title: 'Copper Kettle Table Menu',
        moduleType: 'restaurant_digital_menu',
        clientId: client1Id,
        websiteId: site1Id,
        scans: 18,
      },
      {
        shortCode: 'kettle02',
        title: 'Copper Kettle Website QR',
        moduleType: 'mini_business_website',
        clientId: client1Id,
        websiteId: site1Id,
        scans: 11,
      },
      {
        shortCode: 'apexcard',
        title: 'Vikramaditya Visiting Card',
        moduleType: 'digital_visiting_card_contact',
        clientId: null,
        websiteId: null,
        scans: 24,
      },
      {
        shortCode: 'crestq01',
        title: 'Crest Site Visit Queue',
        moduleType: 'queue_token_management',
        clientId: client2Id,
        websiteId: null,
        scans: 7,
      },
      {
        shortCode: 'poll2026',
        title: 'Agency Workshop Poll',
        moduleType: 'poll_and_voting',
        clientId: null,
        websiteId: null,
        scans: 9,
      },
    ];

    for (const s of sampleModules) {
      const spec = PRODUCT_MODULES.find((m) => m.key === s.moduleType)!;
      const cfg =
        s.moduleType === 'mini_business_website'
          ? { ...spec.defaultConfig, websiteSlug: 'copper-kettle', resellerSlug: 'apex-digital' }
          : spec.defaultConfig;
      insertQr.run(
        generateId(),
        resellerId,
        s.clientId,
        s.websiteId,
        s.shortCode,
        s.title,
        s.moduleType,
        s.moduleType === 'mini_business_website' ? `/r/apex-digital/copper-kettle` : `/m/${s.shortCode}`,
        JSON.stringify(cfg),
        s.scans,
      );
    }

    // Seed an active order + verified receipt for Apex Digital Studio so Invoices & Payments show real data
    const orderId = generateId();
    db.prepare(`
      INSERT INTO orders (id, order_number, order_scope, reseller_id, package_id, subtotal_inr, discount_inr, cgst_inr, sgst_inr, igst_inr, total_inr, gst_applied, status, notes)
      VALUES (?, 'ORD-2026-1001', 'reseller_package', ?, ?, 30999, 0, 0, 0, 0, 30999, 0, 'paid', 'Initial Growth Partner activation')
    `).run(orderId, resellerId, growthPkg?.id || null);

    db.prepare(`
      INSERT INTO payments (id, order_id, reseller_id, gateway, manual_reference, amount_inr, currency, status, verified_by, verified_at)
      VALUES (?, ?, ?, 'manual_upi', 'UPI-REF-49201839', 30999, 'INR', 'verified', ?, datetime('now'))
    `).run(generateId(), orderId, resellerId, adminId);

    const invId = generateId();
    db.prepare(`
      INSERT INTO invoices (id, invoice_number, document_type, order_id, reseller_id, issuer_name, issuer_state, buyer_name, buyer_address, buyer_state, subtotal_inr, cgst_inr, sgst_inr, igst_inr, total_inr)
      VALUES (?, 'ARWC-REC-1001', 'payment_receipt', ?, ?, 'AR Website Creators', 'Maharashtra', 'Apex Digital Studio', 'FC Road, Shivajinagar, Pune 411004', 'Maharashtra', 30999, 0, 0, 0, 30999)
    `).run(invId, orderId, resellerId);

    db.prepare(`
      INSERT INTO invoice_items (id, invoice_id, description, quantity, unit_price_inr, line_total_inr)
      VALUES (?, ?, 'GROWTH PARTNER — 12 Months Platform License (Payment Receipt - Operator Non-GST)', 1, 30999, 30999)
    `).run(generateId(), invId);

    // Seed one sample lead
    db.prepare(`
      INSERT INTO leads (id, reseller_id, client_id, website_id, source, name, email, phone, message, status)
      VALUES (?, ?, ?, ?, 'mini_website', 'Ananya Kulkarni', 'ananya@example.com', '+91 98231 99001', 'Interested in private courtyard booking for 18 guests on Saturday.', 'new')
    `).run(generateId(), resellerId, client1Id, site1Id);
  }
}

export function getSetting<T = unknown>(key: string, fallback: T): T {
  const row = db.prepare(`SELECT value FROM platform_settings WHERE key = ?`).get(key) as { value: string } | undefined;
  if (!row) return fallback;
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return fallback;
  }
}

export function setSetting(key: string, value: unknown) {
  db.prepare(`
    INSERT INTO platform_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
  `).run(key, JSON.stringify(value));
}

export function writeAuditLog(params: {
  actorUserId?: string | null;
  actorRole?: string | null;
  resellerId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}) {
  db.prepare(`
    INSERT INTO audit_logs (id, actor_user_id, actor_role, reseller_id, action, entity_type, entity_id, metadata, ip_address)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    generateId(),
    params.actorUserId || null,
    params.actorRole || null,
    params.resellerId || null,
    params.action,
    params.entityType,
    params.entityId || null,
    JSON.stringify(params.metadata || {}),
    params.ipAddress || null,
  );
}
