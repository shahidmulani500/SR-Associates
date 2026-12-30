import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { userSessions, users } from '../db/schema.ts';

export const BOOTSTRAP_SUPER_ADMIN_EMAIL = 'shahidmulani500@gmail.com';
export const PRIVILEGED_ROLES = new Set(['super_admin', 'admin', 'project_manager', 'staff', 'surveyor']);
export const ADMIN_ROLES = new Set(['super_admin', 'admin']);

export const SESSION_COOKIE_NAME = 'sr_session';
export const ADMIN_COOKIE_NAME = 'sr_admin_session';

// Runtime-safe secret: uses SESSION_SECRET from env or ephemeral per-boot 256-bit key (never hardcoded literal)
const RUNTIME_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

export interface AuthenticatedSqlUser {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  phone: string | null;
  role: string;
  emailVerified: boolean;
  isActive: boolean;
  isAdminSession?: boolean;
}

export interface SessionRequest extends Request {
  sqlUser?: AuthenticatedSqlUser;
  authSource?: 'cookie' | 'bearer';
}

export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

export function verifyPassword(password: string, storedHash: string | null, storedSalt: string | null): boolean {
  if (!storedHash || !storedSalt) return false;
  try {
    const derived = crypto.scryptSync(password, storedSalt, 64);
    const expected = Buffer.from(storedHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function getConfiguredAdminSecret(): {
  configured: boolean;
  email: string;
  password: string;
} {
  const password = (
    process.env.ADMIN_PASSWORD ||
    process.env.ADMIN_PASSCODE ||
    process.env.SUPER_ADMIN_PASSWORD ||
    ''
  ).trim();
  const email = (
    process.env.ADMIN_EMAIL ||
    process.env.SUPER_ADMIN_EMAIL ||
    BOOTSTRAP_SUPER_ADMIN_EMAIL
  )
    .trim()
    .toLowerCase();
  return {
    configured: Boolean(password),
    email,
    password,
  };
}

export function matchesEnvAdminCredentials(
  emailInput: string,
  passwordInput: string
): { envConfigured: boolean; emailMatches: boolean; passwordMatches: boolean; targetEmail: string } {
  const cfg = getConfiguredAdminSecret();
  if (!cfg.configured) {
    return { envConfigured: false, emailMatches: false, passwordMatches: false, targetEmail: cfg.email };
  }
  const cleanEmail = emailInput.trim().toLowerCase();
  const cleanPassword = passwordInput.trim();
  const emailMatches = timingSafeEqualStr(cleanEmail, cfg.email);
  const passwordMatches =
    timingSafeEqualStr(passwordInput, cfg.password) || timingSafeEqualStr(cleanPassword, cfg.password);
  return {
    envConfigured: true,
    emailMatches,
    passwordMatches,
    targetEmail: cfg.email,
  };
}

export function signHmacPayload(payloadObj: Record<string, unknown>, ttlMs: number): string {
  const exp = Date.now() + ttlMs;
  const body = Buffer.from(JSON.stringify({ ...payloadObj, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', RUNTIME_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifyHmacPayload<T extends Record<string, unknown>>(token: string): (T & { exp: number }) | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', RUNTIME_SECRET).update(body).digest('base64url');
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as T & { exp: number };
    if (typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function parseCookies(req: Request): Record<string, string> {
  const raw = req.headers.cookie;
  const out: Record<string, string> = {};
  if (!raw) return out;
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    try {
      out[k] = decodeURIComponent(v);
    } catch {
      out[k] = v;
    }
  }
  return out;
}

export function buildCookieString(name: string, value: string, maxAgeSec: number): string {
  // AI Studio preview loads inside a third-party iframe, so SameSite=None; Secure; Partitioned is required
  // when HTTPS is active; local HTTP tests fall back cleanly if needed via browser/curl.
  const isHttps = process.env.NODE_ENV === 'production' || Boolean(process.env.K_SERVICE) || Boolean(process.env.APP_URL?.startsWith('https'));
  const attrs = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSec}`,
  ];
  if (isHttps) {
    attrs.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  return attrs.join('; ');
}

export function setSessionCookies(res: Response, cookies: string[]): void {
  res.setHeader('Set-Cookie', cookies);
}

export function checkCsrfOrigin(req: Request, res: Response, next: NextFunction): void {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    next();
    return;
  }
  // Requests carrying explicit Bearer token are immune to passive cookie CSRF
  if (req.headers.authorization?.startsWith('Bearer ')) {
    next();
    return;
  }
  const origin = req.headers.origin;
  if (!origin) {
    next();
    return;
  }
  try {
    const originHost = new URL(origin).host;
    const reqHost = (req.headers['x-forwarded-host'] as string) || req.headers.host || '';
    if (reqHost && originHost !== reqHost.split(',')[0].trim()) {
      res.status(403).json({ error: 'Cross-site request blocked.' });
      return;
    }
  } catch {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }
  next();
}

const authRateBuckets = new Map<string, number[]>();
export function authRateLimit(req: Request, res: Response, next: NextFunction): void {
  const ip =
    (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
    req.socket.remoteAddress ||
    'unknown';
  const now = Date.now();
  const windowMs = 60_000;
  const maxAttempts = 20;
  const recent = (authRateBuckets.get(ip) || []).filter((t) => now - t < windowMs);
  if (recent.length >= maxAttempts) {
    res.status(429).json({ error: 'Too many authentication attempts. Please wait a minute.' });
    return;
  }
  recent.push(now);
  authRateBuckets.set(ip, recent);
  next();
}

export async function createDbSession(
  userId: number,
  isAdminSession: boolean,
  req: Request
): Promise<{ rawToken: string; expiresAt: Date }> {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const sessionTokenHash = sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 14); // 14 days
  await db.insert(userSessions).values({
    userId,
    sessionTokenHash,
    isAdminSession,
    userAgent: String(req.headers['user-agent'] || '').slice(0, 240),
    ipAddress: String(
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
        req.socket.remoteAddress ||
        ''
    ).slice(0, 64),
    expiresAt,
  });
  return { rawToken, expiresAt };
}

export async function resolveUserFromRequest(req: SessionRequest): Promise<AuthenticatedSqlUser | null> {
  // 1) Try Bearer Firebase ID Token
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (token) {
      try {
        const decoded = await adminAuth.verifyIdToken(token);
        const email = decoded.email || '';
        const isBootstrap =
          Boolean(decoded.email_verified) &&
          email.toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL.toLowerCase();
        const inserted = await db
          .insert(users)
          .values({
            uid: decoded.uid,
            email,
            displayName: typeof decoded.name === 'string' ? decoded.name : null,
            role: isBootstrap ? 'super_admin' : 'client',
            authProvider: 'google',
            emailVerified: Boolean(decoded.email_verified),
            lastLoginAt: new Date(),
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: users.uid,
            set: {
              email,
              ...(typeof decoded.name === 'string' && decoded.name ? { displayName: decoded.name } : {}),
              emailVerified: Boolean(decoded.email_verified),
              lastLoginAt: new Date(),
              updatedAt: new Date(),
              ...(isBootstrap ? { role: 'super_admin' } : {}),
            },
          })
          .returning();
        const u = inserted[0];
        req.authSource = 'bearer';
        return {
          id: u.id,
          uid: u.uid,
          email: u.email,
          displayName: u.displayName,
          phone: u.phone,
          role: u.role,
          emailVerified: u.emailVerified,
          isActive: u.isActive,
          isAdminSession: PRIVILEGED_ROLES.has(u.role),
        };
      } catch {
        // fall through to cookie check only if no valid bearer
      }
    }
  }

  // 2) Try HttpOnly Session Cookie (admin or standard)
  const cookies = parseCookies(req);
  const rawToken = cookies[ADMIN_COOKIE_NAME] || cookies[SESSION_COOKIE_NAME];
  if (!rawToken) return null;

  const tokenHash = sha256Hex(rawToken);
  const rows = await db
    .select({
      user: users,
      session: userSessions,
    })
    .from(userSessions)
    .innerJoin(users, eq(userSessions.userId, users.id))
    .where(
      and(
        eq(userSessions.sessionTokenHash, tokenHash),
        isNull(userSessions.revokedAt),
        gt(userSessions.expiresAt, new Date())
      )
    )
    .limit(1);

  if (rows.length === 0) return null;
  const { user, session } = rows[0];
  if (!user.isActive) return null;

  req.authSource = 'cookie';
  return {
    id: user.id,
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    phone: user.phone,
    role: user.role,
    emailVerified: user.emailVerified,
    isActive: user.isActive,
    isAdminSession: session.isAdminSession,
  };
}

export async function requireSession(
  req: SessionRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = await resolveUserFromRequest(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    req.sqlUser = user;
    next();
  } catch (err) {
    console.error('Session verification error:', err);
    res.status(401).json({ error: 'Authentication verification failed.' });
  }
}

export function requireRole(allowedRoles: Set<string>) {
  return async (req: SessionRequest, res: Response, next: NextFunction): Promise<void> => {
    await requireSession(req, res, () => {
      if (!req.sqlUser || !allowedRoles.has(req.sqlUser.role)) {
        res.status(403).json({ error: 'Forbidden: insufficient permissions for this action.' });
        return;
      }
      next();
    });
  };
}
