import path from 'node:path';
import crypto from 'node:crypto';
import fs from 'node:fs';

const ROOT_DIR = path.resolve(import.meta.dirname, '..', '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const UPLOAD_DIR = path.resolve(ROOT_DIR, '..', 'uploads');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// Persist a local fallback secret if JWT_SECRET env var isn't set, so restarts preserve sessions
const secretFile = path.join(DATA_DIR, '.jwt_secret');
let jwtSecret = process.env.JWT_SECRET || '';
if (!jwtSecret) {
  if (fs.existsSync(secretFile)) {
    jwtSecret = fs.readFileSync(secretFile, 'utf8').trim();
  } else {
    jwtSecret = crypto.randomBytes(48).toString('hex');
    fs.writeFileSync(secretFile, jwtSecret, 'utf8');
  }
}

export const env = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret,
  dbPath: process.env.DB_PATH || path.join(DATA_DIR, 'ar_website_creators.sqlite'),
  uploadDir: UPLOAD_DIR,
  platformDomain: process.env.PLATFORM_DOMAIN || 'arwebsitecreators.com',
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
};
