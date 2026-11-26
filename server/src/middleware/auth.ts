import type { Request, Response, NextFunction } from 'express';
import { db } from '../db/database.js';
import { verifyToken, type AuthTokenPayload } from '../services/security.js';

export interface AuthenticatedRequest extends Request {
  auth?: AuthTokenPayload;
  resolvedTenant?: {
    resellerId: string;
    slug: string;
    agencyName: string;
  } | null;
}

export function authenticate(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const token = header.slice(7).trim();
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired session token' });
    return;
  }

  const user = db.prepare(`SELECT is_active FROM users WHERE id = ?`).get(payload.userId) as { is_active: number } | undefined;
  if (!user || !user.is_active) {
    res.status(403).json({ error: 'User account is disabled' });
    return;
  }

  req.auth = payload;
  next();
}

export function requireRole(...roles: AuthTokenPayload['role'][]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.auth) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!roles.includes(req.auth.role)) {
      res.status(403).json({ error: 'Insufficient permissions for this resource' });
      return;
    }
    next();
  };
}

export function requireResellerScope(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.auth) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  if (req.auth.role === 'reseller_admin' || req.auth.role === 'reseller_staff') {
    if (!req.auth.resellerId) {
      res.status(403).json({ error: 'No reseller workspace linked to this account' });
      return;
    }
    const reseller = db.prepare(`SELECT id, status FROM reseller_accounts WHERE id = ?`).get(req.auth.resellerId) as
      | { id: string; status: string }
      | undefined;
    if (!reseller) {
      res.status(404).json({ error: 'Reseller workspace not found' });
      return;
    }
    if (reseller.status === 'suspended' || reseller.status === 'rejected') {
      res.status(403).json({ error: `Reseller account is ${reseller.status}. Contact platform support.` });
      return;
    }
    next();
    return;
  }
  res.status(403).json({ error: 'Reseller workspace access required' });
}

export function getResellerEntitlements(resellerId: string) {
  const sub = db.prepare(`
    SELECT s.*, p.name as package_name, p.code as package_code, p.price_inr, p.renewal_price_inr, p.duration_days, p.hosting_terms, p.domain_terms
    FROM subscriptions s
    JOIN packages p ON p.id = s.package_id
    WHERE s.reseller_id = ? AND s.status = 'active'
    ORDER BY s.created_at DESC
    LIMIT 1
  `).get(resellerId) as
    | {
        id: string;
        package_id: string;
        package_name: string;
        package_code: string;
        price_inr: number;
        renewal_price_inr: number;
        duration_days: number;
        hosting_terms: string;
        domain_terms: string;
        starts_at: string;
        expires_at: string;
        custom_client_limit: number | null;
        custom_website_limit: number | null;
        custom_qr_limit: number | null;
      }
    | undefined;

  const usage = {
    clients: (db.prepare(`SELECT COUNT(*) as c FROM clients WHERE reseller_id = ?`).get(resellerId) as { c: number }).c,
    websites: (db.prepare(`SELECT COUNT(*) as c FROM mini_websites WHERE reseller_id = ?`).get(resellerId) as { c: number }).c,
    qrCodes: (db.prepare(`SELECT COUNT(*) as c FROM qr_codes WHERE reseller_id = ?`).get(resellerId) as { c: number }).c,
    teamMembers: (db.prepare(`SELECT COUNT(*) as c FROM reseller_team_members WHERE reseller_id = ? AND is_active = 1`).get(resellerId) as { c: number }).c + 1,
    leads: (db.prepare(`SELECT COUNT(*) as c FROM leads WHERE reseller_id = ?`).get(resellerId) as { c: number }).c,
  };

  if (!sub) {
    return {
      subscription: null,
      limits: {
        client_accounts: 0,
        mini_websites: 0,
        qr_business_tools: 0,
        team_members: 1,
        custom_domain_support: false,
        white_label_branding: true,
        api_access: false,
      },
      usage,
    };
  }

  const featureRows = db.prepare(`SELECT * FROM package_features WHERE package_id = ?`).all(sub.package_id) as Array<{
    feature_key: string;
    limit_value: number | null;
    is_enabled: number;
    display_value: string;
  }>;
  const featureMap = new Map(featureRows.map((f) => [f.feature_key, f]));

  const baseClients = featureMap.get('client_accounts')?.limit_value ?? 0;
  const baseWebsites = featureMap.get('mini_websites')?.limit_value ?? 0;
  const baseQr = featureMap.get('qr_business_tools')?.limit_value ?? 0;
  const baseTeam = featureMap.get('team_members')?.limit_value ?? 1;

  return {
    subscription: sub,
    limits: {
      client_accounts: baseClients + (sub.custom_client_limit || 0),
      mini_websites: baseWebsites + (sub.custom_website_limit || 0),
      qr_business_tools: baseQr + (sub.custom_qr_limit || 0),
      team_members: baseTeam,
      storage_mb: featureMap.get('storage_mb')?.limit_value ?? 1024,
      custom_domain_support: Boolean(featureMap.get('custom_domain_support')?.is_enabled),
      white_label_branding: Boolean(featureMap.get('white_label_branding')?.is_enabled),
      advanced_reporting: Boolean(featureMap.get('advanced_reporting')?.is_enabled),
      api_access: Boolean(featureMap.get('api_access')?.is_enabled),
    },
    features: featureRows,
    usage,
  };
}

// Lightweight in-memory rate limiter for auth and public form endpoints
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip || 'local'}:${req.baseUrl}${req.path}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || bucket.resetAt < now) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    bucket.count += 1;
    if (bucket.count > maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
      return;
    }
    next();
  };
}
