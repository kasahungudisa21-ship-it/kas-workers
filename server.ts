import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import nodemailer from 'nodemailer';

interface FirebaseAppletConfig {
  apiKey?: string;
  projectId?: string;
}

interface VerifiedCaller {
  uid: string;
  email: string;
  emailVerified: boolean;
}

interface OtpChallenge {
  email: string;
  requestedByUid: string;
  salt: string;
  codeHashHex: string;
  expiresAt: number;
  attempts: number;
  createdAt: number;
}

interface AuthedRequest extends Request {
  caller?: VerifiedCaller;
}

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Load public Firebase web config for ID token verification via Identity Toolkit REST API.
const firebaseConfigPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
let firebaseConfig: FirebaseAppletConfig = {};
if (fs.existsSync(firebaseConfigPath)) {
  try {
    firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8')) as FirebaseAppletConfig;
  } catch {
    firebaseConfig = {};
  }
}

const FIREBASE_WEB_API_KEY = process.env.FIREBASE_WEB_API_KEY || firebaseConfig.apiKey || '';

// Secret used solely to sign short-lived email verification proofs in this process.
const SIGNING_SECRET =
  process.env.OTP_SIGNING_SECRET && process.env.OTP_SIGNING_SECRET.length >= 16
    ? process.env.OTP_SIGNING_SECRET
    : crypto.randomBytes(32).toString('hex');

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const PROOF_TTL_MS = 30 * 60 * 1000; // 30 minutes
const RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
const MAX_VERIFY_ATTEMPTS = 5;
const MAX_SENDS_PER_EMAIL_PER_HOUR = 5;
const MAX_SENDS_PER_UID_PER_HOUR = 15;
const ONE_HOUR_MS = 60 * 60 * 1000;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CODE_REGEX = /^[0-9]{6}$/;

// In-memory challenge & rate-limit stores (hashed codes only; no plaintext OTP persisted).
const challenges = new Map<string, OtpChallenge>();
const sendsByEmail = new Map<string, number[]>();
const sendsByUid = new Map<string, number[]>();

// Periodic cleanup of expired challenges and stale rate-limit windows.
setInterval(() => {
  const now = Date.now();
  for (const [key, ch] of challenges.entries()) {
    if (now > ch.expiresAt) challenges.delete(key);
  }
  for (const [key, timestamps] of sendsByEmail.entries()) {
    const fresh = timestamps.filter((t) => now - t < ONE_HOUR_MS);
    if (fresh.length === 0) sendsByEmail.delete(key);
    else sendsByEmail.set(key, fresh);
  }
  for (const [key, timestamps] of sendsByUid.entries()) {
    const fresh = timestamps.filter((t) => now - t < ONE_HOUR_MS);
    if (fresh.length === 0) sendsByUid.delete(key);
    else sendsByUid.set(key, fresh);
  }
}, 5 * 60 * 1000).unref();

function normalizeEmail(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toLowerCase().slice(0, 120);
}

function hashOtpCode(code: string, salt: string): Buffer {
  return crypto.scryptSync(code, salt, 32);
}

function challengeKey(uid: string, email: string): string {
  return `${uid}:${email}`;
}

function getEmailProvider(): 'resend' | 'smtp' | 'none' {
  if (process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim().length > 0) {
    return 'resend';
  }
  if (
    process.env.SMTP_HOST &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASS
  ) {
    return 'smtp';
  }
  return 'none';
}

function buildVerificationEmailHtml(code: string, recipientName: string): { subject: string; text: string; html: string } {
  const safeName = recipientName.replace(/[<>&"']/g, '').trim().slice(0, 80) || 'Kas Workers';
  const subject = `Kas Workers Verification Code: ${code}`;
  const text = [
    `Hello ${safeName},`,
    '',
    `Your Kas Workers email verification code is: ${code}`,
    '',
    'This code expires in 10 minutes. If you did not expect this email, you can ignore it.',
    '',
    '— Kas Market / Kas Workers',
  ].join('\n');

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; background: #F6F7F8; border-radius: 16px;">
      <div style="background: #FFFFFF; border: 1px solid #E4E7EC; border-radius: 12px; padding: 28px;">
        <div style="font-size: 12px; font-weight: 600; color: #0F5132; letter-spacing: 0.04em; text-transform: uppercase;">Kas Workers</div>
        <h2 style="margin: 8px 0 12px; font-size: 20px; color: #101828;">የኢሜይል ማረጋገጫ ኮድ / Verification Code</h2>
        <p style="margin: 0 0 16px; font-size: 14px; color: #475467; line-height: 1.5;">
          ሰላም ${safeName}፣ ምዝገባዎን ለማረጋገጥ ይህንን ባለ 6 አሃዝ ኮድ ይጠቀሙ።
        </p>
        <div style="margin: 20px 0; padding: 16px; background: #ECFDF3; border: 1px solid #ABEFC6; border-radius: 10px; text-align: center;">
          <span style="font-family: monospace; font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #064E3B;">${code}</span>
        </div>
        <p style="margin: 0; font-size: 12px; color: #667085; line-height: 1.5;">
          ይህ ኮድ ከ10 ደቂቃ በኋላ ያበቃል። / This code expires in 10 minutes.
        </p>
      </div>
    </div>
  `;

  return { subject, text, html };
}

async function sendVerificationEmail(to: string, recipientName: string, code: string): Promise<void> {
  const provider = getEmailProvider();
  const { subject, text, html } = buildVerificationEmailHtml(code, recipientName);
  const fromAddress =
    process.env.EMAIL_FROM?.trim() ||
    process.env.SMTP_USER?.trim() ||
    'no-reply@kasworkers.local';

  if (provider === 'resend') {
    const apiKey = (process.env.RESEND_API_KEY || '').trim();
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [to],
        subject,
        text,
        html,
      }),
    });
    if (!res.ok) {
      throw new Error(`EMAIL_PROVIDER_FAILED_${res.status}`);
    }
    return;
  }

  if (provider === 'smtp') {
    const port = Number(process.env.SMTP_PORT || 465);
    const secure = process.env.SMTP_SECURE
      ? process.env.SMTP_SECURE === 'true'
      : port === 465;
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
    await transporter.sendMail({
      from: fromAddress,
      to,
      subject,
      text,
      html,
    });
    return;
  }

  throw new Error('EMAIL_PROVIDER_NOT_CONFIGURED');
}

function signProofToken(email: string, verifiedByUid: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      email,
      verifiedByUid,
      exp: Date.now() + PROOF_TTL_MS,
    }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyProofToken(token: string, expectedEmail: string, expectedUid: string): boolean {
  if (typeof token !== 'string' || !token.includes('.')) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      email?: string;
      verifiedByUid?: string;
      exp?: number;
    };
    if (!parsed.exp || Date.now() > parsed.exp) return false;
    return parsed.email === expectedEmail && parsed.verifiedByUid === expectedUid;
  } catch {
    return false;
  }
}

async function requireFirebaseUser(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'AUTH_REQUIRED' });
    return;
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken || !FIREBASE_WEB_API_KEY) {
    res.status(401).json({ error: 'AUTH_UNAVAILABLE' });
    return;
  }

  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
        FIREBASE_WEB_API_KEY
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!lookupRes.ok) {
      res.status(401).json({ error: 'INVALID_TOKEN' });
      return;
    }
    const data = (await lookupRes.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        emailVerified?: boolean;
      }>;
    };
    const account = data.users?.[0];
    if (!account?.localId || !account.email || account.emailVerified !== true) {
      res.status(403).json({ error: 'VERIFIED_EMAIL_REQUIRED' });
      return;
    }
    req.caller = {
      uid: account.localId,
      email: account.email.toLowerCase(),
      emailVerified: true,
    };
    next();
  } catch {
    res.status(401).json({ error: 'TOKEN_CHECK_FAILED' });
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16kb' }));

  // Authenticated status endpoint (reports provider readiness without leaking secrets)
  app.get('/api/email-verification/status', requireFirebaseUser, (_req: AuthedRequest, res: Response) => {
    const provider = getEmailProvider();
    res.json({ configured: provider !== 'none', provider });
  });

  // Send 6-digit verification code to the registrant email
  app.post('/api/email-verification/send', requireFirebaseUser, async (req: AuthedRequest, res: Response) => {
    const caller = req.caller;
    if (!caller) {
      res.status(401).json({ error: 'AUTH_REQUIRED' });
      return;
    }

    const email = normalizeEmail(req.body?.email);
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 80) : '';

    if (!email || !EMAIL_REGEX.test(email)) {
      res.status(400).json({ error: 'INVALID_EMAIL' });
      return;
    }

    if (getEmailProvider() === 'none') {
      res.status(503).json({ error: 'EMAIL_PROVIDER_NOT_CONFIGURED' });
      return;
    }

    const now = Date.now();
    const key = challengeKey(caller.uid, email);
    const existing = challenges.get(key);
    if (existing && now - existing.createdAt < RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((RESEND_COOLDOWN_MS - (now - existing.createdAt)) / 1000);
      res.status(429).json({ error: 'COOLDOWN', waitSec });
      return;
    }

    const emailHistory = (sendsByEmail.get(email) ?? []).filter((t) => now - t < ONE_HOUR_MS);
    if (emailHistory.length >= MAX_SENDS_PER_EMAIL_PER_HOUR) {
      res.status(429).json({ error: 'EMAIL_RATE_LIMIT' });
      return;
    }

    const uidHistory = (sendsByUid.get(caller.uid) ?? []).filter((t) => now - t < ONE_HOUR_MS);
    if (uidHistory.length >= MAX_SENDS_PER_UID_PER_HOUR) {
      res.status(429).json({ error: 'USER_RATE_LIMIT' });
      return;
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const salt = crypto.randomBytes(16).toString('hex');
    const codeHashHex = hashOtpCode(code, salt).toString('hex');

    try {
      await sendVerificationEmail(email, name, code);
    } catch {
      res.status(502).json({ error: 'EMAIL_SEND_FAILED' });
      return;
    }

    challenges.set(key, {
      email,
      requestedByUid: caller.uid,
      salt,
      codeHashHex,
      expiresAt: now + OTP_TTL_MS,
      attempts: 0,
      createdAt: now,
    });
    emailHistory.push(now);
    uidHistory.push(now);
    sendsByEmail.set(email, emailHistory);
    sendsByUid.set(caller.uid, uidHistory);

    res.json({
      sent: true,
      email,
      expiresInSec: Math.floor(OTP_TTL_MS / 1000),
      cooldownSec: Math.floor(RESEND_COOLDOWN_MS / 1000),
    });
  });

  // Verify the 6-digit OTP code and return a short-lived signed proof token
  app.post('/api/email-verification/verify', requireFirebaseUser, (req: AuthedRequest, res: Response) => {
    const caller = req.caller;
    if (!caller) {
      res.status(401).json({ error: 'AUTH_REQUIRED' });
      return;
    }

    const email = normalizeEmail(req.body?.email);
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';

    if (!email || !EMAIL_REGEX.test(email) || !CODE_REGEX.test(code)) {
      res.status(400).json({ error: 'INVALID_CODE_FORMAT' });
      return;
    }

    const key = challengeKey(caller.uid, email);
    const ch = challenges.get(key);
    if (!ch) {
      res.status(400).json({ error: 'NO_ACTIVE_CODE' });
      return;
    }

    if (Date.now() > ch.expiresAt) {
      challenges.delete(key);
      res.status(400).json({ error: 'CODE_EXPIRED' });
      return;
    }

    if (ch.attempts >= MAX_VERIFY_ATTEMPTS) {
      challenges.delete(key);
      res.status(429).json({ error: 'TOO_MANY_ATTEMPTS' });
      return;
    }

    const candidateBuf = hashOtpCode(code, ch.salt);
    const storedBuf = Buffer.from(ch.codeHashHex, 'hex');
    const matches =
      candidateBuf.length === storedBuf.length && crypto.timingSafeEqual(candidateBuf, storedBuf);

    if (!matches) {
      ch.attempts += 1;
      if (ch.attempts >= MAX_VERIFY_ATTEMPTS) {
        challenges.delete(key);
        res.status(429).json({ error: 'TOO_MANY_ATTEMPTS' });
        return;
      }
      res.status(400).json({
        error: 'INVALID_CODE',
        remainingAttempts: MAX_VERIFY_ATTEMPTS - ch.attempts,
      });
      return;
    }

    challenges.delete(key);
    const proofToken = signProofToken(email, caller.uid);
    res.json({ verified: true, email, proofToken });
  });

  // Verify a signed proof token right before finalizing registration
  app.post('/api/email-verification/check-proof', requireFirebaseUser, (req: AuthedRequest, res: Response) => {
    const caller = req.caller;
    if (!caller) {
      res.status(401).json({ error: 'AUTH_REQUIRED' });
      return;
    }
    const email = normalizeEmail(req.body?.email);
    const proofToken = typeof req.body?.proofToken === 'string' ? req.body.proofToken : '';
    const valid = Boolean(email) && verifyProofToken(proofToken, email, caller.uid);
    if (!valid) {
      res.status(403).json({ valid: false, error: 'PROOF_INVALID_OR_EXPIRED' });
      return;
    }
    res.json({ valid: true, email });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kas Workers server listening on http://localhost:${PORT}`);
  });
}

void startServer();
