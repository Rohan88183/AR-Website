import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import { db, writeAuditLog } from '../db/database.js';
import { env } from '../config/env.js';
import { authenticate, rateLimit, type AuthenticatedRequest } from '../middleware/auth.js';
import {
  generateId,
  hashPassword,
  signToken,
  slugify,
  validateGstinFormat,
  validatePanFormat,
  validateUdyamFormat,
  verifyPassword,
} from '../services/security.js';

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, env.uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, '');
    cb(null, `${Date.now()}-${generateId().slice(0, 8)}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];
    if (!allowed.includes(file.mimetype)) {
      cb(new Error('Only PNG, JPEG, WEBP, or PDF files are permitted.'));
      return;
    }
    cb(null, true);
  },
});

export const authRouter = Router();

authRouter.post('/login', rateLimit(30, 60_000), (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const user = db.prepare(`SELECT * FROM users WHERE lower(email) = ?`).get(normalizedEmail) as
    | { id: string; email: string; password_hash: string; is_active: number }
    | undefined;

  if (!user || !verifyPassword(String(password), user.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  if (!user.is_active) {
    res.status(403).json({ error: 'Account is disabled. Contact support.' });
    return;
  }

  const profile = db.prepare(`SELECT * FROM profiles WHERE user_id = ?`).get(user.id) as {
    role_code: 'super_admin' | 'reseller_admin' | 'reseller_staff' | 'end_client';
    full_name: string;
    mobile: string | null;
    city: string | null;
    state: string | null;
  };

  let resellerId: string | null = null;
  let resellerStatus: string | null = null;
  let clientId: string | null = null;

  if (profile.role_code === 'reseller_admin') {
    const reseller = db.prepare(`SELECT id, status FROM reseller_accounts WHERE owner_user_id = ?`).get(user.id) as
      | { id: string; status: string }
      | undefined;
    resellerId = reseller?.id || null;
    resellerStatus = reseller?.status || null;
  } else if (profile.role_code === 'reseller_staff') {
    const member = db.prepare(`SELECT reseller_id FROM reseller_team_members WHERE user_id = ? AND is_active = 1`).get(user.id) as
      | { reseller_id: string }
      | undefined;
    resellerId = member?.reseller_id || null;
  } else if (profile.role_code === 'end_client') {
    const client = db.prepare(`SELECT id, reseller_id FROM clients WHERE user_id = ?`).get(user.id) as
      | { id: string; reseller_id: string }
      | undefined;
    clientId = client?.id || null;
    resellerId = client?.reseller_id || null;
  }

  db.prepare(`UPDATE users SET last_login_at = datetime('now') WHERE id = ?`).run(user.id);
  writeAuditLog({
    actorUserId: user.id,
    actorRole: profile.role_code,
    resellerId,
    action: 'auth.login',
    entityType: 'user',
    entityId: user.id,
    ipAddress: req.ip || null,
  });

  const token = signToken({
    userId: user.id,
    email: user.email,
    role: profile.role_code,
    resellerId,
    clientId,
  });

  res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      role: profile.role_code,
      fullName: profile.full_name,
      resellerId,
      resellerStatus,
      clientId,
    },
  });
});

authRouter.post(
  '/register-reseller',
  rateLimit(15, 60_000),
  upload.fields([
    { name: 'panDocument', maxCount: 1 },
    { name: 'gstCertificate', maxCount: 1 },
    { name: 'otherDocument', maxCount: 1 },
  ]),
  (req, res) => {
    const b = req.body || {};
    const required = ['fullName', 'email', 'mobile', 'password', 'address', 'city', 'state', 'pinCode', 'agencyName', 'businessType', 'businessEmail', 'businessPhone'];
    for (const field of required) {
      if (!b[field] || !String(b[field]).trim()) {
        res.status(400).json({ error: `Missing required field: ${field}` });
        return;
      }
    }

    const email = String(b.email).trim().toLowerCase();
    const existing = db.prepare(`SELECT id FROM users WHERE lower(email) = ?`).get(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    if (String(b.password).length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }

    const gstRegistered = b.gstRegistered === 'true' || b.gstRegistered === true;
    const gstin = b.gstin ? String(b.gstin).trim().toUpperCase() : null;
    let gstinFormatValid = false;
    if (gstin) {
      gstinFormatValid = validateGstinFormat(gstin);
      if (!gstinFormatValid) {
        res.status(400).json({
          error: 'GSTIN format appears invalid (expected 15-character structure like 27AABCU9603R1ZM). Note: format validation does not confirm government registration.',
        });
        return;
      }
    }

    const panNumber = b.panNumber ? String(b.panNumber).trim().toUpperCase() : null;
    if (panNumber && !validatePanFormat(panNumber)) {
      res.status(400).json({ error: 'PAN format appears invalid (expected 10-character format like ABCDE1234F).' });
      return;
    }

    const udyamRegistered = b.udyamRegistered === 'true' || b.udyamRegistered === true;
    const udyamNumber = b.udyamNumber ? String(b.udyamNumber).trim().toUpperCase() : null;
    if (udyamNumber && !validateUdyamFormat(udyamNumber)) {
      res.status(400).json({ error: 'Udyam number format appears invalid (expected UDYAM-XX-00-0000000).' });
      return;
    }

    const userId = generateId();
    const resellerId = generateId();
    const baseSlug = slugify(String(b.agencyName));
    const slugCollision = db.prepare(`SELECT id FROM reseller_accounts WHERE slug = ?`).get(baseSlug);
    const slug = slugCollision ? `${baseSlug}-${generateId().slice(0, 4)}` : baseSlug;

    db.prepare(`INSERT INTO users (id, email, password_hash, is_active) VALUES (?, ?, ?, 1)`).run(
      userId,
      email,
      hashPassword(String(b.password)),
    );
    db.prepare(`
      INSERT INTO profiles (id, user_id, role_code, full_name, mobile, address, city, state, pin_code)
      VALUES (?, ?, 'reseller_admin', ?, ?, ?, ?, ?, ?)
    `).run(
      generateId(),
      userId,
      String(b.fullName).trim(),
      String(b.mobile).trim(),
      String(b.address).trim(),
      String(b.city).trim(),
      String(b.state).trim(),
      String(b.pinCode).trim(),
    );

    db.prepare(`
      INSERT INTO reseller_accounts (
        id, owner_user_id, agency_name, slug, subdomain, status, white_label_enabled,
        login_banner_title, email_sender_name, support_email, support_phone, agency_site_config
      ) VALUES (?, ?, ?, ?, ?, 'pending_verification', 1, ?, ?, ?, ?, ?)
    `).run(
      resellerId,
      userId,
      String(b.agencyName).trim(),
      slug,
      slug,
      `${String(b.agencyName).trim()} Portal`,
      String(b.agencyName).trim(),
      String(b.businessEmail).trim(),
      String(b.businessPhone).trim(),
      JSON.stringify({
        headline: `Digital websites & QR solutions by ${String(b.agencyName).trim()}.`,
        subheadline: 'Contact our agency desk for custom mini-websites, QR menus, and lead systems.',
        ctaText: 'Get Started',
        services: [],
      }),
    );

    db.prepare(`
      INSERT INTO reseller_business_details (
        id, reseller_id, business_type, website_url, business_email, business_phone,
        gst_registered, gstin, gstin_format_valid, pan_number, udyam_registered, udyam_number, other_registration_details
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      generateId(),
      resellerId,
      String(b.businessType).trim(),
      b.websiteUrl ? String(b.websiteUrl).trim() : null,
      String(b.businessEmail).trim(),
      String(b.businessPhone).trim(),
      gstRegistered ? 1 : 0,
      gstin,
      gstinFormatValid ? 1 : 0,
      panNumber,
      udyamRegistered ? 1 : 0,
      udyamNumber,
      b.otherRegistrationDetails ? String(b.otherRegistrationDetails).trim() : null,
    );

    const files = (req.files || {}) as Record<string, Express.Multer.File[]>;
    const docMap: Array<[string, 'pan' | 'gst_certificate' | 'other_verification']> = [
      ['panDocument', 'pan'],
      ['gstCertificate', 'gst_certificate'],
      ['otherDocument', 'other_verification'],
    ];
    for (const [field, docType] of docMap) {
      const f = files[field]?.[0];
      if (f) {
        db.prepare(`
          INSERT INTO reseller_documents (id, reseller_id, doc_type, file_name, storage_path, mime_type, file_size_bytes)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(generateId(), resellerId, docType, f.originalname, `/uploads/${f.filename}`, f.mimetype, f.size);
      }
    }

    // If a packageCode was chosen during registration, record pending subscription intent (NOT active until paid!)
    if (b.packageCode) {
      const pkg = db.prepare(`SELECT id FROM packages WHERE code = ?`).get(String(b.packageCode)) as { id: string } | undefined;
      if (pkg) {
        db.prepare(`INSERT INTO subscriptions (id, reseller_id, package_id, status) VALUES (?, ?, ?, 'pending_payment')`).run(
          generateId(),
          resellerId,
          pkg.id,
        );
      }
    }

    writeAuditLog({
      actorUserId: userId,
      actorRole: 'reseller_admin',
      resellerId,
      action: 'reseller.registered',
      entityType: 'reseller_account',
      entityId: resellerId,
      metadata: { agencyName: b.agencyName, gstRegistered, gstinFormatValid },
      ipAddress: req.ip || null,
    });

    const token = signToken({
      userId,
      email,
      role: 'reseller_admin',
      resellerId,
      clientId: null,
    });

    res.status(201).json({
      token,
      user: {
        id: userId,
        email,
        role: 'reseller_admin',
        fullName: String(b.fullName).trim(),
        resellerId,
        resellerStatus: 'pending_verification',
      },
      gstinNote: gstin
        ? 'GSTIN structure passed client/server format check. Format validation does not confirm government registration; subject to admin review.'
        : null,
    });
  },
);

authRouter.get('/me', authenticate, (req: AuthenticatedRequest, res) => {
  const auth = req.auth!;
  const user = db.prepare(`SELECT id, email, is_active, created_at FROM users WHERE id = ?`).get(auth.userId) as Record<string, unknown>;
  const profile = db.prepare(`SELECT * FROM profiles WHERE user_id = ?`).get(auth.userId) as Record<string, unknown>;

  let reseller: Record<string, unknown> | null = null;
  if (auth.resellerId) {
    reseller = db.prepare(`SELECT * FROM reseller_accounts WHERE id = ?`).get(auth.resellerId) as Record<string, unknown> | null;
  }

  let client: Record<string, unknown> | null = null;
  if (auth.clientId) {
    client = db.prepare(`SELECT * FROM clients WHERE id = ?`).get(auth.clientId) as Record<string, unknown> | null;
  }

  res.json({
    user: {
      ...user,
      role: auth.role,
      profile,
      resellerId: auth.resellerId,
      clientId: auth.clientId,
    },
    reseller,
    client,
  });
});

authRouter.post('/change-password', authenticate, (req: AuthenticatedRequest, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword || String(newPassword).length < 8) {
    res.status(400).json({ error: 'Current password and a new password (min 8 chars) are required.' });
    return;
  }
  const user = db.prepare(`SELECT password_hash FROM users WHERE id = ?`).get(req.auth!.userId) as { password_hash: string };
  if (!verifyPassword(String(currentPassword), user.password_hash)) {
    res.status(400).json({ error: 'Current password is incorrect.' });
    return;
  }
  db.prepare(`UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?`).run(
    hashPassword(String(newPassword)),
    req.auth!.userId,
  );
  res.json({ ok: true });
});
