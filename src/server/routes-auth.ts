import crypto from 'node:crypto';
import type { Express, Request, Response } from 'express';
import { and, eq, inArray, isNotNull } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import {
  auditLogs,
  userPreferences,
  userProfiles,
  userSessions,
  users,
} from '../db/schema.ts';
import {
  ADMIN_COOKIE_NAME,
  BOOTSTRAP_SUPER_ADMIN_EMAIL,
  PRIVILEGED_ROLES,
  SESSION_COOKIE_NAME,
  authRateLimit,
  buildCookieString,
  createDbSession,
  getConfiguredAdminSecret,
  hashPassword,
  matchesEnvAdminCredentials,
  parseCookies,
  requireSession,
  resolveUserFromRequest,
  setSessionCookies,
  sha256Hex,
  verifyPassword,
  type SessionRequest,
} from './security.ts';

async function loadOrInitPreferences(userId: number) {
  const existing = await db
    .select()
    .from(userPreferences)
    .where(eq(userPreferences.userId, userId))
    .limit(1);
  if (existing.length > 0) return existing[0];

  const inserted = await db
    .insert(userPreferences)
    .values({ userId })
    .onConflictDoNothing({ target: userPreferences.userId })
    .returning();
  if (inserted.length > 0) return inserted[0];

  const fallback = await db
    .select()
    .from(userPreferences)
    .where(eq(userPreferences.userId, userId))
    .limit(1);
  return fallback[0];
}

async function loadOrInitProfile(userId: number, fallbackName?: string | null, fallbackPhone?: string | null) {
  const existing = await db
    .select()
    .from(userProfiles)
    .where(eq(userProfiles.userId, userId))
    .limit(1);
  if (existing.length > 0) return existing[0];

  const inserted = await db
    .insert(userProfiles)
    .values({
      userId,
      fullName: fallbackName ?? null,
      phone: fallbackPhone ?? null,
    })
    .onConflictDoNothing({ target: userProfiles.userId })
    .returning();
  if (inserted.length > 0) return inserted[0];

  const after = await db
    .select()
    .from(userProfiles)
    .where(eq(userProfiles.userId, userId))
    .limit(1);
  return after[0] ?? null;
}

function sanitizePublicUser(u: {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  phone: string | null;
  role: string;
  emailVerified: boolean;
  isActive: boolean;
  hasPassword?: boolean;
}) {
  return {
    id: u.id,
    uid: u.uid,
    email: u.email,
    displayName: u.displayName,
    phone: u.phone,
    role: u.role,
    emailVerified: u.emailVerified,
    isActive: u.isActive,
    hasPassword: u.hasPassword,
  };
}

async function ensureEnvAdminSqlUser(emailInput: string) {
  const cleanEmail = emailInput.trim().toLowerCase();
  const existing = await db.select().from(users).where(eq(users.email, cleanEmail)).limit(1);
  if (existing.length > 0) {
    const updated = await db
      .update(users)
      .set({
        role: 'super_admin',
        isActive: true,
        emailVerified: true,
        lastLoginAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(users.id, existing[0].id))
      .returning();
    return updated[0];
  }
  const uid = `admin_${sha256Hex(cleanEmail).slice(0, 16)}`;
  const inserted = await db
    .insert(users)
    .values({
      uid,
      email: cleanEmail,
      displayName: 'S.R. Associates Admin',
      role: 'super_admin',
      authProvider: 'env_secret',
      emailVerified: true,
      isActive: true,
      lastLoginAt: new Date(),
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: {
        email: cleanEmail,
        role: 'super_admin',
        isActive: true,
        emailVerified: true,
        lastLoginAt: new Date(),
        updatedAt: new Date(),
      },
    })
    .returning();
  return inserted[0];
}

export function registerAuthAndProfileRoutes(app: Express): void {
  // 1. Email/Password Registration
  app.post('/api/auth/signup', authRateLimit, async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        email?: string;
        password?: string;
        displayName?: string;
        phone?: string;
      };
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      const displayName = typeof body.displayName === 'string' ? body.displayName.trim().slice(0, 120) : '';
      const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 30) : '';

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Please provide a valid email address.' });
        return;
      }
      if (password.length < 8) {
        res.status(400).json({ error: 'Password must be at least 8 characters long.' });
        return;
      }

      const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);
      if (existing.length > 0) {
        res.status(409).json({
          error: 'An account with this email already exists. Please sign in or use Google Sign-In.',
        });
        return;
      }

      const { hash, salt } = hashPassword(password);
      const uid = `loc_${crypto.randomBytes(12).toString('hex')}`;
      const inserted = await db
        .insert(users)
        .values({
          uid,
          email,
          displayName: displayName || email.split('@')[0],
          phone: phone || null,
          role: 'client',
          passwordHash: hash,
          passwordSalt: salt,
          authProvider: 'email',
          emailVerified: false,
          isActive: true,
          lastLoginAt: new Date(),
        })
        .returning();

      const created = inserted[0];
      const [profile, preferences, session] = await Promise.all([
        loadOrInitProfile(created.id, created.displayName, created.phone),
        loadOrInitPreferences(created.id),
        createDbSession(created.id, false, req),
      ]);

      await db.insert(auditLogs).values({
        actorUid: created.uid,
        actorEmail: created.email,
        action: 'AUTH_SIGNUP',
        entityType: 'users',
        entityId: created.uid,
        details: 'Email/password registration',
      });

      setSessionCookies(res, [buildCookieString(SESSION_COOKIE_NAME, session.rawToken, 60 * 60 * 24 * 14)]);
      res.status(201).json({
        user: sanitizePublicUser({ ...created, hasPassword: true }),
        profile,
        preferences,
      });
    } catch (err) {
      console.error('Signup error:', err);
      res.status(500).json({ error: 'Could not complete signup right now.' });
    }
  });

  // 2. Email/Password Client Login
  app.post('/api/auth/login', authRateLimit, async (req: Request, res: Response) => {
    try {
      const body = req.body as { email?: string; password?: string };
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      if (!email || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      const envMatch = matchesEnvAdminCredentials(email, password);
      let user: typeof users.$inferSelect | null = null;

      if (envMatch.envConfigured && envMatch.emailMatches) {
        if (!envMatch.passwordMatches) {
          res.status(401).json({ error: 'Invalid email or password.' });
          return;
        }
        user = await ensureEnvAdminSqlUser(envMatch.targetEmail);
      } else {
        const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
        if (rows.length === 0 || !verifyPassword(password, rows[0].passwordHash, rows[0].passwordSalt)) {
          res.status(401).json({ error: 'Invalid email or password.' });
          return;
        }
        user = rows[0];
      }

      if (!user.isActive) {
        res.status(403).json({ error: 'This account is inactive. Contact S.R. Associates support.' });
        return;
      }

      await db
        .update(users)
        .set({ lastLoginAt: new Date(), updatedAt: new Date() })
        .where(eq(users.id, user.id));

      const isPriv = PRIVILEGED_ROLES.has(user.role);
      const [profile, preferences, session] = await Promise.all([
        loadOrInitProfile(user.id, user.displayName, user.phone),
        loadOrInitPreferences(user.id),
        createDbSession(user.id, isPriv, req),
      ]);

      await db.insert(auditLogs).values({
        actorUid: user.uid,
        actorEmail: user.email,
        action: 'AUTH_LOGIN',
        entityType: 'users',
        entityId: user.uid,
        details: 'Email/password sign-in',
      });

      const cookies = [buildCookieString(SESSION_COOKIE_NAME, session.rawToken, 60 * 60 * 24 * 14)];
      if (isPriv) {
        cookies.push(buildCookieString(ADMIN_COOKIE_NAME, session.rawToken, 60 * 60 * 24 * 14));
      }
      setSessionCookies(res, cookies);

      res.json({
        user: sanitizePublicUser({ ...user, hasPassword: Boolean(user.passwordHash) }),
        profile,
        preferences,
      });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'Login failed. Please try again.' });
    }
  });

  // 3. Google Sign-In / Firebase ID Token Exchange -> Server HttpOnly Cookie + Hydrated Prefs
  app.post('/api/auth/google', authRateLimit, async (req: Request, res: Response) => {
    try {
      const authHeader = req.headers.authorization;
      const bodyToken = typeof (req.body as { idToken?: string })?.idToken === 'string'
        ? (req.body as { idToken: string }).idToken
        : '';
      const idToken = authHeader?.startsWith('Bearer ')
        ? authHeader.slice('Bearer '.length).trim()
        : bodyToken.trim();

      if (!idToken) {
        res.status(401).json({ error: 'Google ID token is required.' });
        return;
      }

      const decoded = await adminAuth.verifyIdToken(idToken);
      const email = (decoded.email || '').trim().toLowerCase();
      const isBootstrap =
        Boolean(decoded.email_verified) &&
        email === BOOTSTRAP_SUPER_ADMIN_EMAIL.toLowerCase();

      // Check if user already exists by email or uid
      const byUid = await db.select().from(users).where(eq(users.uid, decoded.uid)).limit(1);
      let sqlUser = byUid[0];

      if (!sqlUser && email) {
        const byEmail = await db.select().from(users).where(eq(users.email, email)).limit(1);
        if (byEmail.length > 0) {
          const updated = await db
            .update(users)
            .set({
              uid: decoded.uid,
              displayName: byEmail[0].displayName || (typeof decoded.name === 'string' ? decoded.name : null),
              emailVerified: Boolean(decoded.email_verified),
              authProvider: byEmail[0].passwordHash ? 'hybrid' : 'google',
              lastLoginAt: new Date(),
              updatedAt: new Date(),
              ...(isBootstrap ? { role: 'super_admin' } : {}),
            })
            .where(eq(users.id, byEmail[0].id))
            .returning();
          sqlUser = updated[0];
        }
      }

      if (!sqlUser) {
        const inserted = await db
          .insert(users)
          .values({
            uid: decoded.uid,
            email,
            displayName: typeof decoded.name === 'string' ? decoded.name : email.split('@')[0],
            role: isBootstrap ? 'super_admin' : 'client',
            authProvider: 'google',
            emailVerified: Boolean(decoded.email_verified),
            lastLoginAt: new Date(),
          })
          .onConflictDoUpdate({
            target: users.uid,
            set: {
              email,
              emailVerified: Boolean(decoded.email_verified),
              lastLoginAt: new Date(),
              updatedAt: new Date(),
              ...(isBootstrap ? { role: 'super_admin' } : {}),
            },
          })
          .returning();
        sqlUser = inserted[0];
      } else {
        const updated = await db
          .update(users)
          .set({
            lastLoginAt: new Date(),
            updatedAt: new Date(),
            ...(isBootstrap ? { role: 'super_admin' } : {}),
          })
          .where(eq(users.id, sqlUser.id))
          .returning();
        sqlUser = updated[0];
      }

      const isPriv = PRIVILEGED_ROLES.has(sqlUser.role);
      const [profile, preferences, session] = await Promise.all([
        loadOrInitProfile(sqlUser.id, sqlUser.displayName, sqlUser.phone),
        loadOrInitPreferences(sqlUser.id),
        createDbSession(sqlUser.id, isPriv, req),
      ]);

      const cookies = [buildCookieString(SESSION_COOKIE_NAME, session.rawToken, 60 * 60 * 24 * 14)];
      if (isPriv) {
        cookies.push(buildCookieString(ADMIN_COOKIE_NAME, session.rawToken, 60 * 60 * 24 * 14));
      }
      setSessionCookies(res, cookies);

      res.json({
        user: sanitizePublicUser({ ...sqlUser, hasPassword: Boolean(sqlUser.passwordHash) }),
        profile,
        preferences,
      });
    } catch (err) {
      console.error('Google auth sync error:', err);
      res.status(401).json({ error: 'Google token verification failed.' });
    }
  });

  // 4. Dedicated Admin Login (supports Secrets ADMIN_EMAIL/ADMIN_PASSWORD + DB Admin accounts)
  app.post('/api/auth/admin-login', authRateLimit, async (req: Request, res: Response) => {
    try {
      const body = req.body as { email?: string; password?: string; idToken?: string };
      let targetUser: typeof users.$inferSelect | null = null;
      let usedEnvSecret = false;

      if (body.idToken) {
        const decoded = await adminAuth.verifyIdToken(body.idToken);
        const rows = await db.select().from(users).where(eq(users.uid, decoded.uid)).limit(1);
        if (rows.length > 0) targetUser = rows[0];
      } else {
        const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
        const password = typeof body.password === 'string' ? body.password : '';
        if (!email || !password) {
          res.status(400).json({ error: 'Administrator email and password are required.' });
          return;
        }

        const envMatch = matchesEnvAdminCredentials(email, password);
        if (envMatch.envConfigured && envMatch.emailMatches) {
          if (!envMatch.passwordMatches) {
            res.status(401).json({ error: 'Invalid administrator credentials.' });
            return;
          }
          targetUser = await ensureEnvAdminSqlUser(envMatch.targetEmail);
          usedEnvSecret = true;
        } else {
          const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
          if (rows.length === 0 || !verifyPassword(password, rows[0].passwordHash, rows[0].passwordSalt)) {
            res.status(401).json({ error: 'Invalid administrator credentials.' });
            return;
          }
          targetUser = rows[0];
        }
      }

      if (!targetUser || !PRIVILEGED_ROLES.has(targetUser.role)) {
        res.status(403).json({ error: 'Administrator authorization required.' });
        return;
      }

      if (!targetUser.isActive) {
        res.status(403).json({ error: 'Administrator account is inactive.' });
        return;
      }

      const [profile, preferences, session] = await Promise.all([
        loadOrInitProfile(targetUser.id, targetUser.displayName, targetUser.phone),
        loadOrInitPreferences(targetUser.id),
        createDbSession(targetUser.id, true, req),
      ]);

      await db.insert(auditLogs).values({
        actorUid: targetUser.uid,
        actorEmail: targetUser.email,
        action: 'ADMIN_LOGIN',
        entityType: 'user_sessions',
        entityId: targetUser.uid,
        details: `Admin session opened (${targetUser.role}${usedEnvSecret ? ', secret' : ''})`,
      });

      setSessionCookies(res, [
        buildCookieString(SESSION_COOKIE_NAME, session.rawToken, 60 * 60 * 24 * 14),
        buildCookieString(ADMIN_COOKIE_NAME, session.rawToken, 60 * 60 * 24 * 14),
      ]);

      res.json({
        user: sanitizePublicUser({
          ...targetUser,
          hasPassword: Boolean(targetUser.passwordHash) || usedEnvSecret,
        }),
        profile,
        preferences,
      });
    } catch (err) {
      console.error('Admin login error:', err);
      res.status(401).json({ error: 'Administrator authentication failed.' });
    }
  });

  // 4b. Check Admin Setup Status & One-Time First-Run Admin Claim (locked once claimed or env secret set)
  app.get('/api/auth/admin-status', async (_req: Request, res: Response) => {
    try {
      const envCfg = getConfiguredAdminSecret();
      const existingAdmins = await db
        .select({ id: users.id })
        .from(users)
        .where(
          and(
            inArray(users.role, Array.from(PRIVILEGED_ROLES)),
            isNotNull(users.passwordHash)
          )
        )
        .limit(1);

      res.json({
        envConfigured: envCfg.configured,
        claimed: envCfg.configured || existingAdmins.length > 0,
        defaultEmail: BOOTSTRAP_SUPER_ADMIN_EMAIL,
      });
    } catch {
      res.json({
        envConfigured: getConfiguredAdminSecret().configured,
        claimed: getConfiguredAdminSecret().configured,
        defaultEmail: BOOTSTRAP_SUPER_ADMIN_EMAIL,
      });
    }
  });

  app.post('/api/auth/admin-claim', authRateLimit, async (req: Request, res: Response) => {
    try {
      const envCfg = getConfiguredAdminSecret();
      if (envCfg.configured) {
        res.status(409).json({
          error: 'Admin credentials are configured via server Secrets. Use Admin Login with your configured secret.',
        });
        return;
      }

      const body = req.body as { email?: string; password?: string; displayName?: string };
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      const displayName =
        typeof body.displayName === 'string' && body.displayName.trim()
          ? body.displayName.trim().slice(0, 120)
          : 'S.R. Associates Admin';

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Please provide a valid administrator email address.' });
        return;
      }
      if (password.length < 8) {
        res.status(400).json({ error: 'Administrator password must be at least 8 characters long.' });
        return;
      }

      const { hash, salt } = hashPassword(password);

      const claimedUser = await db.transaction(async (tx) => {
        const existingClaimed = await tx
          .select({ id: users.id })
          .from(users)
          .where(
            and(
              inArray(users.role, Array.from(PRIVILEGED_ROLES)),
              isNotNull(users.passwordHash)
            )
          )
          .limit(1);

        if (existingClaimed.length > 0) {
          return null;
        }

        const byEmail = await tx.select().from(users).where(eq(users.email, email)).limit(1);
        if (byEmail.length > 0) {
          const updated = await tx
            .update(users)
            .set({
              displayName: byEmail[0].displayName || displayName,
              role: 'super_admin',
              passwordHash: hash,
              passwordSalt: salt,
              authProvider: byEmail[0].authProvider === 'google' ? 'hybrid' : 'email',
              emailVerified: true,
              isActive: true,
              lastLoginAt: new Date(),
              updatedAt: new Date(),
            })
            .where(eq(users.id, byEmail[0].id))
            .returning();
          return updated[0];
        }

        const uid = `admin_${crypto.randomBytes(10).toString('hex')}`;
        const inserted = await tx
          .insert(users)
          .values({
            uid,
            email,
            displayName,
            role: 'super_admin',
            passwordHash: hash,
            passwordSalt: salt,
            authProvider: 'email',
            emailVerified: true,
            isActive: true,
            lastLoginAt: new Date(),
          })
          .returning();
        return inserted[0];
      });

      if (!claimedUser) {
        res.status(409).json({
          error: 'First-time administrator setup has already been completed. Please sign in normally.',
        });
        return;
      }

      const [profile, preferences, session] = await Promise.all([
        loadOrInitProfile(claimedUser.id, claimedUser.displayName, claimedUser.phone),
        loadOrInitPreferences(claimedUser.id),
        createDbSession(claimedUser.id, true, req),
      ]);

      await db.insert(auditLogs).values({
        actorUid: claimedUser.uid,
        actorEmail: claimedUser.email,
        action: 'ADMIN_FIRST_RUN_CLAIM',
        entityType: 'users',
        entityId: claimedUser.uid,
        details: 'Initial Super Admin password claimed & hashed in PostgreSQL',
      });

      setSessionCookies(res, [
        buildCookieString(SESSION_COOKIE_NAME, session.rawToken, 60 * 60 * 24 * 14),
        buildCookieString(ADMIN_COOKIE_NAME, session.rawToken, 60 * 60 * 24 * 14),
      ]);

      res.status(201).json({
        user: sanitizePublicUser({ ...claimedUser, hasPassword: true }),
        profile,
        preferences,
      });
    } catch (err) {
      console.error('Admin claim error:', err);
      res.status(500).json({ error: 'Could not complete administrator setup.' });
    }
  });

  // 5. Forgot & Reset Password + Set Password for Authenticated Users
  app.post('/api/auth/forgot-password', authRateLimit, async (req: Request, res: Response) => {
    try {
      const email =
        typeof (req.body as { email?: string })?.email === 'string'
          ? (req.body as { email: string }).email.trim().toLowerCase()
          : '';
      if (!email) {
        res.status(400).json({ error: 'Email address is required.' });
        return;
      }
      const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
      if (rows.length > 0) {
        const rawReset = crypto.randomBytes(24).toString('hex');
        const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
        await db
          .update(users)
          .set({
            resetTokenHash: sha256Hex(rawReset),
            resetTokenExpiresAt: expiresAt,
            updatedAt: new Date(),
          })
          .where(eq(users.id, rows[0].id));

        await db.insert(auditLogs).values({
          actorUid: rows[0].uid,
          actorEmail: rows[0].email,
          action: 'PASSWORD_RESET_REQUESTED',
          entityType: 'users',
          entityId: rows[0].uid,
          details: 'Password reset token generated (30 min TTL)',
        });
      }
      // Uniform non-enumerating response (never exposes reset token in HTTP response)
      res.json({
        ok: true,
        message:
          'If this email is registered, a password reset request has been logged. For Google accounts, use "Continue with Google" or contact S.R. Associates Super Admin for a one-time reset code.',
      });
    } catch (err) {
      console.error('Forgot password error:', err);
      res.status(500).json({ error: 'Could not process reset request.' });
    }
  });

  app.post('/api/auth/reset-password', authRateLimit, async (req: Request, res: Response) => {
    try {
      const body = req.body as { email?: string; token?: string; newPassword?: string };
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const token = typeof body.token === 'string' ? body.token.trim() : '';
      const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

      if (!email || !token || newPassword.length < 8) {
        res.status(400).json({
          error: 'Email, valid reset code, and a new password (min 8 chars) are required.',
        });
        return;
      }

      const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
      if (rows.length === 0) {
        res.status(400).json({ error: 'Invalid or expired reset code.' });
        return;
      }

      const u = rows[0];
      if (
        !u.resetTokenHash ||
        !u.resetTokenExpiresAt ||
        u.resetTokenExpiresAt.getTime() < Date.now() ||
        u.resetTokenHash !== sha256Hex(token)
      ) {
        res.status(400).json({ error: 'Invalid or expired reset code.' });
        return;
      }

      const { hash, salt } = hashPassword(newPassword);
      await db
        .update(users)
        .set({
          passwordHash: hash,
          passwordSalt: salt,
          authProvider: u.authProvider === 'google' ? 'hybrid' : u.authProvider,
          resetTokenHash: null,
          resetTokenExpiresAt: null,
          updatedAt: new Date(),
        })
        .where(eq(users.id, u.id));

      await db
        .update(userSessions)
        .set({ revokedAt: new Date() })
        .where(eq(userSessions.userId, u.id));

      res.json({ ok: true, message: 'Password updated successfully. Please sign in.' });
    } catch (err) {
      console.error('Reset password error:', err);
      res.status(500).json({ error: 'Password reset failed.' });
    }
  });

  // Allow signed-in user (e.g. Super Admin signed in with Google) to set an account password for Super Admin verification / email login
  app.post('/api/auth/set-password', authRateLimit, requireSession, async (req: SessionRequest, res: Response) => {
    try {
      const body = req.body as { newPassword?: string };
      const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
      if (newPassword.length < 8) {
        res.status(400).json({ error: 'Password must be at least 8 characters long.' });
        return;
      }
      const { hash, salt } = hashPassword(newPassword);
      await db
        .update(users)
        .set({
          passwordHash: hash,
          passwordSalt: salt,
          authProvider: 'hybrid',
          updatedAt: new Date(),
        })
        .where(eq(users.id, req.sqlUser!.id));
      res.json({ ok: true, hasPassword: true });
    } catch (err) {
      console.error('Set password error:', err);
      res.status(500).json({ error: 'Failed to save password.' });
    }
  });

  // 6. Session Sync / Restore / Logout / Admin Session
  app.post('/api/auth/sync', requireSession, async (req: SessionRequest, res: Response) => {
    const u = req.sqlUser!;
    const dbRow = await db.select().from(users).where(eq(users.id, u.id)).limit(1);
    const [profile, preferences] = await Promise.all([
      loadOrInitProfile(u.id, u.displayName, u.phone),
      loadOrInitPreferences(u.id),
    ]);
    res.json({
      user: sanitizePublicUser({ ...u, hasPassword: Boolean(dbRow[0]?.passwordHash) }),
      profile,
      preferences,
    });
  });

  app.get('/api/auth/session', async (req: SessionRequest, res: Response) => {
    const resolved = await resolveUserFromRequest(req);
    if (!resolved) {
      res.status(401).json({ authenticated: false, user: null });
      return;
    }
    const dbRow = await db.select().from(users).where(eq(users.id, resolved.id)).limit(1);
    const [profile, preferences] = await Promise.all([
      loadOrInitProfile(resolved.id, resolved.displayName, resolved.phone),
      loadOrInitPreferences(resolved.id),
    ]);
    res.json({
      authenticated: true,
      user: sanitizePublicUser({ ...resolved, hasPassword: Boolean(dbRow[0]?.passwordHash) }),
      profile,
      preferences,
    });
  });

  app.get('/api/auth/admin-session', async (req: SessionRequest, res: Response) => {
    const resolved = await resolveUserFromRequest(req);
    if (!resolved) {
      res.status(401).json({ authenticated: false });
      return;
    }
    if (!PRIVILEGED_ROLES.has(resolved.role)) {
      res.status(403).json({ authenticated: false, error: 'Admin role required.' });
      return;
    }
    res.json({ authenticated: true, user: sanitizePublicUser(resolved) });
  });

  const handleLogout = async (req: Request, res: Response) => {
    const cookies = parseCookies(req);
    const tokens = [cookies[SESSION_COOKIE_NAME], cookies[ADMIN_COOKIE_NAME]].filter(Boolean);
    for (const raw of tokens) {
      await db
        .update(userSessions)
        .set({ revokedAt: new Date() })
        .where(eq(userSessions.sessionTokenHash, sha256Hex(raw)))
        .catch(() => undefined);
    }
    setSessionCookies(res, [
      buildCookieString(SESSION_COOKIE_NAME, '', 0),
      buildCookieString(ADMIN_COOKIE_NAME, '', 0),
    ]);
    res.json({ ok: true });
  };

  app.post('/api/auth/logout', handleLogout);
  app.post('/api/auth/admin-logout', handleLogout);

  // 7. Permanent User Profile & Preferences (Section 3)
  app.get('/api/profile/preferences', requireSession, async (req: SessionRequest, res: Response) => {
    try {
      const [profile, preferences] = await Promise.all([
        loadOrInitProfile(req.sqlUser!.id, req.sqlUser!.displayName, req.sqlUser!.phone),
        loadOrInitPreferences(req.sqlUser!.id),
      ]);
      res.json({ profile, preferences });
    } catch (err) {
      console.error('Get preferences error:', err);
      res.status(500).json({ error: 'Could not load preferences.' });
    }
  });

  app.patch('/api/profile/preferences', requireSession, async (req: SessionRequest, res: Response) => {
    try {
      const body = req.body as Record<string, unknown>;
      const allowedLang = new Set(['en', 'hi', 'mr']);
      const allowedThemes = new Set(['light', 'dark', 'system']);
      const allowedMapStyles = new Set(['street', 'satellite', 'topo']);
      const allowedLayouts = new Set(['standard', 'compact', 'focus']);

      const patch: Record<string, unknown> = { updatedAt: new Date() };
      if (typeof body.language === 'string' && allowedLang.has(body.language)) {
        patch.language = body.language;
      }
      if (typeof body.theme === 'string' && allowedThemes.has(body.theme)) {
        patch.theme = body.theme;
      }
      if (typeof body.accentColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(body.accentColor)) {
        patch.accentColor = body.accentColor;
      }
      if (typeof body.defaultAreaUnit === 'string') {
        patch.defaultAreaUnit = body.defaultAreaUnit.slice(0, 30);
      }
      if (typeof body.notificationsEnabled === 'boolean') {
        patch.notificationsEnabled = body.notificationsEnabled;
      }
      if (typeof body.pushEnabled === 'boolean') {
        patch.pushEnabled = body.pushEnabled;
      }
      if (typeof body.soundEnabled === 'boolean') {
        patch.soundEnabled = body.soundEnabled;
      }
      if (typeof body.soundVolume === 'number' && Number.isFinite(body.soundVolume)) {
        patch.soundVolume = Math.max(0, Math.min(100, Math.round(body.soundVolume)));
      }
      if (typeof body.swipeEnabled === 'boolean') {
        patch.swipeEnabled = body.swipeEnabled;
      }
      if (typeof body.compactDashboard === 'boolean') {
        patch.compactDashboard = body.compactDashboard;
      }
      if (typeof body.mapStyle === 'string' && allowedMapStyles.has(body.mapStyle)) {
        patch.mapStyle = body.mapStyle;
      }
      if (typeof body.dashboardLayout === 'string' && allowedLayouts.has(body.dashboardLayout)) {
        patch.dashboardLayout = body.dashboardLayout;
      }

      const existing = await loadOrInitPreferences(req.sqlUser!.id);
      const updated = await db
        .update(userPreferences)
        .set(patch)
        .where(eq(userPreferences.id, existing.id))
        .returning();

      res.json({ ok: true, preferences: updated[0] });
    } catch (err) {
      console.error('Save preferences error:', err);
      res.status(500).json({ error: 'Could not save user preferences.' });
    }
  });

  app.patch('/api/profile', requireSession, async (req: SessionRequest, res: Response) => {
    try {
      const body = req.body as Record<string, unknown>;
      const fullName =
        typeof body.displayName === 'string'
          ? body.displayName.trim().slice(0, 120)
          : typeof body.fullName === 'string'
          ? body.fullName.trim().slice(0, 120)
          : undefined;
      const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 30) : undefined;
      const companyOrVillage =
        typeof body.companyOrVillage === 'string'
          ? body.companyOrVillage.trim().slice(0, 160)
          : undefined;
      const address = typeof body.address === 'string' ? body.address.trim().slice(0, 240) : undefined;
      const city = typeof body.city === 'string' ? body.city.trim().slice(0, 100) : undefined;

      if (fullName !== undefined || phone !== undefined) {
        await db
          .update(users)
          .set({
            ...(fullName !== undefined ? { displayName: fullName } : {}),
            ...(phone !== undefined ? { phone } : {}),
            updatedAt: new Date(),
          })
          .where(eq(users.id, req.sqlUser!.id));
      }

      const profile = await loadOrInitProfile(req.sqlUser!.id, fullName, phone);
      if (profile) {
        const updated = await db
          .update(userProfiles)
          .set({
            ...(fullName !== undefined ? { fullName } : {}),
            ...(phone !== undefined ? { phone } : {}),
            ...(companyOrVillage !== undefined ? { companyOrVillage } : {}),
            ...(address !== undefined ? { address } : {}),
            ...(city !== undefined ? { city } : {}),
            updatedAt: new Date(),
          })
          .where(eq(userProfiles.id, profile.id))
          .returning();
        res.json({ ok: true, profile: updated[0] });
        return;
      }
      res.json({ ok: true, profile });
    } catch (err) {
      console.error('Update profile error:', err);
      res.status(500).json({ error: 'Could not update profile.' });
    }
  });
}
