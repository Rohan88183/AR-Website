import { Router } from 'express';
import { db } from '../db/database.js';
import { authenticate, requireRole, type AuthenticatedRequest } from '../middleware/auth.js';

export const clientRouter = Router();

// Strictly isolated to the logged-in End Client's own client_id!
clientRouter.use(authenticate, requireRole('end_client'));

clientRouter.get('/overview', (req: AuthenticatedRequest, res) => {
  const clientId = req.auth!.clientId;
  if (!clientId) {
    res.status(403).json({ error: 'Client record not linked to this account.' });
    return;
  }
  if (!clientId) {
    res.status(403).json({ error: 'Client record not linked to this account.' });
    return;
  }

  const client = db.prepare(`SELECT * FROM clients WHERE id = ?`).get(clientId) as Record<string, unknown>;
  const reseller = db.prepare(`
    SELECT agency_name, slug, brand_primary_color, brand_accent_color, logo_url, footer_text, support_email, support_phone, support_whatsapp, white_label_enabled
    FROM reseller_accounts WHERE id = ?
  `).get(client.reseller_id as string);

  const websites = db.prepare(`SELECT id, slug, business_name, status, visit_count, published_at FROM mini_websites WHERE client_id = ?`).all(clientId);
  const qrCodes = db.prepare(`SELECT id, title, module_type, short_code, scan_count, is_active, config FROM qr_codes WHERE client_id = ?`).all(clientId) as Array<Record<string, unknown>>;
  const leads = db.prepare(`SELECT id, source, name, email, phone, message, status, created_at FROM leads WHERE client_id = ? ORDER BY created_at DESC`).all(clientId);
  const entries = db.prepare(`SELECT * FROM module_entries WHERE client_id = ? ORDER BY created_at DESC LIMIT 100`).all(clientId) as Array<Record<string, unknown>>;

  res.json({
    client,
    reseller,
    websites,
    qrCodes: qrCodes.map((q) => ({ ...q, config: JSON.parse(String(q.config || '{}')) })),
    leads,
    entries: entries.map((e) => ({ ...e, payload: JSON.parse(String(e.payload || '{}')) })),
  });
});

// End client can manage their own module entries (e.g., approve/reject visitor passes, advance queue tokens, resolve complaints)
clientRouter.patch('/module-entries/:entryId', (req: AuthenticatedRequest, res) => {
  const clientId = req.auth!.clientId;
  if (!clientId) {
    res.status(403).json({ error: 'Client record not linked to this account.' });
    return;
  }
  const { status } = req.body || {};
  const entry = db.prepare(`SELECT * FROM module_entries WHERE id = ? AND client_id = ?`).get(String(req.params.entryId), clientId) as
    | { id: string; qr_code_id: string; entry_type: string; payload: string }
    | undefined;
  if (!entry) {
    res.status(404).json({ error: 'Entry not found in your client portal.' });
    return;
  }
  db.prepare(`UPDATE module_entries SET status = ?, updated_at = datetime('now') WHERE id = ? AND client_id = ?`).run(
    String(status),
    entry.id,
    clientId,
  );
  if (entry.entry_type === 'queue_token' && status === 'serving') {
    const payload = JSON.parse(entry.payload) as { tokenNumber?: number };
    const qr = db.prepare(`SELECT config FROM qr_codes WHERE id = ?`).get(entry.qr_code_id) as { config: string };
    const cfg = JSON.parse(qr.config || '{}');
    cfg.activeServingNumber = payload.tokenNumber || cfg.activeServingNumber;
    db.prepare(`UPDATE qr_codes SET config = ? WHERE id = ?`).run(JSON.stringify(cfg), entry.qr_code_id);
  }
  res.json({ ok: true });
});

clientRouter.patch('/leads/:leadId', (req: AuthenticatedRequest, res) => {
  const result = db.prepare(`UPDATE leads SET status = ? WHERE id = ? AND client_id = ?`).run(
    String(req.body?.status || 'contacted'),
    String(req.params.leadId),
    req.auth!.clientId!,
  );
  if (result.changes === 0) {
    res.status(404).json({ error: 'Lead not found in your client portal.' });
    return;
  }
  res.json({ ok: true });
});
