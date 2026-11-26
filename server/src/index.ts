import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'node:path';
import fs from 'node:fs';
import { env } from './config/env.js';
import { db, initDatabase } from './db/database.js';
import { authRouter } from './routes/auth.js';
import { publicRouter } from './routes/public.js';
import { resellerRouter } from './routes/reseller.js';
import { adminRouter } from './routes/admin.js';
import { clientRouter } from './routes/client.js';
import { paymentsRouter } from './routes/payments.js';
import { handleDynamicQrRedirect, qrRuntimeRouter } from './routes/qrRuntime.js';
import { authenticate, type AuthenticatedRequest } from './middleware/auth.js';

initDatabase();

const app = express();

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: false,
  }),
);
app.use(cors({ origin: true, credentials: true }));

// Preserve raw body for Razorpay webhook HMAC verification
app.use('/api/payments/razorpay/webhook', express.raw({ type: 'application/json' }));
app.use(express.json({ limit: '4mb' }));

// Public media assets (logos, covers, galleries) — strictly block unauthenticated access to KYC tax documents!
app.use('/uploads', (req, res, next) => {
  const filename = path.basename(req.path);
  if (!filename.startsWith('media-')) {
    res.status(403).json({ error: 'Protected verification document. Authenticated admin or owner access required.' });
    return;
  }
  next();
}, express.static(env.uploadDir));

// Protected endpoint for Super Admin or owning Reseller to view KYC tax documents
app.get('/api/documents/:docId', authenticate, (req: AuthenticatedRequest, res) => {
  const doc = db.prepare(`SELECT * FROM reseller_documents WHERE id = ?`).get(String(req.params.docId)) as
    | { reseller_id: string; storage_path: string; file_name: string }
    | undefined;
  if (!doc) {
    res.status(404).json({ error: 'Document not found.' });
    return;
  }
  const isOwner = req.auth!.resellerId === doc.reseller_id;
  if (req.auth!.role !== 'super_admin' && !isOwner) {
    res.status(403).json({ error: 'Access denied.' });
    return;
  }
  const filePath = path.join(env.uploadDir, path.basename(doc.storage_path));
  if (!fs.existsSync(filePath)) {
    res.status(404).json({ error: 'File missing on disk.' });
    return;
  }
  res.download(filePath, doc.file_name);
});

// API Routes
app.get('/api/health', (_req, res) => res.json({ status: 'ok', service: 'ar-website-creators', timestamp: new Date().toISOString() }));
app.use('/api/auth', authRouter);
app.use('/api/public', publicRouter);
app.use('/api/reseller', resellerRouter);
app.use('/api/admin', adminRouter);
app.use('/api/client', clientRouter);
app.use('/api/payments', paymentsRouter);
app.use('/api/modules', qrRuntimeRouter);

// Dynamic QR Short-Code Router
app.get('/q/:shortCode', handleDynamicQrRedirect);

// In production (or when client/dist exists), serve SPA fallback
const clientDist = path.resolve(import.meta.dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/q/')) {
      next();
      return;
    }
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// Global error handler
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[Server Error]', err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

app.listen(env.port, () => {
  console.log(`AR Website Creators API listening on http://localhost:${env.port}`);
});
