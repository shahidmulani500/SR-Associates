import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { and, desc, eq, sql } from 'drizzle-orm';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  createSurveyRequestRecord,
  getOrCreateSqlUser,
  getQuotationsForUid,
  getSurveyProjectsForUid,
  getSurveyRequestsForUid,
  getUserPreferencesByUid,
  recordSqlAudit,
  upsertUserPreferences,
} from './src/db/users.ts';
import { db } from './src/db/index.ts';
import {
  aiConversations,
  aiMessages,
  aiTranslationCache,
  auditLogs,
  surveyRequests,
  users,
} from './src/db/schema.ts';
import {
  checkCsrfOrigin,
  requireSession,
  resolveUserFromRequest,
  type SessionRequest,
} from './src/server/security.ts';
import { emitRealtimeEvent, registerRealtimeRoutes } from './src/server/realtime.ts';
import { registerAuthAndProfileRoutes } from './src/server/routes-auth.ts';
import { registerOperationsRoutes } from './src/server/routes-operations.ts';
import { registerCmsRoutes } from './src/server/routes-cms.ts';
import { getSharedGeminiClient, registerSurveyGptRoutes } from './src/server/surveygpt.ts';
import { ensureOperationalSchema } from './src/db/ensureSchema.ts';
import { generateStatusToken, getWhatsAppRuntimeConfig } from './src/server/whatsapp.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction =
  process.env.NODE_ENV === 'production' ||
  path.basename(__filename) === 'server.mjs';

// ---------------------------------------------------------------------------
// Lightweight Sliding-Window Rate Limiter (per IP)
// ---------------------------------------------------------------------------
const rateBuckets = new Map<string, number[]>();
function checkRateLimit(req: Request, res: Response, next: NextFunction) {
  const ip =
    (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
    req.socket.remoteAddress ||
    'unknown';
  const now = Date.now();
  const windowMs = 60_000;
  const maxRequests = 45;
  const timestamps = (rateBuckets.get(ip) || []).filter((t) => now - t < windowMs);
  if (timestamps.length >= maxRequests) {
    res.status(429).json({
      error: 'Too many requests. Please wait a minute and try again.',
    });
    return;
  }
  timestamps.push(now);
  rateBuckets.set(ip, timestamps);
  next();
}

// Periodically prune stale buckets
setInterval(() => {
  const cutoff = Date.now() - 120_000;
  for (const [key, list] of rateBuckets.entries()) {
    const active = list.filter((t) => t > cutoff);
    if (active.length === 0) rateBuckets.delete(key);
    else rateBuckets.set(key, active);
  }
}, 120_000).unref();

// ---------------------------------------------------------------------------
// Translation Cache + In-Flight Deduplication
// ---------------------------------------------------------------------------
const MAX_TRANSLATION_CACHE = 500;
const translationCache = new Map<string, string>();
const translationInFlight = new Map<string, Promise<string>>();

function cacheGet(key: string): string | undefined {
  const val = translationCache.get(key);
  if (val !== undefined) {
    // Refresh LRU order
    translationCache.delete(key);
    translationCache.set(key, val);
  }
  return val;
}

function cacheSet(key: string, value: string): void {
  if (translationCache.size >= MAX_TRANSLATION_CACHE) {
    const oldest = translationCache.keys().next().value;
    if (oldest) translationCache.delete(oldest);
  }
  translationCache.set(key, value);
}

// Translation cache above is reused across multilingual requests; SurveyGPT engine lives in src/server/surveygpt.ts

async function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  const jsonParser = express.json({ limit: '32mb' });
  app.use((req, res, next) => {
    if (req.path.startsWith('/api/admin/equipment/model/')) {
      next();
      return;
    }
    jsonParser(req, res, next);
  });

  // Baseline security headers (no X-Frame-Options because preview runs inside iframe)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // CSRF origin protection on mutating /api/* routes
  app.use('/api', checkCsrfOrigin);

  // -------------------------------------------------------------------------
  // Health Check (No eager DB probe on startup)
  // -------------------------------------------------------------------------
  app.get('/api/health', (_req, res) => {
    const waCfg = getWhatsAppRuntimeConfig();
    res.json({
      ok: true,
      service: 'sr-associates-platform',
      aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      dbConfigured: Boolean(process.env.SQL_HOST),
      mapsConfigured: Boolean(process.env.VITE_GOOGLE_MAPS_API_KEY?.trim()),
      pushConfigured: Boolean(process.env.VAPID_PUBLIC_KEY?.trim() && process.env.VAPID_PRIVATE_KEY?.trim()),
      whatsappConfigured: waCfg.configured,
      timestamp: new Date().toISOString(),
    });
  });

  // Mount Auth/Profile, Operations, Real-Time SSE/Push, and Website CMS/GIS/Document Routes
  registerAuthAndProfileRoutes(app);
  registerOperationsRoutes(app);
  registerRealtimeRoutes(app);
  registerCmsRoutes(app, checkRateLimit);

  // Public Website Quote Request Intake (stores cleanly into PostgreSQL + notifies admins)
  app.post('/api/public/enquiries', checkRateLimit, async (req: Request, res: Response) => {
    try {
      await ensureOperationalSchema();
      const b = req.body as Record<string, unknown>;
      if (typeof b.honeypot === 'string' && b.honeypot.trim().length > 0) {
        res.status(200).json({ ok: true, referenceId: 'FILTERED' });
        return;
      }
      const clientName = String(b.name || b.clientName || '').trim().slice(0, 120);
      const phone = String(b.phone || '').trim().slice(0, 30);
      const email = typeof b.email === 'string' ? b.email.trim().toLowerCase().slice(0, 160) : '';
      const surveyType = String(b.surveyType || 'Boundary & Land Measurement').trim().slice(0, 120);
      const location = String(b.location || '').trim().slice(0, 240);

      if (!clientName || !phone || !location) {
        res.status(400).json({ error: 'Name, mobile number, and site location are required.' });
        return;
      }

      const sessionUser = await resolveUserFromRequest(req as SessionRequest).catch(() => null);
      let targetUserId = sessionUser?.id ?? null;

      if (!targetUserId) {
        const cleanDigits = phone.replace(/\D/g, '').slice(-10) || crypto.randomBytes(4).toString('hex');
        const guestUid = `guest_${cleanDigits}`;
        const guestEmail = email || `${guestUid}@guest.srassociates.local`;
        const existing = await db.select().from(users).where(eq(users.uid, guestUid)).limit(1);
        if (existing.length > 0) {
          targetUserId = existing[0].id;
        } else {
          const insertedUser = await db
            .insert(users)
            .values({
              uid: guestUid,
              email: guestEmail,
              displayName: clientName,
              phone,
              role: 'client',
              authProvider: 'guest',
              emailVerified: false,
            })
            .onConflictDoNothing({ target: users.uid })
            .returning();
          if (insertedUser.length > 0) {
            targetUserId = insertedUser[0].id;
          } else {
            const byUid = await db.select().from(users).where(eq(users.uid, guestUid)).limit(1);
            targetUserId = byUid[0]?.id ?? null;
          }
        }
      }

      if (!targetUserId) {
        res.status(500).json({ error: 'Could not associate guest client record.' });
        return;
      }

      const cityDistrict = typeof b.cityDistrict === 'string' ? b.cityDistrict.trim().slice(0, 120) : '';
      const preferredContact = typeof b.preferredContact === 'string' ? b.preferredContact.trim().slice(0, 60) : '';
      const propertyType = typeof b.propertyType === 'string' ? b.propertyType.trim().slice(0, 100) : '';
      const plotOrSurveyNumber = typeof b.plotOrSurveyNumber === 'string' ? b.plotOrSurveyNumber.trim().slice(0, 120) : '';
      const additionalRequirements = typeof b.additionalRequirements === 'string' ? b.additionalRequirements.trim().slice(0, 1500) : '';
      const idempotencyKey = typeof b.idempotencyKey === 'string' ? b.idempotencyKey.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) : '';
      const attachmentsMeta = Array.isArray(b.attachments)
        ? b.attachments
            .slice(0, 6)
            .map((a) => {
              const item = a as Record<string, unknown>;
              return {
                name: String(item.name || 'file').slice(0, 160),
                sizeBytes: Number(item.sizeBytes) || 0,
                mimeType: String(item.mimeType || '').slice(0, 80),
                ...(typeof item.storagePath === 'string' ? { storagePath: item.storagePath.slice(0, 360) } : {}),
              };
            })
        : [];

      // Prevent duplicate submissions when same idempotencyKey is retried
      if (idempotencyKey && targetUserId) {
        const recent = await db
          .select()
          .from(surveyRequests)
          .where(eq(surveyRequests.userId, targetUserId))
          .orderBy(desc(surveyRequests.createdAt))
          .limit(10);
        const dup = recent.find((row) => {
          if (!row.attachmentsJson) return false;
          try {
            const meta = JSON.parse(row.attachmentsJson) as { idempotencyKey?: string };
            return meta.idempotencyKey === idempotencyKey;
          } catch {
            return false;
          }
        });
        if (dup) {
          res.status(200).json({
            ok: true,
            duplicate: true,
            id: dup.id,
            referenceId: dup.referenceId,
            submittedAt: dup.createdAt.toISOString(),
            status: dup.status,
            decisionStatus: dup.decisionStatus,
            whatsappStatus: dup.whatsappStatus,
          });
          return;
        }
      }

      const year = new Date().getFullYear();
      const tempRef = `SR-${year}-T${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const { token: statusToken, hash: statusTokenHash } = generateStatusToken();
      const waCfg = getWhatsAppRuntimeConfig();
      const initialWhatsappStatus = waCfg.configured ? 'pending' : 'not_configured';

      const structuredMeta = JSON.stringify({
        idempotencyKey: idempotencyKey || undefined,
        cityDistrict: cityDistrict || undefined,
        preferredContact: preferredContact || undefined,
        propertyType: propertyType || undefined,
        plotOrSurveyNumber: plotOrSurveyNumber || undefined,
        additionalRequirements: additionalRequirements || undefined,
        attachments: attachmentsMeta.length > 0 ? attachmentsMeta : undefined,
        archived: false,
      });

      const created = await db
        .insert(surveyRequests)
        .values({
          referenceId: tempRef,
          userId: targetUserId,
          clientName,
          phone,
          email: email || null,
          surveyType,
          location,
          lat: typeof b.lat === 'number' && Number.isFinite(b.lat) ? b.lat : null,
          lng: typeof b.lng === 'number' && Number.isFinite(b.lng) ? b.lng : null,
          areaValue: typeof b.areaValue === 'string' ? b.areaValue.slice(0, 40) : null,
          areaUnit: typeof b.areaUnit === 'string' ? b.areaUnit.slice(0, 30) : null,
          preferredDate: typeof b.preferredDate === 'string' ? b.preferredDate.slice(0, 40) : null,
          urgency: ['normal', 'priority', 'urgent'].includes(String(b.urgency)) ? String(b.urgency) : 'normal',
          propertyDesc: (typeof b.propertyDesc === 'string' ? b.propertyDesc.slice(0, 800) : '') || (propertyType || null),
          requiredWork: (typeof b.requiredWork === 'string' ? b.requiredWork.slice(0, 800) : '') || (additionalRequirements || null),
          attachmentsJson: structuredMeta,
          notes: typeof b.notes === 'string' ? b.notes.slice(0, 2000) : null,
          status: 'new_request',
          statusTokenHash,
          decisionStatus: 'pending',
          whatsappStatus: initialWhatsappStatus,
        })
        .returning();

      const referenceId = `SR-${year}-${String(created[0].id).padStart(4, '0')}`;
      await db
        .update(surveyRequests)
        .set({ referenceId })
        .where(eq(surveyRequests.id, created[0].id));

      emitRealtimeEvent(
        'request:created',
        {
          id: created[0].id,
          referenceId,
          surveyType,
          location,
          clientName,
          decisionStatus: 'pending',
          whatsappStatus: initialWhatsappStatus,
        },
        { privilegedOnly: true }
      );
      await db.insert(auditLogs).values({
        actorUid: sessionUser?.uid || `guest:${phone}`,
        actorEmail: email || null,
        action: 'PUBLIC_QUOTATION_REQUEST',
        entityType: 'survey_requests',
        entityId: referenceId,
        details: `${surveyType} at ${location}`,
      });

      res.status(201).json({
        ok: true,
        id: created[0].id,
        referenceId,
        statusToken,
        submittedAt: created[0].createdAt.toISOString(),
        status: 'new_request',
        decisionStatus: 'pending',
        whatsappStatus: initialWhatsappStatus,
        whatsappConfigured: waCfg.configured,
      });
    } catch (err) {
      console.error('Public enquiry error:', err);
      res.status(500).json({ error: 'Could not save enquiry to database.' });
    }
  });

  // -------------------------------------------------------------------------
  // SurveyGPT Authenticated Conversations History
  // -------------------------------------------------------------------------
  app.get('/api/ai/conversations', requireSession, async (req: SessionRequest, res: Response) => {
    try {
      const list = await db
        .select()
        .from(aiConversations)
        .where(eq(aiConversations.ownerUid, req.sqlUser!.uid))
        .orderBy(desc(aiConversations.updatedAt))
        .limit(40);
      res.json({ conversations: list });
    } catch (err) {
      console.error('Load AI conversations error:', err);
      res.status(500).json({ error: 'Could not load AI conversations.' });
    }
  });

  app.post('/api/ai/conversations', requireSession, async (req: SessionRequest, res: Response) => {
    try {
      const b = req.body as { title?: string; activeAgent?: string };
      const inserted = await db
        .insert(aiConversations)
        .values({
          userId: req.sqlUser!.id,
          ownerUid: req.sqlUser!.uid,
          title: (b.title || 'New SurveyGPT Consultation').slice(0, 120),
          activeAgent: (b.activeAgent || 'orchestrator').slice(0, 40),
        })
        .returning();
      res.status(201).json({ conversation: inserted[0] });
    } catch (err) {
      console.error('Create AI conversation error:', err);
      res.status(500).json({ error: 'Could not create conversation.' });
    }
  });

  app.get('/api/ai/conversations/:id/messages', requireSession, async (req: SessionRequest, res: Response) => {
    const convId = Number(req.params.id);
    if (!Number.isFinite(convId)) {
      res.status(400).json({ error: 'Invalid conversation ID.' });
      return;
    }
    const conv = await db
      .select()
      .from(aiConversations)
      .where(and(eq(aiConversations.id, convId), eq(aiConversations.ownerUid, req.sqlUser!.uid)))
      .limit(1);
    if (conv.length === 0) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    const msgs = await db
      .select()
      .from(aiMessages)
      .where(eq(aiMessages.conversationId, convId))
      .orderBy(aiMessages.id);
    res.json({ conversation: conv[0], messages: msgs });
  });

  // Mount modular SurveyGPT multi-agent engine + SSE streaming routes
  registerSurveyGptRoutes(app, checkRateLimit);

  // -------------------------------------------------------------------------
  // Fast Cached Multilingual Translation (Memory LRU + PostgreSQL + In-Flight Dedup)
  // -------------------------------------------------------------------------
  const handleTranslate = async (req: Request, res: Response) => {
    const body = req.body as { text?: string; targetLang?: string; messageId?: number };
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    const targetLang =
      body.targetLang && ['en', 'hi', 'mr'].includes(body.targetLang) ? body.targetLang : '';

    if (!text || text.length > 14000 || !targetLang) {
      res.status(400).json({ error: 'Valid text and targetLang (en, hi, mr) are required.' });
      return;
    }

    const hashKey = crypto
      .createHash('sha256')
      .update(`${targetLang}::${text}`)
      .digest('hex');

    const cached = cacheGet(hashKey);
    if (cached) {
      res.json({ translatedText: cached, cached: true, source: 'memory', targetLang });
      return;
    }

    // Check Cloud SQL persistent translation cache before hitting Gemini
    try {
      const dbHit = await db
        .select()
        .from(aiTranslationCache)
        .where(eq(aiTranslationCache.hashKey, hashKey))
        .limit(1);
      if (dbHit.length > 0) {
        cacheSet(hashKey, dbHit[0].translatedText);
        void db
          .update(aiTranslationCache)
          .set({ hitCount: sql`${aiTranslationCache.hitCount} + 1`, updatedAt: new Date() })
          .where(eq(aiTranslationCache.id, dbHit[0].id))
          .catch(() => undefined);
        res.json({ translatedText: dbHit[0].translatedText, cached: true, source: 'database', targetLang });
        return;
      }
    } catch {
      // Fall through cleanly if DB unavailable
    }

    const ai = getSharedGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Translation service requires GEMINI_API_KEY in server secrets.',
      });
      return;
    }

    // Deduplicate concurrent identical requests
    let pending = translationInFlight.get(hashKey);
    if (!pending) {
      const langNames: Record<string, string> = {
        en: 'English',
        hi: 'Hindi (हिन्दी)',
        mr: 'Marathi (मराठी)',
      };

      pending = (async () => {
        const result = await ai.interactions.create({
          model: 'gemini-3.5-flash-lite',
          store: false,
          generation_config: { thinking_level: 'minimal' },
          system_instruction: `Translate the provided text strictly into ${langNames[targetLang]}. Do NOT answer questions, do NOT add extra commentary, and do NOT regenerate content. Preserve ALL numbers, coordinates, phone numbers, dates, project IDs (like SR-...), URLs, email addresses, and technical surveying terms (Total Station, GNSS/RTK, Trimble GPS R12i, Leica TS10, Auto Level, GeoJSON, KML, KMZ, BS/IS/FS/HI/RL, 7/12, TILR, CAD/DXF) verbatim. Preserve markdown structure and line breaks.`,
          input: text,
        });
        const out = (result.output_text || '').trim();
        if (!out) throw new Error('Empty translation returned.');
        cacheSet(hashKey, out);
        void db
          .insert(aiTranslationCache)
          .values({
            hashKey,
            targetLang,
            sourceTextPreview: text.slice(0, 120),
            translatedText: out,
          })
          .onConflictDoNothing({ target: aiTranslationCache.hashKey })
          .catch(() => undefined);
        return out;
      })();

      translationInFlight.set(hashKey, pending);
      pending.finally(() => translationInFlight.delete(hashKey));
    }

    try {
      const translatedText = await pending;
      if (typeof body.messageId === 'number') {
        const fieldPatch =
          targetLang === 'hi'
            ? { translationHi: translatedText }
            : targetLang === 'mr'
            ? { translationMr: translatedText }
            : { translationEn: translatedText };
        void db.update(aiMessages).set(fieldPatch).where(eq(aiMessages.id, body.messageId)).catch(() => undefined);
      }
      res.json({ translatedText, cached: false, targetLang });
    } catch (err) {
      res.status(502).json({
        error: `Translation failed: ${err instanceof Error ? err.message : 'network error'}`,
      });
    }
  };

  app.post('/api/translate', checkRateLimit, handleTranslate);
  app.post('/api/ai/translate', checkRateLimit, handleTranslate);
  app.post('/api/ai/chat/translate', checkRateLimit, handleTranslate);

  // Batch translation endpoint for automatic dynamic CMS/DB content translation
  app.post('/api/ai/translate-batch', checkRateLimit, async (req: Request, res: Response) => {
    const body = (req.body || {}) as { texts?: unknown; targetLang?: unknown };
    const rawTarget = String(body.targetLang || '').toLowerCase();
    if (!['en', 'hi', 'mr'].includes(rawTarget)) {
      res.status(400).json({ error: 'targetLang must be en, hi, or mr.' });
      return;
    }
    const targetLang = rawTarget as 'en' | 'hi' | 'mr';
    const rawList = Array.isArray(body.texts) ? body.texts : [];
    const cleaned = Array.from(
      new Set(
        rawList
          .map((item) => (typeof item === 'string' ? item.trim().slice(0, 1200) : ''))
          .filter((s) => s.length > 0)
      )
    ).slice(0, 35);

    if (cleaned.length === 0) {
      res.json({ translations: {}, targetLang });
      return;
    }

    if (targetLang === 'en') {
      const identity: Record<string, string> = {};
      cleaned.forEach((s) => {
        identity[s] = s;
      });
      res.json({ translations: identity, targetLang });
      return;
    }

    const translations: Record<string, string> = {};
    const missing: Array<{ text: string; hashKey: string }> = [];

    for (const text of cleaned) {
      const hashKey = crypto
        .createHash('sha256')
        .update(`${targetLang}::${text}`)
        .digest('hex')
        .slice(0, 40);
      const mem = cacheGet(hashKey);
      if (mem) {
        translations[text] = mem;
      } else {
        missing.push({ text, hashKey });
      }
    }

    if (missing.length > 0) {
      try {
        const dbRows = await Promise.all(
          missing.map(async (m) => {
            const found = await db
              .select({ translatedText: aiTranslationCache.translatedText })
              .from(aiTranslationCache)
              .where(eq(aiTranslationCache.hashKey, m.hashKey))
              .limit(1);
            return found[0]?.translatedText ? { ...m, value: found[0].translatedText } : null;
          })
        );
        for (const hit of dbRows) {
          if (hit) {
            cacheSet(hit.hashKey, hit.value);
            translations[hit.text] = hit.value;
          }
        }
      } catch {
        // Proceed with AI translation if SQL lookup fails transiently
      }
    }

    const unresolved = missing.filter((m) => !translations[m.text]);
    if (unresolved.length === 0) {
      res.json({ translations, targetLang, cached: true });
      return;
    }

    const ai = getSharedGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Translation service is not configured on the server.',
        translations,
      });
      return;
    }

    const langNames: Record<string, string> = {
      hi: 'Hindi (हिन्दी)',
      mr: 'Marathi (मराठी)',
    };

    try {
      const inputJson = JSON.stringify(unresolved.map((u) => u.text));
      const result = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        store: false,
        generation_config: { thinking_level: 'minimal' },
        system_instruction: `You are a strict JSON array translator. Translate every string in the provided JSON array into ${langNames[targetLang]}. Return ONLY a valid JSON array of strings of the EXACT same length and order, with NO markdown code fences or commentary. Preserve ALL numbers, coordinates, dates, phone numbers, URLs, emails, project codes (SR-...), and surveying brand/technical terms (Leica TS10, Trimble R12i, SOKKIA, GNSS, DGPS, RTK, Total Station, Auto Level, CAD, DXF, GIS, KML, 7/12, TILR) verbatim.`,
        input: inputJson,
      });
      const rawOut = (result.output_text || '')
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/```\s*$/i, '')
        .trim();
      const parsed = JSON.parse(rawOut) as unknown;
      if (Array.isArray(parsed) && parsed.length === unresolved.length) {
        unresolved.forEach((entry, i) => {
          const val = typeof parsed[i] === 'string' && parsed[i].trim() ? parsed[i].trim() : entry.text;
          translations[entry.text] = val;
          cacheSet(entry.hashKey, val);
          void db
            .insert(aiTranslationCache)
            .values({
              hashKey: entry.hashKey,
              targetLang,
              sourceTextPreview: entry.text.slice(0, 120),
              translatedText: val,
            })
            .onConflictDoNothing({ target: aiTranslationCache.hashKey })
            .catch(() => undefined);
        });
      }
      res.json({ translations, targetLang, cached: false });
    } catch (err) {
      res.status(502).json({
        error: `Batch translation failed: ${err instanceof Error ? err.message : 'network error'}`,
        translations,
      });
    }
  });

  // -------------------------------------------------------------------------
  // Cloud SQL (PostgreSQL) Authenticated API Routes
  // Lazy pooling: no eager DB probe on startup; every route verifies ID token.
  // -------------------------------------------------------------------------
  const PRIVILEGED_ROLES = new Set(['super_admin', 'admin', 'staff', 'surveyor']);

  app.get('/api/sql/me', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const user = await getOrCreateSqlUser(
        uid,
        email,
        typeof req.user!.name === 'string' ? req.user!.name : null,
        Boolean(req.user!.email_verified)
      );
      const preferences = await getUserPreferencesByUid(uid);
      res.json({ user, preferences });
    } catch (error: unknown) {
      console.error('Failed to sync SQL user profile:', error);
      const message = error instanceof Error ? error.message : 'Database request failed.';
      res.status(500).json({ error: message });
    }
  });

  app.put('/api/sql/preferences', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const user = await getOrCreateSqlUser(
        uid,
        email,
        typeof req.user!.name === 'string' ? req.user!.name : null,
        Boolean(req.user!.email_verified)
      );

      const body = req.body as Record<string, unknown>;
      const allowedLangs = new Set(['en', 'mr', 'hi']);
      const prefs = await upsertUserPreferences(user.id, {
        language: typeof body.language === 'string' && allowedLangs.has(body.language) ? body.language : undefined,
        defaultAreaUnit:
          typeof body.defaultAreaUnit === 'string' ? body.defaultAreaUnit.slice(0, 30) : undefined,
        notificationsEnabled:
          typeof body.notificationsEnabled === 'boolean' ? body.notificationsEnabled : undefined,
        pushEnabled: typeof body.pushEnabled === 'boolean' ? body.pushEnabled : undefined,
        soundEnabled: typeof body.soundEnabled === 'boolean' ? body.soundEnabled : undefined,
        swipeEnabled: typeof body.swipeEnabled === 'boolean' ? body.swipeEnabled : undefined,
        compactDashboard:
          typeof body.compactDashboard === 'boolean' ? body.compactDashboard : undefined,
      });

      res.json({ preferences: prefs });
    } catch (error: unknown) {
      console.error('Failed to update SQL preferences:', error);
      const message = error instanceof Error ? error.message : 'Database request failed.';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/sql/overview', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const user = await getOrCreateSqlUser(
        uid,
        email,
        typeof req.user!.name === 'string' ? req.user!.name : null,
        Boolean(req.user!.email_verified)
      );
      const isPrivileged = PRIVILEGED_ROLES.has(user.role);
      const [requests, projects, quotes] = await Promise.all([
        getSurveyRequestsForUid(uid, isPrivileged),
        getSurveyProjectsForUid(uid, isPrivileged),
        getQuotationsForUid(uid, isPrivileged),
      ]);
      res.json({
        user: { id: user.id, uid: user.uid, email: user.email, role: user.role },
        requests,
        projects,
        quotations: quotes,
      });
    } catch (error: unknown) {
      console.error('Failed to load SQL overview:', error);
      const message = error instanceof Error ? error.message : 'Database request failed.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/sql/requests', requireAuth, checkRateLimit, async (req: AuthRequest, res: Response) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const user = await getOrCreateSqlUser(
        uid,
        email,
        typeof req.user!.name === 'string' ? req.user!.name : null,
        Boolean(req.user!.email_verified)
      );

      const body = req.body as Record<string, unknown>;
      const clientName = typeof body.clientName === 'string' ? body.clientName.trim().slice(0, 120) : '';
      const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 30) : '';
      const surveyType = typeof body.surveyType === 'string' ? body.surveyType.trim().slice(0, 100) : '';
      const location = typeof body.location === 'string' ? body.location.trim().slice(0, 240) : '';

      if (!clientName || !phone || !surveyType || !location) {
        res.status(400).json({ error: 'clientName, phone, surveyType, and location are required.' });
        return;
      }

      const referenceId =
        typeof body.referenceId === 'string' && body.referenceId.trim()
          ? body.referenceId.trim().slice(0, 40)
          : `SR-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

      const record = await createSurveyRequestRecord({
        referenceId,
        userId: user.id,
        clientName,
        phone,
        email: typeof body.email === 'string' ? body.email.trim().slice(0, 160) : email || null,
        surveyType,
        location,
        lat: typeof body.lat === 'number' && Number.isFinite(body.lat) ? body.lat : null,
        lng: typeof body.lng === 'number' && Number.isFinite(body.lng) ? body.lng : null,
        areaValue: typeof body.areaValue === 'string' ? body.areaValue.slice(0, 40) : null,
        areaUnit: typeof body.areaUnit === 'string' ? body.areaUnit.slice(0, 30) : null,
        preferredDate: typeof body.preferredDate === 'string' ? body.preferredDate.slice(0, 30) : null,
        notes: typeof body.notes === 'string' ? body.notes.slice(0, 2000) : null,
      });

      await recordSqlAudit({
        actorUid: uid,
        actorEmail: email || null,
        action: 'CREATE_SURVEY_REQUEST',
        entityType: 'survey_requests',
        entityId: referenceId,
        details: `Created survey request (${surveyType}) for ${location}`,
      });

      res.status(201).json({ request: record });
    } catch (error: unknown) {
      console.error('Failed to create SQL survey request:', error);
      const message = error instanceof Error ? error.message : 'Database request failed.';
      res.status(500).json({ error: message });
    }
  });

  // -------------------------------------------------------------------------
  // Vite Dev Middleware OR Static Production Serving
  // -------------------------------------------------------------------------
  if (!isProduction) {
    // HMR is disabled in this environment; serve Vite client helpers without opening a WebSocket
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(`
const sheetsMap = new Map();
const cspNonce = "document" in globalThis ? document.querySelector("meta[property=csp-nonce]")?.nonce : void 0;
let lastInsertedStyle;
function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    if (cspNonce) style.setAttribute("nonce", cspNonce);
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = void 0; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement("afterend", style);
    }
    lastInsertedStyle = style;
  } else {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
function injectQuery(url) { return url; }
class ErrorOverlay extends HTMLElement {}
export { ErrorOverlay, createHotContext, injectQuery, removeStyle, updateStyle };
`);
    });

    // Seamlessly map legacy or cached .png requests to high-efficiency .webp assets
    app.get('/assets/aistudio/:file.png', (req, res, next) => {
      const baseName = req.params.file;
      const webpName = `${baseName}.webp`;
      const pubPath = path.resolve(process.cwd(), 'public/assets/aistudio', webpName);
      const distPath = path.resolve(process.cwd(), 'dist/assets/aistudio', webpName);
      if (fs.existsSync(distPath)) {
        return res.sendFile(distPath);
      }
      if (fs.existsSync(pubPath)) {
        return res.sendFile(pubPath);
      }
      next();
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, host: '0.0.0.0', port: PORT, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, '..', 'dist');
    const altDistDir = path.resolve(process.cwd(), 'dist');
    const staticRoot = fs.existsSync(distDir) ? distDir : altDistDir;
    const indexHtmlPath = path.join(staticRoot, 'index.html');
    if (!fs.existsSync(indexHtmlPath)) {
      throw new Error(`Production build not found at ${indexHtmlPath}. Run "npm run build" first.`);
    }

    // Seamlessly map legacy or cached .png requests to high-efficiency .webp assets in production
    app.get('/assets/aistudio/:file.png', (req, res, next) => {
      const baseName = req.params.file;
      const webpName = `${baseName}.webp`;
      const distPath = path.resolve(staticRoot, 'assets/aistudio', webpName);
      if (fs.existsSync(distPath)) {
        return res.sendFile(distPath);
      }
      next();
    });

    app.use(
      express.static(staticRoot, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache');
          } else if (path.basename(filePath) === 'sw.js') {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        },
      })
    );
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        next();
        return;
      }
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      res.sendFile(indexHtmlPath);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`S.R. Associates server listening on http://0.0.0.0:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
