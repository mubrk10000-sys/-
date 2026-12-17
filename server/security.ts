import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

const EPHEMERAL_FALLBACK_KEY = crypto.randomBytes(32);

function getSigningKey(): Buffer {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return crypto.createHash('sha256').update(envSecret).digest();
  }
  return EPHEMERAL_FALLBACK_KEY;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const actualBuf = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function constantTimeStringEqual(a: string, b: string): boolean {
  const bufA = crypto.createHash('sha256').update(a).digest();
  const bufB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(bufA, bufB);
}

export interface AdminTokenPayload {
  role: 'admin';
  iat: number;
  exp: number;
  jti: string;
}

export function signAdminToken(): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: AdminTokenPayload = {
    role: 'admin',
    iat: now,
    exp: now + 60 * 60 * 8, // 8 hours
    jti: crypto.randomBytes(12).toString('hex'),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningKey()).update(payloadB64).digest('base64url');
  return `${payloadB64}.${sig}`;
}

export function verifyAdminToken(token: string): AdminTokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const expectedSig = crypto.createHmac('sha256', getSigningKey()).update(payloadB64).digest();
  let providedSig: Buffer;
  try {
    providedSig = Buffer.from(sigB64, 'base64url');
  } catch {
    return null;
  }
  if (providedSig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(providedSig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as AdminTokenPayload;
    const now = Math.floor(Date.now() / 1000);
    if (parsed.role !== 'admin' || typeof parsed.exp !== 'number' || parsed.exp <= now) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function createRateLimiter(opts: { windowMs: number; max: number; messageAr: string }) {
  const hits = new Map<string, number[]>();

  // Periodic cleanup to avoid unbounded memory growth
  setInterval(() => {
    const cutoff = Date.now() - opts.windowMs;
    for (const [key, timestamps] of hits.entries()) {
      const valid = timestamps.filter((t) => t > cutoff);
      if (valid.length === 0) hits.delete(key);
      else hits.set(key, valid);
    }
  }, Math.max(opts.windowMs, 60_000)).unref();

  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const cutoff = now - opts.windowMs;
    const recent = (hits.get(ip) || []).filter((t) => t > cutoff);
    if (recent.length >= opts.max) {
      res.status(429).json({ error: opts.messageAr });
      return;
    }
    if (!hits.has(ip) && hits.size >= 10_000) {
      const oldestKey = hits.keys().next().value;
      if (oldestKey !== undefined) hits.delete(oldestKey);
    }
    recent.push(now);
    hits.set(ip, recent);
    next();
  };
}

export function securityHeadersMiddleware(req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: blob:",
      "connect-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join('; '),
  );
  next();
}

export function requireSameOriginOnMutation(req: Request, res: Response, next: NextFunction) {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }
  const origin = req.headers.origin;
  if (origin) {
    try {
      const originHost = new URL(origin).host;
      const allowedHosts = new Set<string>();
      const forwardedHost = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim();
      if (forwardedHost) allowedHosts.add(forwardedHost);
      if (req.headers.host) allowedHosts.add(req.headers.host);
      if (process.env.APP_URL && process.env.APP_URL.startsWith('http')) {
        try {
          allowedHosts.add(new URL(process.env.APP_URL).host);
        } catch {
          // Ignore malformed APP_URL
        }
      }
      if (allowedHosts.size > 0 && !allowedHosts.has(originHost)) {
        res.status(403).json({ error: 'تم رفض الطلب: مصدر غير مصرح به.' });
        return;
      }
    } catch {
      res.status(403).json({ error: 'تم رفض الطلب: ترويسة مصدر غير صالحة.' });
      return;
    }
  }
  next();
}

export function requireAdminAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'يتطلب تسجيل دخول الإدارة أولاً.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const payload = verifyAdminToken(token);
  if (!payload) {
    res.status(401).json({ error: 'انتهت صلاحية الجلسة أو الرمز غير صالح.' });
    return;
  }
  next();
}

export function sanitizePlainText(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/[\u0000-\u001F\u007F<>`]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function isValidDiscordHandle(value: string): boolean {
  return /^[a-zA-Z0-9._#-]{2,40}$/.test(value);
}

export function isValidDiscordInvite(value: string): boolean {
  try {
    const u = new URL(value);
    if (u.protocol !== 'https:') return false;
    const isDiscordGg = u.hostname === 'discord.gg' && /^\/[a-zA-Z0-9-]{2,32}$/.test(u.pathname);
    const isDiscordInvite =
      (u.hostname === 'discord.com' || u.hostname === 'www.discord.com') &&
      /^\/invite\/[a-zA-Z0-9-]{2,32}$/.test(u.pathname);
    return isDiscordGg || isDiscordInvite;
  } catch {
    return false;
  }
}

export function extractPromoCode(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (/^[A-Za-z0-9]{16,32}$/.test(trimmed)) {
    return trimmed;
  }
  try {
    const u = new URL(trimmed);
    if (u.protocol !== 'https:') return null;
    if (u.hostname === 'promos.discord.gg' || u.hostname === 'discord.gift') {
      const code = u.pathname.replace(/^\/+/, '').split('/')[0];
      if (/^[A-Za-z0-9]{16,32}$/.test(code)) {
        return code;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function isValidDiscordWebhookUrl(rawInput: string): boolean {
  try {
    const u = new URL(rawInput.trim());
    if (u.protocol !== 'https:') return false;
    if (u.hostname !== 'discord.com' && u.hostname !== 'discordapp.com') return false;
    return /^\/api\/webhooks\/\d{16,22}\/[A-Za-z0-9_-]{30,120}$/.test(u.pathname);
  } catch {
    return false;
  }
}
