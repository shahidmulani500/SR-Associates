import type { Express, Response } from 'express';
import * as webpushNs from 'web-push';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { notifications, pushSubscriptions, users } from '../db/schema.ts';
import {
  requireSession,
  signHmacPayload,
  verifyHmacPayload,
  type SessionRequest,
} from './security.ts';

const webpush = (webpushNs as unknown as { default?: typeof webpushNs }).default ?? webpushNs;

interface SseClient {
  id: string;
  uid: string;
  role: string;
  res: Response;
}

export interface RealtimeEvent {
  seq: number;
  type: string;
  targetUid?: string | null; // null/undefined = privileged broadcast or system
  privilegedOnly?: boolean;
  payload: Record<string, unknown>;
  createdAt: string;
}

const clients = new Map<string, SseClient>();
const eventBuffer: RealtimeEvent[] = [];
let eventSeq = 1;

// Configure Web Push ONLY if valid VAPID env keys are provided in secrets
let pushConfigured = false;
const vapidPublicKey = process.env.VAPID_PUBLIC_KEY?.trim() || '';
const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY?.trim() || '';
const vapidSubject = process.env.VAPID_SUBJECT?.trim() || 'mailto:srassociatesdaund@gmail.com';

if (vapidPublicKey && vapidPrivateKey) {
  try {
    webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);
    pushConfigured = true;
  } catch (err) {
    console.warn('Invalid VAPID keys configured, background web-push disabled:', err);
  }
}

export function isWebPushConfigured(): boolean {
  return pushConfigured;
}

export function getVapidPublicKey(): string {
  return vapidPublicKey;
}

export function emitRealtimeEvent(
  type: string,
  payload: Record<string, unknown>,
  options?: { targetUid?: string | null; privilegedOnly?: boolean }
): RealtimeEvent {
  const ev: RealtimeEvent = {
    seq: eventSeq++,
    type,
    targetUid: options?.targetUid ?? null,
    privilegedOnly: options?.privilegedOnly ?? false,
    payload,
    createdAt: new Date().toISOString(),
  };

  eventBuffer.push(ev);
  if (eventBuffer.length > 150) {
    eventBuffer.splice(0, eventBuffer.length - 150);
  }

  const serialized = `id: ${ev.seq}\nevent: ${ev.type}\ndata: ${JSON.stringify(ev)}\n\n`;
  for (const client of clients.values()) {
    const isPriv = ['super_admin', 'admin', 'project_manager', 'staff', 'surveyor'].includes(client.role);
    if (ev.targetUid) {
      if (client.uid !== ev.targetUid && !isPriv) continue;
    } else if (ev.privilegedOnly && !isPriv) {
      continue;
    }
    try {
      client.res.write(serialized);
    } catch {
      clients.delete(client.id);
    }
  }
  return ev;
}

export async function createNotificationAndPush(input: {
  recipientUid: string;
  dedupeKey?: string;
  type: string;
  title: string;
  message: string;
  link?: string;
}): Promise<void> {
  try {
    await db
      .insert(notifications)
      .values({
        recipientUid: input.recipientUid,
        dedupeKey: input.dedupeKey || `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        type: input.type,
        title: input.title.slice(0, 160),
        message: input.message.slice(0, 600),
        link: (input.link || '/portal').slice(0, 200),
        read: false,
      })
      .onConflictDoNothing({ target: notifications.dedupeKey });

    emitRealtimeEvent(
      'notification:new',
      {
        recipientUid: input.recipientUid,
        type: input.type,
        title: input.title,
        message: input.message,
        link: input.link || '/portal',
      },
      { targetUid: input.recipientUid }
    );

    if (pushConfigured) {
      const targetUser = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.uid, input.recipientUid))
        .limit(1);
      if (targetUser.length > 0) {
        const subs = await db
          .select()
          .from(pushSubscriptions)
          .where(eq(pushSubscriptions.userId, targetUser[0].id));
        const pushPayload = JSON.stringify({
          title: input.title,
          body: input.message,
          url: input.link || '/portal',
          tag: input.dedupeKey || 'sr-notification',
        });
        for (const sub of subs) {
          try {
            await webpush.sendNotification(
              {
                endpoint: sub.endpoint,
                keys: { p256dh: sub.p256dh, auth: sub.authKey },
              },
              pushPayload
            );
          } catch (err: unknown) {
            const status = (err as { statusCode?: number })?.statusCode;
            if (status === 404 || status === 410) {
              await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, sub.id)).catch(() => undefined);
            }
          }
        }
      }
    }
  } catch (err) {
    console.warn('Notification dispatch error:', err);
  }
}

export function registerRealtimeRoutes(app: Express): void {
  // Short-lived SSE ticket (allows EventSource to authenticate cleanly without putting long-lived tokens in URLs)
  app.get('/api/realtime/ticket', requireSession, (req: SessionRequest, res: Response) => {
    const ticket = signHmacPayload(
      { uid: req.sqlUser!.uid, role: req.sqlUser!.role, purpose: 'sse' },
      60_000
    );
    res.json({ ticket, expiresInSec: 60 });
  });

  // SSE Stream with heartbeat + ticket/cookie auth
  app.get('/api/realtime/stream', async (req: SessionRequest, res: Response) => {
    let uid = '';
    let role = 'client';

    const ticket = typeof req.query.ticket === 'string' ? req.query.ticket : '';
    if (ticket) {
      const verified = verifyHmacPayload<{ uid: string; role: string; purpose: string }>(ticket);
      if (verified && verified.purpose === 'sse') {
        uid = verified.uid;
        role = verified.role;
      }
    }

    if (!uid) {
      // Fallback: cookie/session resolution
      await new Promise<void>((resolve) => {
        void requireSession(req, res, () => {
          if (req.sqlUser) {
            uid = req.sqlUser.uid;
            role = req.sqlUser.role;
          }
          resolve();
        });
      });
      if (!uid) return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const clientId = `${uid}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    clients.set(clientId, { id: clientId, uid, role, res });

    res.write(
      `event: connected\ndata: ${JSON.stringify({ uid, seq: eventSeq - 1, serverTime: new Date().toISOString() })}\n\n`
    );

    const heartbeat = setInterval(() => {
      try {
        res.write(`: heartbeat ${Date.now()}\n\n`);
      } catch {
        clearInterval(heartbeat);
        clients.delete(clientId);
      }
    }, 25_000);

    req.on('close', () => {
      clearInterval(heartbeat);
      clients.delete(clientId);
    });
  });

  // Polling fallback for constrained proxies/firewalls
  app.get('/api/realtime/events', requireSession, (req: SessionRequest, res: Response) => {
    const sinceSeq = Number(req.query.since || 0);
    const uid = req.sqlUser!.uid;
    const isPriv = ['super_admin', 'admin', 'project_manager', 'staff', 'surveyor'].includes(
      req.sqlUser!.role
    );
    const events = eventBuffer.filter((ev) => {
      if (ev.seq <= sinceSeq) return false;
      if (ev.targetUid) return ev.targetUid === uid || isPriv;
      if (ev.privilegedOnly) return isPriv;
      return true;
    });
    res.json({ events, latestSeq: eventSeq - 1 });
  });
}
