import crypto from 'node:crypto';
import type { Express, Request, Response } from 'express';
import { and, desc, eq, inArray, or } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  adminActionLogs,
  aiKnowledgeSources,
  aiUsageLogs,
  appErrorLogs,
  auditLogs,
  businessHours,
  companySettings,
  documentVersions,
  documents,
  equipmentAssignments,
  fieldUpdates,
  gisLayers,
  notifications,
  projectMilestones,
  projectStatusHistory,
  pushSubscriptions,
  quotationApprovals,
  quotationItems,
  quotationRevisions,
  quotations,
  servicePricing,
  siteCoordinates,
  surveyEquipment,
  surveyObservations,
  surveyProjects,
  surveyReports,
  surveyRequests,
  surveySchedules,
  surveyServices,
  systemEvents,
  teamMembers,
  users,
} from '../db/schema.ts';
import {
  ADMIN_ROLES,
  PRIVILEGED_ROLES,
  matchesEnvAdminCredentials,
  requireRole,
  requireSession,
  resolveUserFromRequest,
  signHmacPayload,
  verifyHmacPayload,
  verifyPassword,
  type SessionRequest,
} from './security.ts';
import {
  createNotificationAndPush,
  emitPublicQuotationEvent,
  emitRealtimeEvent,
  getVapidPublicKey,
  isWebPushConfigured,
} from './realtime.ts';
import { adminAuth } from '../lib/firebase-admin.ts';
import { invalidateSurveyGptCache } from './surveygpt.ts';
import { ensureOperationalSchema } from '../db/ensureSchema.ts';
import {
  decodeReceiptJpgBase64,
  getWhatsAppRuntimeConfig,
  normalizeWhatsAppDigits,
  sendQuotationReceiptViaWhatsApp,
  testWhatsAppCloudConnection,
  verifyStatusToken,
} from './whatsapp.ts';

function normalizeDigits(v: string): string {
  return String(v || '').replace(/\D/g, '');
}

function matchesGuestContact(
  storedPhone: string | null | undefined,
  storedEmail: string | null | undefined,
  providedContact: string
): boolean {
  const c = providedContact.trim();
  if (!c) return false;
  if (c.includes('@')) {
    return Boolean(storedEmail && storedEmail.trim().toLowerCase() === c.toLowerCase());
  }
  const cDigits = normalizeDigits(c);
  const sDigits = normalizeDigits(storedPhone || '');
  if (cDigits.length < 6 || sDigits.length < 6) return false;
  return (
    sDigits === cDigits ||
    sDigits.slice(-10) === cDigits.slice(-10) ||
    sDigits.endsWith(cDigits)
  );
}

const guestLookupBuckets = new Map<string, number[]>();
function isGuestLookupRateLimited(req: Request): boolean {
  const ip =
    (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
    req.socket.remoteAddress ||
    'unknown';
  const now = Date.now();
  const list = (guestLookupBuckets.get(ip) || []).filter((t) => now - t < 60_000);
  if (list.length >= 25) return true;
  list.push(now);
  guestLookupBuckets.set(ip, list);
  return false;
}

const WORKFLOW_MILESTONES: Array<{ stepOrder: number; slug: string; title: string }> = [
  { stepOrder: 1, slug: 'request_received', title: '1. Request Received & Logged' },
  { stepOrder: 2, slug: 'admin_reviewed', title: '2. Admin Review & Site Check' },
  { stepOrder: 3, slug: 'quotation_approved', title: '3. Quotation Issued & Approved' },
  { stepOrder: 4, slug: 'visit_scheduled', title: '4. Site Visit Scheduled' },
  { stepOrder: 5, slug: 'team_assigned', title: '5. Surveyor & Equipment Assigned' },
  { stepOrder: 6, slug: 'field_survey', title: '6. Field Survey & Observations' },
  { stepOrder: 7, slug: 'gis_processing', title: '7. CAD & GIS Processing' },
  { stepOrder: 8, slug: 'qc_review', title: '8. Quality Check & Verification' },
  { stepOrder: 9, slug: 'completed', title: '9. Final Delivery & Handover' },
];

export function registerOperationsRoutes(app: Express): void {
  // -------------------------------------------------------------------------
  // Public Business & Service Catalogue (Section 4 & 5)
  // -------------------------------------------------------------------------
  app.get('/api/public/services', async (_req: Request, res: Response) => {
    try {
      const [services, pricing, company, hours, team, equipment] = await Promise.all([
        db.select().from(surveyServices).where(eq(surveyServices.active, true)).orderBy(surveyServices.sortOrder),
        db.select().from(servicePricing).where(eq(servicePricing.active, true)),
        db.select().from(companySettings).where(eq(companySettings.key, 'global')).limit(1),
        db.select().from(businessHours).orderBy(businessHours.dayOfWeek),
        db
          .select({
            id: teamMembers.id,
            name: teamMembers.name,
            roleTitle: teamMembers.roleTitle,
            phone: teamMembers.phone,
            email: teamMembers.email,
            specialization: teamMembers.specialization,
            photoData: teamMembers.photoData,
            photoMime: teamMembers.photoMime,
            shortBio: teamMembers.shortBio,
            qualification: teamMembers.qualification,
            experience: teamMembers.experience,
            expertise: teamMembers.expertise,
            responsibilities: teamMembers.responsibilities,
            detailedBio: teamMembers.detailedBio,
            sortOrder: teamMembers.sortOrder,
          })
          .from(teamMembers)
          .where(eq(teamMembers.active, true))
          .orderBy(teamMembers.sortOrder, teamMembers.id),
        db.select({ id: surveyEquipment.id, code: surveyEquipment.code, name: surveyEquipment.name, model: surveyEquipment.model, category: surveyEquipment.category, status: surveyEquipment.status, notes: surveyEquipment.notes }).from(surveyEquipment),
      ]);
      res.json({
        services,
        pricing,
        company: company[0] ?? null,
        businessHours: hours,
        team,
        equipment,
      });
    } catch (err) {
      console.error('Public services error:', err);
      res.status(500).json({ error: 'Could not load public services.' });
    }
  });

  // Public Team Profiles (single source of truth shared by website & mobile app)
  app.get('/api/public/team', async (_req: Request, res: Response) => {
    try {
      const rows = await db
        .select({
          id: teamMembers.id,
          name: teamMembers.name,
          roleTitle: teamMembers.roleTitle,
          phone: teamMembers.phone,
          email: teamMembers.email,
          specialization: teamMembers.specialization,
          photoData: teamMembers.photoData,
          photoMime: teamMembers.photoMime,
          shortBio: teamMembers.shortBio,
          qualification: teamMembers.qualification,
          experience: teamMembers.experience,
          expertise: teamMembers.expertise,
          responsibilities: teamMembers.responsibilities,
          detailedBio: teamMembers.detailedBio,
          sortOrder: teamMembers.sortOrder,
          updatedAt: teamMembers.updatedAt,
        })
        .from(teamMembers)
        .where(eq(teamMembers.active, true))
        .orderBy(teamMembers.sortOrder, teamMembers.id);
      res.json({ team: rows });
    } catch (err) {
      console.error('Public team error:', err);
      res.status(500).json({ error: 'Could not load team profiles.' });
    }
  });

  app.get('/api/public/team/:id', async (req: Request, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isFinite(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid team member ID.' });
        return;
      }
      const rows = await db
        .select({
          id: teamMembers.id,
          name: teamMembers.name,
          roleTitle: teamMembers.roleTitle,
          phone: teamMembers.phone,
          email: teamMembers.email,
          specialization: teamMembers.specialization,
          photoData: teamMembers.photoData,
          photoMime: teamMembers.photoMime,
          shortBio: teamMembers.shortBio,
          qualification: teamMembers.qualification,
          experience: teamMembers.experience,
          expertise: teamMembers.expertise,
          responsibilities: teamMembers.responsibilities,
          detailedBio: teamMembers.detailedBio,
          sortOrder: teamMembers.sortOrder,
          updatedAt: teamMembers.updatedAt,
        })
        .from(teamMembers)
        .where(and(eq(teamMembers.id, id), eq(teamMembers.active, true)))
        .limit(1);
      if (rows.length === 0) {
        res.status(404).json({ error: 'Team member not found.' });
        return;
      }
      res.json({ member: rows[0] });
    } catch (err) {
      console.error('Public team member error:', err);
      res.status(500).json({ error: 'Could not load team member profile.' });
    }
  });

  // -------------------------------------------------------------------------
  // Public Guest Self-Service Lookup, Quotation Approval & Document Attachment
  // Strictly requires BOTH Reference ID AND matching Phone (last 6-10 digits) or Email
  // -------------------------------------------------------------------------
  app.post('/api/public/lookup', async (req: Request, res: Response) => {
    if (isGuestLookupRateLimited(req)) {
      res.status(429).json({ error: 'Too many lookup attempts. Please wait a minute and try again.' });
      return;
    }
    try {
      const b = req.body as { referenceId?: string; contact?: string };
      const ref = String(b.referenceId || '').trim().toUpperCase();
      const contact = String(b.contact || '').trim();
      if (!ref || !contact || ref.length < 4 || contact.length < 6) {
        res.status(400).json({ error: 'Both Reference ID and registered mobile number or email are required.' });
        return;
      }

      const reqRows = await db
        .select()
        .from(surveyRequests)
        .where(eq(surveyRequests.referenceId, ref))
        .limit(1);

      let matchedRequest = reqRows[0] || null;
      let matchedProject: typeof surveyProjects.$inferSelect | null = null;

      if (!matchedRequest) {
        const projRows = await db.select().from(surveyProjects).where(eq(surveyProjects.code, ref)).limit(1);
        if (projRows.length > 0) {
          matchedProject = projRows[0];
          if (matchedProject.requestId) {
            const linked = await db
              .select()
              .from(surveyRequests)
              .where(eq(surveyRequests.id, matchedProject.requestId))
              .limit(1);
            matchedRequest = linked[0] || null;
          }
        }
      }

      const contactOk = matchedRequest
        ? matchesGuestContact(matchedRequest.phone, matchedRequest.email, contact)
        : matchedProject
        ? matchesGuestContact(null, matchedProject.clientEmail, contact)
        : false;

      if (!contactOk) {
        res.status(404).json({
          error: 'No matching survey record found for that Reference ID and contact details.',
        });
        return;
      }

      if (!matchedProject && matchedRequest) {
        const projs = await db
          .select()
          .from(surveyProjects)
          .where(
            matchedRequest.convertedProjectCode
              ? or(
                  eq(surveyProjects.requestId, matchedRequest.id),
                  eq(surveyProjects.code, matchedRequest.convertedProjectCode)
                )
              : eq(surveyProjects.requestId, matchedRequest.id)
          )
          .limit(1);
        matchedProject = projs[0] || null;
      }

      let milestones: Array<typeof projectMilestones.$inferSelect> = [];
      let updates: Array<typeof fieldUpdates.$inferSelect> = [];
      let layers: Array<typeof gisLayers.$inferSelect> = [];
      let docs: Array<Record<string, unknown>> = [];
      let scheds: Array<typeof surveySchedules.$inferSelect> = [];

      if (matchedProject) {
        const docFilter = matchedRequest
          ? and(
              or(
                eq(documents.projectId, matchedProject.id),
                eq(documents.uploadedByUid, `guest:${matchedRequest.referenceId}`)
              ),
              eq(documents.clientVisible, true)
            )
          : and(eq(documents.projectId, matchedProject.id), eq(documents.clientVisible, true));

        const [ms, upd, lyr, docRows, sch] = await Promise.all([
          db
            .select()
            .from(projectMilestones)
            .where(eq(projectMilestones.projectId, matchedProject.id))
            .orderBy(projectMilestones.stepOrder),
          db
            .select()
            .from(fieldUpdates)
            .where(and(eq(fieldUpdates.projectId, matchedProject.id), eq(fieldUpdates.clientVisible, true)))
            .orderBy(desc(fieldUpdates.createdAt)),
          db
            .select()
            .from(gisLayers)
            .where(and(eq(gisLayers.projectId, matchedProject.id), eq(gisLayers.verified, true)))
            .orderBy(desc(gisLayers.createdAt)),
          db
            .select({
              id: documents.id,
              fileName: documents.fileName,
              folder: documents.folder,
              mimeType: documents.mimeType,
              sizeBytes: documents.sizeBytes,
              version: documents.version,
              verified: documents.verified,
              summary: documents.summary,
              createdAt: documents.createdAt,
            })
            .from(documents)
            .where(docFilter)
            .orderBy(desc(documents.createdAt)),
          db
            .select()
            .from(surveySchedules)
            .where(eq(surveySchedules.projectId, matchedProject.id))
            .orderBy(desc(surveySchedules.visitDate)),
        ]);
        milestones = ms;
        updates = upd;
        layers = lyr;
        docs = docRows;
        scheds = sch;
      } else if (matchedRequest) {
        docs = await db
          .select({
            id: documents.id,
            fileName: documents.fileName,
            folder: documents.folder,
            mimeType: documents.mimeType,
            sizeBytes: documents.sizeBytes,
            version: documents.version,
            verified: documents.verified,
            summary: documents.summary,
            createdAt: documents.createdAt,
          })
          .from(documents)
          .where(
            and(
              eq(documents.uploadedByUid, `guest:${matchedRequest.referenceId}`),
              eq(documents.clientVisible, true)
            )
          )
          .orderBy(desc(documents.createdAt));
      }

      // Fetch linked human-verified/sent quotations safely
      const quoteConds = [
        matchedRequest ? eq(quotations.requestId, matchedRequest.id) : null,
        matchedProject ? eq(quotations.projectId, matchedProject.id) : null,
      ].filter((c): c is NonNullable<typeof c> => Boolean(c));

      const rawQuotes =
        quoteConds.length > 0
          ? await db
              .select()
              .from(quotations)
              .where(quoteConds.length === 1 ? quoteConds[0] : or(...quoteConds))
              .orderBy(desc(quotations.createdAt))
          : [];

      const visibleQuotes = rawQuotes.filter((q) => q.status !== 'draft');

      res.json({
        verified: true,
        request: matchedRequest
          ? {
              id: matchedRequest.id,
              referenceId: matchedRequest.referenceId,
              clientName: matchedRequest.clientName,
              surveyType: matchedRequest.surveyType,
              location: matchedRequest.location,
              lat: matchedRequest.lat,
              lng: matchedRequest.lng,
              areaValue: matchedRequest.areaValue,
              areaUnit: matchedRequest.areaUnit,
              preferredDate: matchedRequest.preferredDate,
              urgency: matchedRequest.urgency,
              status: matchedRequest.status,
              decisionStatus: matchedRequest.decisionStatus,
              decisionReason: matchedRequest.decisionReason,
              decisionAt: matchedRequest.decisionAt,
              decisionByName: matchedRequest.decisionByName,
              whatsappStatus: matchedRequest.whatsappStatus,
              whatsappSentAt: matchedRequest.whatsappSentAt,
              convertedProjectCode: matchedRequest.convertedProjectCode,
              createdAt: matchedRequest.createdAt,
            }
          : null,
        project: matchedProject
          ? {
              id: matchedProject.id,
              code: matchedProject.code,
              title: matchedProject.title,
              surveyType: matchedProject.surveyType,
              location: matchedProject.location,
              lat: matchedProject.lat,
              lng: matchedProject.lng,
              areaText: matchedProject.areaText,
              status: matchedProject.status,
              progressPct: matchedProject.progressPct,
              assignedSurveyorName: matchedProject.assignedSurveyorName,
              assignedEquipment: matchedProject.assignedEquipment,
              scheduledDate: matchedProject.scheduledDate,
              summary: matchedProject.summary,
            }
          : null,
        milestones,
        updates,
        gisLayers: layers,
        documents: docs,
        schedules: scheds,
        quotations: visibleQuotes,
      });
    } catch (err) {
      console.error('Public guest lookup error:', err);
      res.status(500).json({ error: 'Could not look up request status.' });
    }
  });

  app.post('/api/public/quotations/:quoteNumber/respond', async (req: Request, res: Response) => {
    if (isGuestLookupRateLimited(req)) {
      res.status(429).json({ error: 'Too many requests. Please wait a minute.' });
      return;
    }
    try {
      const quoteNumber = String(req.params.quoteNumber || '').trim();
      const b = req.body as {
        contact?: string;
        action?: 'approved' | 'rejected' | 'revision_requested';
        comment?: string;
      };
      const contact = String(b.contact || '').trim();
      const action =
        b.action && ['approved', 'rejected', 'revision_requested'].includes(b.action) ? b.action : null;

      if (!quoteNumber || !contact || !action) {
        res.status(400).json({ error: 'Quotation number, registered contact, and valid action are required.' });
        return;
      }

      const rows = await db.select().from(quotations).where(eq(quotations.quoteNumber, quoteNumber)).limit(1);
      if (rows.length === 0) {
        res.status(404).json({ error: 'Quotation not found.' });
        return;
      }
      const q = rows[0];

      // Verify ownership against linked request or client user record
      let verifiedOwner = false;
      if (q.requestId) {
        const reqRows = await db.select().from(surveyRequests).where(eq(surveyRequests.id, q.requestId)).limit(1);
        if (reqRows[0]) verifiedOwner = matchesGuestContact(reqRows[0].phone, reqRows[0].email, contact);
      }
      if (!verifiedOwner && q.clientUserId) {
        const uRows = await db.select().from(users).where(eq(users.id, q.clientUserId)).limit(1);
        if (uRows[0]) verifiedOwner = matchesGuestContact(uRows[0].phone, uRows[0].email, contact);
      }

      if (!verifiedOwner) {
        res.status(403).json({ error: 'Contact verification failed for this quotation.' });
        return;
      }

      if (!q.humanVerified && action === 'approved') {
        res.status(400).json({ error: 'Quotation must be verified by S.R. Associates before approval.' });
        return;
      }

      await db.transaction(async (tx) => {
        await tx.update(quotations).set({ status: action, updatedAt: new Date() }).where(eq(quotations.id, q.id));
        if (action === 'revision_requested') {
          const prevRevs = await tx
            .select()
            .from(quotationRevisions)
            .where(eq(quotationRevisions.quotationId, q.id));
          await tx.insert(quotationRevisions).values({
            quotationId: q.id,
            versionNumber: prevRevs.length + 1,
            previousTotal: q.totalAmount,
            newTotal: q.totalAmount,
            reason: (b.comment || 'Guest client requested revision').slice(0, 600),
            createdByUid: `guest:${contact.slice(0, 40)}`,
          });
        } else {
          await tx.insert(quotationApprovals).values({
            quotationId: q.id,
            action,
            actorUid: `guest:${contact.slice(0, 40)}`,
            actorName: q.clientName,
            comment: (b.comment || '').slice(0, 600) || null,
          });
        }
      });

      emitRealtimeEvent('quotation:updated', { id: q.id, status: action });
      res.json({ ok: true, status: action });
    } catch (err) {
      console.error('Guest quote response error:', err);
      res.status(500).json({ error: 'Could not update quotation response.' });
    }
  });

  app.post('/api/public/documents/upload', async (req: Request, res: Response) => {
    if (isGuestLookupRateLimited(req)) {
      res.status(429).json({ error: 'Too many uploads. Please wait a minute.' });
      return;
    }
    try {
      const b = req.body as {
        referenceId?: string;
        contact?: string;
        fileName?: string;
        folder?: string;
        mimeType?: string;
        sizeBytes?: number;
        contentData?: string;
      };
      const ref = String(b.referenceId || '').trim().toUpperCase();
      const contact = String(b.contact || '').trim();
      const fileName = String(b.fileName || '').trim().slice(0, 180);
      const mimeType = String(b.mimeType || 'application/octet-stream').trim().slice(0, 120);

      if (!ref || !contact || !fileName) {
        res.status(400).json({ error: 'Reference ID, registered contact, and fileName are required.' });
        return;
      }

      const reqRows = await db.select().from(surveyRequests).where(eq(surveyRequests.referenceId, ref)).limit(1);
      const sr = reqRows[0];
      if (!sr || !matchesGuestContact(sr.phone, sr.email, contact)) {
        res.status(403).json({ error: 'Reference ID and contact verification failed.' });
        return;
      }

      const projRows = await db
        .select()
        .from(surveyProjects)
        .where(eq(surveyProjects.requestId, sr.id))
        .limit(1);

      const contentData =
        typeof b.contentData === 'string' && b.contentData.length <= 1_800_000 ? b.contentData : null;

      const inserted = await db.transaction(async (tx) => {
        const rows = await tx
          .insert(documents)
          .values({
            projectId: projRows[0]?.id ?? null,
            clientUserId: sr.userId,
            uploadedByUid: `guest:${sr.referenceId}`,
            uploadedByName: sr.clientName,
            title: fileName,
            fileName,
            folder: (b.folder || 'land_records').slice(0, 40),
            mimeType,
            sizeBytes: Number(b.sizeBytes) || (contentData ? contentData.length : 0),
            version: 1,
            clientVisible: true,
            verified: false,
            summary: `Uploaded by guest for request ${sr.referenceId}`,
            storageType: contentData ? 'db_inline' : 'metadata_only',
            contentData,
          })
          .returning();
        await tx.insert(documentVersions).values({
          documentId: rows[0].id,
          versionNumber: 1,
          fileName,
          sizeBytes: rows[0].sizeBytes,
          uploadedByName: sr.clientName,
          contentData,
        });
        return rows[0];
      });

      emitRealtimeEvent('document:uploaded', { id: inserted.id, fileName: inserted.fileName });
      res.status(201).json({
        document: {
          id: inserted.id,
          fileName: inserted.fileName,
          folder: inserted.folder,
          mimeType: inserted.mimeType,
          sizeBytes: inserted.sizeBytes,
          version: inserted.version,
          verified: inserted.verified,
        },
      });
    } catch (err) {
      console.error('Guest doc upload error:', err);
      res.status(500).json({ error: 'Could not attach document.' });
    }
  });

  // -------------------------------------------------------------------------
  // Survey Requests (Section 5)
  // -------------------------------------------------------------------------
  app.get('/api/survey-requests', requireSession, async (req: SessionRequest, res: Response) => {
    try {
      await ensureOperationalSchema();
      const isPriv = PRIVILEGED_ROLES.has(req.sqlUser!.role);
      const rows = isPriv
        ? await db.select().from(surveyRequests).orderBy(desc(surveyRequests.createdAt)).limit(120)
        : await db
            .select()
            .from(surveyRequests)
            .where(eq(surveyRequests.userId, req.sqlUser!.id))
            .orderBy(desc(surveyRequests.createdAt))
            .limit(80);
      res.json({ requests: rows });
    } catch (err) {
      console.error('List survey requests error:', err);
      res.status(500).json({ error: 'Could not load survey requests.' });
    }
  });

  app.get('/api/survey-requests/:id', requireSession, async (req: SessionRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Invalid request ID.' });
      return;
    }
    const rows = await db.select().from(surveyRequests).where(eq(surveyRequests.id, id)).limit(1);
    if (rows.length === 0) {
      res.status(404).json({ error: 'Survey request not found.' });
      return;
    }
    if (rows[0].userId !== req.sqlUser!.id && !PRIVILEGED_ROLES.has(req.sqlUser!.role)) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    res.json({ request: rows[0] });
  });

  app.post('/api/survey-requests', requireSession, async (req: SessionRequest, res: Response) => {
    try {
      const b = req.body as Record<string, unknown>;
      const clientName = String(b.clientName || req.sqlUser!.displayName || 'Client').trim().slice(0, 120);
      const phone = String(b.phone || req.sqlUser!.phone || '').trim().slice(0, 30);
      const surveyType = String(b.surveyType || '').trim().slice(0, 120);
      const location = String(b.location || '').trim().slice(0, 240);

      if (!clientName || !phone || !surveyType || !location) {
        res.status(400).json({ error: 'Client name, mobile number, survey type, and site location are required.' });
        return;
      }

      const referenceId =
        typeof b.referenceId === 'string' && b.referenceId.trim()
          ? b.referenceId.trim().slice(0, 40)
          : `SR-REQ-${Date.now().toString().slice(-6)}-${crypto.randomBytes(1).toString('hex').toUpperCase()}`;

      const inserted = await db
        .insert(surveyRequests)
        .values({
          referenceId,
          userId: req.sqlUser!.id,
          clientName,
          phone,
          email: typeof b.email === 'string' ? b.email.trim().slice(0, 160) : req.sqlUser!.email,
          surveyType,
          location,
          lat: typeof b.lat === 'number' && Number.isFinite(b.lat) ? b.lat : null,
          lng: typeof b.lng === 'number' && Number.isFinite(b.lng) ? b.lng : null,
          areaValue: typeof b.areaValue === 'string' ? b.areaValue.trim().slice(0, 40) : null,
          areaUnit: typeof b.areaUnit === 'string' ? b.areaUnit.trim().slice(0, 30) : null,
          preferredDate: typeof b.preferredDate === 'string' ? b.preferredDate.trim().slice(0, 40) : null,
          urgency: ['normal', 'priority', 'urgent'].includes(String(b.urgency)) ? String(b.urgency) : 'normal',
          propertyDesc: typeof b.propertyDesc === 'string' ? b.propertyDesc.trim().slice(0, 800) : null,
          requiredWork: typeof b.requiredWork === 'string' ? b.requiredWork.trim().slice(0, 800) : null,
          notes: typeof b.notes === 'string' ? b.notes.trim().slice(0, 2000) : null,
          status: 'pending',
          isDemo: Boolean(b.isDemo),
        })
        .returning();

      const created = inserted[0];

      await createNotificationAndPush({
        recipientUid: req.sqlUser!.uid,
        dedupeKey: `req_created_${created.id}`,
        type: 'request',
        title: 'Survey Request Received',
        message: `Reference ${referenceId} (${surveyType} — ${location}) is logged.`,
        link: '/portal',
      });

      emitRealtimeEvent(
        'request:created',
        { id: created.id, referenceId, surveyType, location, clientName },
        { privilegedOnly: true }
      );

      await db.insert(auditLogs).values({
        actorUid: req.sqlUser!.uid,
        actorEmail: req.sqlUser!.email,
        action: 'CREATE_SURVEY_REQUEST',
        entityType: 'survey_requests',
        entityId: referenceId,
        details: `${surveyType} at ${location}`,
      });

      res.status(201).json({ request: created });
    } catch (err) {
      console.error('Create request error:', err);
      res.status(500).json({ error: 'Could not save survey request.' });
    }
  });

  app.patch('/api/survey-requests/:id', requireRole(PRIVILEGED_ROLES), async (req: SessionRequest, res: Response) => {
    const id = Number(req.params.id);
    const b = req.body as {
      status?: string;
      notes?: string;
      archived?: boolean;
      internalNotes?: string;
    };
    const allowed = new Set([
      'new_request',
      'under_review',
      'contacted',
      'quotation_prepared',
      'quotation_sent',
      'approved',
      'rejected',
      'completed',
      // legacy statuses preserved for backwards compatibility
      'pending',
      'reviewed',
      'converted',
    ]);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Valid request ID is required.' });
      return;
    }
    if (b.status && !allowed.has(b.status)) {
      res.status(400).json({ error: 'Invalid request status.' });
      return;
    }

    const existingRows = await db.select().from(surveyRequests).where(eq(surveyRequests.id, id)).limit(1);
    if (existingRows.length === 0) {
      res.status(404).json({ error: 'Survey request not found.' });
      return;
    }

    let nextAttachmentsJson = existingRows[0].attachmentsJson;
    if (typeof b.archived === 'boolean' || typeof b.internalNotes === 'string') {
      let parsed: Record<string, unknown> = {};
      if (nextAttachmentsJson) {
        try {
          parsed = JSON.parse(nextAttachmentsJson) as Record<string, unknown>;
        } catch {
          parsed = {};
        }
      }
      if (typeof b.archived === 'boolean') parsed.archived = b.archived;
      if (typeof b.internalNotes === 'string') parsed.internalNotes = b.internalNotes.slice(0, 4000);
      nextAttachmentsJson = JSON.stringify(parsed);
    }

    const nextStatus = b.status || existingRows[0].status;
    const updated = await db
      .update(surveyRequests)
      .set({
        status: nextStatus,
        ...(typeof b.notes === 'string' ? { notes: b.notes.slice(0, 2000) } : {}),
        ...(nextAttachmentsJson !== existingRows[0].attachmentsJson ? { attachmentsJson: nextAttachmentsJson } : {}),
        updatedAt: new Date(),
      })
      .where(eq(surveyRequests.id, id))
      .returning();

    if (b.status) {
      const owner = await db.select().from(users).where(eq(users.id, updated[0].userId)).limit(1);
      if (owner.length > 0) {
        await createNotificationAndPush({
          recipientUid: owner[0].uid,
          dedupeKey: `req_status_${id}_${b.status}_${Date.now()}`,
          type: 'request',
          title: `Quotation Request ${b.status.replace(/_/g, ' ').toUpperCase()}`,
          message: `Your request ${updated[0].referenceId} is now "${b.status.replace(/_/g, ' ')}".`,
          link: '/portal',
        });
      }
    }

    await db.insert(adminActionLogs).values({
      adminUid: req.sqlUser!.uid,
      adminEmail: req.sqlUser!.email,
      action: 'UPDATE_REQUEST_STATUS',
      targetType: 'survey_requests',
      targetId: String(id),
      payloadSummary: `status=${nextStatus}${typeof b.archived === 'boolean' ? `,archived=${b.archived}` : ''}`,
    });

    emitRealtimeEvent('request:updated', {
      id,
      referenceId: updated[0].referenceId,
      status: nextStatus,
      decisionStatus: updated[0].decisionStatus,
      updatedAt: updated[0].updatedAt.toISOString(),
    });
    emitPublicQuotationEvent(updated[0].referenceId, 'request:updated', {
      referenceId: updated[0].referenceId,
      status: nextStatus,
      decisionStatus: updated[0].decisionStatus,
      decisionReason: updated[0].decisionReason,
      decisionAt: updated[0].decisionAt ? updated[0].decisionAt.toISOString() : null,
      decisionByName: updated[0].decisionByName,
      whatsappStatus: updated[0].whatsappStatus,
      whatsappSentAt: updated[0].whatsappSentAt ? updated[0].whatsappSentAt.toISOString() : null,
      updatedAt: updated[0].updatedAt.toISOString(),
    });
    res.json({ request: updated[0] });
  });

  // Token-verified live quotation status polling fallback (returns zero PII / internal notes)
  app.get('/api/public/quotation-status/:referenceId', async (req: Request, res: Response) => {
    if (isGuestLookupRateLimited(req)) {
      res.status(429).json({ error: 'Too many status checks. Please try again shortly.' });
      return;
    }
    try {
      await ensureOperationalSchema();
      const referenceId = String(req.params.referenceId || '').trim().toUpperCase();
      const token = typeof req.query.token === 'string' ? req.query.token.trim() : '';
      const rows = await db
        .select({
          referenceId: surveyRequests.referenceId,
          userId: surveyRequests.userId,
          status: surveyRequests.status,
          statusTokenHash: surveyRequests.statusTokenHash,
          decisionStatus: surveyRequests.decisionStatus,
          decisionReason: surveyRequests.decisionReason,
          decisionAt: surveyRequests.decisionAt,
          decisionByName: surveyRequests.decisionByName,
          whatsappStatus: surveyRequests.whatsappStatus,
          whatsappSentAt: surveyRequests.whatsappSentAt,
          whatsappError: surveyRequests.whatsappError,
          convertedProjectCode: surveyRequests.convertedProjectCode,
          updatedAt: surveyRequests.updatedAt,
        })
        .from(surveyRequests)
        .where(eq(surveyRequests.referenceId, referenceId))
        .limit(1);

      if (rows.length === 0) {
        res.status(404).json({ error: 'Quotation request not found.' });
        return;
      }

      const row = rows[0];
      const sessionUser = await resolveUserFromRequest(req as SessionRequest).catch(() => null);
      const isAuthorizedSession =
        Boolean(sessionUser) &&
        (sessionUser!.id === row.userId || PRIVILEGED_ROLES.has(sessionUser!.role));

      if (!isAuthorizedSession && !verifyStatusToken(token, row.statusTokenHash)) {
        res.status(403).json({ error: 'Invalid or missing status verification token.' });
        return;
      }

      res.json({
        referenceId: row.referenceId,
        status: row.status,
        decisionStatus: row.decisionStatus,
        decisionReason: row.decisionReason,
        decisionAt: row.decisionAt ? row.decisionAt.toISOString() : null,
        decisionByName: row.decisionByName,
        whatsappStatus: row.whatsappStatus,
        whatsappSentAt: row.whatsappSentAt ? row.whatsappSentAt.toISOString() : null,
        whatsappError: row.whatsappError,
        convertedProjectCode: row.convertedProjectCode,
        updatedAt: row.updatedAt.toISOString(),
      });
    } catch (err) {
      console.error('Public quotation status lookup error:', err);
      res.status(500).json({ error: 'Could not read quotation status.' });
    }
  });

  // Automatic client-triggered JPG receipt upload & Meta WhatsApp Business Cloud API dispatch
  app.post('/api/public/quotation-receipt/deliver', async (req: Request, res: Response) => {
    if (isGuestLookupRateLimited(req)) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
      return;
    }
    try {
      await ensureOperationalSchema();
      const b = req.body as {
        referenceId?: string;
        statusToken?: string;
        receiptJpgBase64?: string;
        receiptJpgUrl?: string;
        receiptJpgPath?: string;
      };
      const referenceId = String(b.referenceId || '').trim().toUpperCase();
      const statusToken = String(b.statusToken || '').trim();
      if (!referenceId || !b.receiptJpgBase64) {
        res.status(400).json({ error: 'referenceId and receiptJpgBase64 are required.' });
        return;
      }

      const rows = await db
        .select()
        .from(surveyRequests)
        .where(eq(surveyRequests.referenceId, referenceId))
        .limit(1);
      if (rows.length === 0) {
        res.status(404).json({ error: 'Quotation request not found.' });
        return;
      }
      const row = rows[0];
      const sessionUser = await resolveUserFromRequest(req as SessionRequest).catch(() => null);
      const isAuthorizedSession =
        Boolean(sessionUser) &&
        (sessionUser!.id === row.userId || PRIVILEGED_ROLES.has(sessionUser!.role));

      if (!isAuthorizedSession && !verifyStatusToken(statusToken, row.statusTokenHash)) {
        res.status(403).json({ error: 'Invalid status token for receipt delivery.' });
        return;
      }

      const jpgBuffer = decodeReceiptJpgBase64(b.receiptJpgBase64);
      if (!jpgBuffer) {
        res.status(400).json({ error: 'Invalid JPEG receipt payload (must be a valid JPEG image <= 4.5 MB).' });
        return;
      }

      const receiptJpgUrl =
        typeof b.receiptJpgUrl === 'string' && /^https:\/\//i.test(b.receiptJpgUrl.trim())
          ? b.receiptJpgUrl.trim().slice(0, 1000)
          : row.receiptJpgUrl;
      const receiptJpgPath =
        typeof b.receiptJpgPath === 'string' && b.receiptJpgPath.trim().length <= 400
          ? b.receiptJpgPath.trim()
          : row.receiptJpgPath;

      // Idempotency: do not duplicate-send to WhatsApp if already delivered
      if (row.whatsappStatus === 'sent' && row.whatsappMessageId) {
        res.json({
          ok: true,
          alreadySent: true,
          status: 'sent',
          configured: getWhatsAppRuntimeConfig().configured,
          messageId: row.whatsappMessageId,
          sentAt: row.whatsappSentAt ? row.whatsappSentAt.toISOString() : null,
        });
        return;
      }

      const companyRows = await db
        .select()
        .from(companySettings)
        .where(eq(companySettings.key, 'global'))
        .limit(1);
      const company = companyRows[0];
      const waCfg = getWhatsAppRuntimeConfig();
      const autoSend = company ? company.whatsappAutoSend !== false : true;
      const adminPhoneDigits = normalizeWhatsAppDigits(
        company?.whatsappAdminNumber || waCfg.defaultAdminNumber
      );

      let metaParsed: { plotOrSurveyNumber?: string } = {};
      if (row.attachmentsJson) {
        try {
          metaParsed = JSON.parse(row.attachmentsJson) as { plotOrSurveyNumber?: string };
        } catch {
          metaParsed = {};
        }
      }

      if (!autoSend) {
        await db
          .update(surveyRequests)
          .set({
            receiptJpgUrl: receiptJpgUrl || null,
            receiptJpgPath: receiptJpgPath || null,
            whatsappStatus: 'skipped',
            whatsappError: 'Automatic WhatsApp delivery is disabled in Admin Notification Settings.',
            updatedAt: new Date(),
          })
          .where(eq(surveyRequests.id, row.id));

        res.json({
          ok: false,
          status: 'skipped',
          configured: waCfg.configured,
          error: 'Automatic WhatsApp delivery is turned off in Notification Settings.',
        });
        return;
      }

      const result = await sendQuotationReceiptViaWhatsApp({
        adminPhoneDigits,
        jpgBuffer,
        fileName: `SR-Receipt-${row.referenceId}.jpg`,
        referenceId: row.referenceId,
        clientName: row.clientName,
        clientPhone: row.phone,
        surveyService: row.surveyType,
        location: row.location,
        plotOrSurveyNumber: metaParsed.plotOrSurveyNumber || null,
        landArea: row.areaValue ? `${row.areaValue} ${row.areaUnit || ''}`.trim() : null,
        preferredDate: row.preferredDate || null,
        submittedAtIso: row.createdAt.toISOString(),
      });

      const sentAt = result.ok ? new Date() : row.whatsappSentAt;
      await db
        .update(surveyRequests)
        .set({
          receiptJpgUrl: receiptJpgUrl || null,
          receiptJpgPath: receiptJpgPath || null,
          whatsappStatus: result.status,
          whatsappMessageId: result.messageId || row.whatsappMessageId,
          whatsappError: result.ok ? null : (result.error || 'Delivery failed').slice(0, 500),
          whatsappSentAt: sentAt,
          whatsappAttempts: (row.whatsappAttempts || 0) + 1,
          updatedAt: new Date(),
        })
        .where(eq(surveyRequests.id, row.id));

      emitRealtimeEvent(
        'request:whatsapp',
        {
          id: row.id,
          referenceId: row.referenceId,
          whatsappStatus: result.status,
          whatsappError: result.error || null,
          whatsappSentAt: sentAt ? sentAt.toISOString() : null,
        },
        { privilegedOnly: true }
      );
      emitPublicQuotationEvent(row.referenceId, 'request:whatsapp', {
        referenceId: row.referenceId,
        whatsappStatus: result.status,
        whatsappError: result.ok ? null : result.error || null,
        whatsappSentAt: sentAt ? sentAt.toISOString() : null,
      });

      res.json({
        ok: result.ok,
        status: result.status,
        configured: result.configured,
        messageId: result.messageId || null,
        error: result.error || null,
        sentAt: sentAt ? sentAt.toISOString() : null,
      });
    } catch (err) {
      console.error('Receipt delivery error:', err);
      res.status(500).json({ error: 'Could not deliver receipt.' });
    }
  });

  // Admin Accept Receipt / Reject Receipt explicit decision workflow (simultaneous customer update)
  app.post('/api/admin/requests/:id/decision', requireRole(PRIVILEGED_ROLES), async (req: SessionRequest, res: Response) => {
    try {
      await ensureOperationalSchema();
      const id = Number(req.params.id);
      if (!Number.isFinite(id)) {
        res.status(400).json({ error: 'Valid request ID is required.' });
        return;
      }
      const b = req.body as { decision?: string; reason?: string };
      const decision = b.decision === 'accepted' || b.decision === 'rejected' ? b.decision : null;
      if (!decision) {
        res.status(400).json({ error: 'Decision must be "accepted" or "rejected".' });
        return;
      }
      const reason = typeof b.reason === 'string' ? b.reason.trim().slice(0, 600) : '';
      const existingRows = await db.select().from(surveyRequests).where(eq(surveyRequests.id, id)).limit(1);
      if (existingRows.length === 0) {
        res.status(404).json({ error: 'Quotation request not found.' });
        return;
      }

      const nextStatus = decision === 'accepted' ? 'approved' : 'rejected';
      const now = new Date();
      const actorName = req.sqlUser!.displayName || req.sqlUser!.email || 'S.R. Associates Admin';
      const updated = await db
        .update(surveyRequests)
        .set({
          status: nextStatus,
          decisionStatus: decision,
          decisionReason: reason || null,
          decisionAt: now,
          decisionByUid: req.sqlUser!.uid,
          decisionByName: actorName.slice(0, 120),
          updatedAt: now,
        })
        .where(eq(surveyRequests.id, id))
        .returning();

      const row = updated[0];
      const owner = await db.select().from(users).where(eq(users.id, row.userId)).limit(1);
      if (owner.length > 0) {
        await createNotificationAndPush({
          recipientUid: owner[0].uid,
          dedupeKey: `req_decision_${id}_${decision}_${now.getTime()}`,
          type: 'request',
          title: decision === 'accepted' ? `Receipt Accepted — ${row.referenceId}` : `Receipt Rejected — ${row.referenceId}`,
          message:
            decision === 'accepted'
              ? `Your quotation receipt ${row.referenceId} has been accepted by ${actorName}.${reason ? ` Note: ${reason}` : ''}`
              : `Your quotation request ${row.referenceId} was not accepted.${reason ? ` Reason: ${reason}` : ''}`,
          link: `/portal?ref=${encodeURIComponent(row.referenceId)}`,
        });
      }

      await db.insert(adminActionLogs).values({
        adminUid: req.sqlUser!.uid,
        adminEmail: req.sqlUser!.email,
        action: decision === 'accepted' ? 'ACCEPT_QUOTATION_RECEIPT' : 'REJECT_QUOTATION_RECEIPT',
        targetType: 'survey_requests',
        targetId: String(id),
        payloadSummary: `ref=${row.referenceId}; decision=${decision}${reason ? `; reason=${reason}` : ''}`,
      });

      const decisionPayload = {
        id: row.id,
        referenceId: row.referenceId,
        status: row.status,
        decisionStatus: row.decisionStatus,
        decisionReason: row.decisionReason,
        decisionAt: now.toISOString(),
        decisionByName: row.decisionByName,
        whatsappStatus: row.whatsappStatus,
        whatsappSentAt: row.whatsappSentAt ? row.whatsappSentAt.toISOString() : null,
        updatedAt: now.toISOString(),
      };
      emitRealtimeEvent('request:decision', decisionPayload);
      emitPublicQuotationEvent(row.referenceId, 'request:decision', decisionPayload);

      res.json({ request: row, decision: decisionPayload });
    } catch (err) {
      console.error('Admin decision error:', err);
      res.status(500).json({ error: 'Could not save decision.' });
    }
  });

  // Admin Retry WhatsApp Delivery for a Quotation Receipt
  app.post('/api/admin/requests/:id/whatsapp-retry', requireRole(PRIVILEGED_ROLES), async (req: SessionRequest, res: Response) => {
    try {
      await ensureOperationalSchema();
      const id = Number(req.params.id);
      if (!Number.isFinite(id)) {
        res.status(400).json({ error: 'Valid request ID is required.' });
        return;
      }
      const b = req.body as { receiptJpgBase64?: string };
      const jpgBuffer = b.receiptJpgBase64 ? decodeReceiptJpgBase64(b.receiptJpgBase64) : null;
      if (!jpgBuffer) {
        res.status(400).json({ error: 'Valid JPEG receipt image payload is required to dispatch via WhatsApp.' });
        return;
      }

      const rows = await db.select().from(surveyRequests).where(eq(surveyRequests.id, id)).limit(1);
      if (rows.length === 0) {
        res.status(404).json({ error: 'Quotation request not found.' });
        return;
      }
      const row = rows[0];
      const companyRows = await db
        .select()
        .from(companySettings)
        .where(eq(companySettings.key, 'global'))
        .limit(1);
      const company = companyRows[0];
      const waCfg = getWhatsAppRuntimeConfig();
      const adminPhoneDigits = normalizeWhatsAppDigits(
        company?.whatsappAdminNumber || waCfg.defaultAdminNumber
      );

      let metaParsed: { plotOrSurveyNumber?: string } = {};
      if (row.attachmentsJson) {
        try {
          metaParsed = JSON.parse(row.attachmentsJson) as { plotOrSurveyNumber?: string };
        } catch {
          metaParsed = {};
        }
      }

      const result = await sendQuotationReceiptViaWhatsApp({
        adminPhoneDigits,
        jpgBuffer,
        fileName: `SR-Receipt-${row.referenceId}.jpg`,
        referenceId: row.referenceId,
        clientName: row.clientName,
        clientPhone: row.phone,
        surveyService: row.surveyType,
        location: row.location,
        plotOrSurveyNumber: metaParsed.plotOrSurveyNumber || null,
        landArea: row.areaValue ? `${row.areaValue} ${row.areaUnit || ''}`.trim() : null,
        preferredDate: row.preferredDate || null,
        submittedAtIso: row.createdAt.toISOString(),
      });

      const sentAt = result.ok ? new Date() : row.whatsappSentAt;
      const updated = await db
        .update(surveyRequests)
        .set({
          whatsappStatus: result.status,
          whatsappMessageId: result.messageId || row.whatsappMessageId,
          whatsappError: result.ok ? null : (result.error || 'Delivery failed').slice(0, 500),
          whatsappSentAt: sentAt,
          whatsappAttempts: (row.whatsappAttempts || 0) + 1,
          updatedAt: new Date(),
        })
        .where(eq(surveyRequests.id, row.id))
        .returning();

      await db.insert(adminActionLogs).values({
        adminUid: req.sqlUser!.uid,
        adminEmail: req.sqlUser!.email,
        action: 'RETRY_WHATSAPP_RECEIPT',
        targetType: 'survey_requests',
        targetId: String(id),
        payloadSummary: `ref=${row.referenceId}; status=${result.status}${result.error ? `; err=${result.error.slice(0, 120)}` : ''}`,
      });

      emitRealtimeEvent(
        'request:whatsapp',
        {
          id: row.id,
          referenceId: row.referenceId,
          whatsappStatus: result.status,
          whatsappError: result.error || null,
          whatsappSentAt: sentAt ? sentAt.toISOString() : null,
        },
        { privilegedOnly: true }
      );
      emitPublicQuotationEvent(row.referenceId, 'request:whatsapp', {
        referenceId: row.referenceId,
        whatsappStatus: result.status,
        whatsappError: result.ok ? null : result.error || null,
        whatsappSentAt: sentAt ? sentAt.toISOString() : null,
      });

      res.json({
        ok: result.ok,
        status: result.status,
        configured: result.configured,
        messageId: result.messageId || null,
        error: result.error || null,
        sentAt: sentAt ? sentAt.toISOString() : null,
        request: updated[0],
      });
    } catch (err) {
      console.error('Retry WhatsApp delivery error:', err);
      res.status(500).json({ error: 'Could not retry WhatsApp delivery.' });
    }
  });

  // Convert Request into Project + Seed 9 Workflow Milestones in a single Transaction
  app.post('/api/survey-requests/:id/convert', requireRole(PRIVILEGED_ROLES), async (req: SessionRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Invalid request ID.' });
      return;
    }

    try {
      const result = await db.transaction(async (tx) => {
        const rows = await tx.select().from(surveyRequests).where(eq(surveyRequests.id, id)).limit(1);
        if (rows.length === 0) throw new Error('NOT_FOUND');
        const r = rows[0];
        const code = `SRA-${Date.now().toString().slice(-4)}-${crypto.randomBytes(1).toString('hex').toUpperCase()}`;

        const insertedProj = await tx
          .insert(surveyProjects)
          .values({
            code,
            title: `${r.surveyType} — ${r.location}`.slice(0, 160),
            requestId: r.id,
            clientUserId: r.userId,
            clientName: r.clientName,
            clientEmail: r.email,
            surveyType: r.surveyType,
            location: r.location,
            lat: r.lat,
            lng: r.lng,
            areaText: r.areaValue ? `${r.areaValue} ${r.areaUnit || ''}`.trim() : null,
            status: 'intake',
            progressPct: 12,
            assignedEquipment: 'Trimble GPS R12i / Leica Total Station 16',
            scheduledDate: r.preferredDate,
            summary: r.notes || r.requiredWork || null,
            isDemo: r.isDemo,
          })
          .returning();

        const proj = insertedProj[0];

        await tx
          .update(surveyRequests)
          .set({ status: 'converted', convertedProjectCode: code, updatedAt: new Date() })
          .where(eq(surveyRequests.id, r.id));

        await tx.insert(projectMilestones).values(
          WORKFLOW_MILESTONES.map((m, idx) => ({
            projectId: proj.id,
            stepOrder: m.stepOrder,
            slug: m.slug,
            title: m.title,
            status: idx === 0 ? 'completed' : idx === 1 ? 'in_progress' : 'pending',
            completedAt: idx === 0 ? new Date() : null,
            updatedByUid: req.sqlUser!.uid,
          }))
        );

        await tx.insert(projectStatusHistory).values({
          projectId: proj.id,
          fromStatus: null,
          toStatus: 'intake',
          progressPct: 12,
          changedByUid: req.sqlUser!.uid,
          changedByName: req.sqlUser!.displayName || req.sqlUser!.email,
          note: `Converted from ${r.referenceId}`,
        });

        return { proj, userId: r.userId };
      });

      const owner = await db.select().from(users).where(eq(users.id, result.userId)).limit(1);
      if (owner.length > 0) {
        await createNotificationAndPush({
          recipientUid: owner[0].uid,
          dedupeKey: `proj_created_${result.proj.id}`,
          type: 'project',
          title: `Project Created: ${result.proj.code}`,
          message: `Your survey request has been converted into an active project (${result.proj.title}).`,
          link: '/portal',
        });
      }

      emitRealtimeEvent('project:created', { id: result.proj.id, code: result.proj.code });
      res.status(201).json({ project: result.proj });
    } catch (err) {
      if (err instanceof Error && err.message === 'NOT_FOUND') {
        res.status(404).json({ error: 'Survey request not found.' });
        return;
      }
      console.error('Convert request error:', err);
      res.status(500).json({ error: 'Could not convert survey request.' });
    }
  });

  // -------------------------------------------------------------------------
  // Quotations (Section 6)
  // -------------------------------------------------------------------------
  app.get('/api/quotations', requireSession, async (req: SessionRequest, res: Response) => {
    const isPriv = PRIVILEGED_ROLES.has(req.sqlUser!.role);
    const list = isPriv
      ? await db.select().from(quotations).orderBy(desc(quotations.createdAt)).limit(120)
      : await db
          .select()
          .from(quotations)
          .where(eq(quotations.clientUserId, req.sqlUser!.id))
          .orderBy(desc(quotations.createdAt))
          .limit(80);
    res.json({ quotations: list });
  });

  app.get('/api/quotations/:id', requireSession, async (req: SessionRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Invalid quotation ID.' });
      return;
    }
    const rows = await db.select().from(quotations).where(eq(quotations.id, id)).limit(1);
    if (rows.length === 0) {
      res.status(404).json({ error: 'Quotation not found.' });
      return;
    }
    if (rows[0].clientUserId !== req.sqlUser!.id && !PRIVILEGED_ROLES.has(req.sqlUser!.role)) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    const [items, revisions, approvals] = await Promise.all([
      db.select().from(quotationItems).where(eq(quotationItems.quotationId, id)),
      db.select().from(quotationRevisions).where(eq(quotationRevisions.quotationId, id)).orderBy(desc(quotationRevisions.createdAt)),
      db.select().from(quotationApprovals).where(eq(quotationApprovals.quotationId, id)).orderBy(desc(quotationApprovals.createdAt)),
    ]);
    res.json({ quotation: rows[0], items, revisions, approvals });
  });

  app.post('/api/quotations', requireRole(PRIVILEGED_ROLES), async (req: SessionRequest, res: Response) => {
    try {
      const b = req.body as {
        clientUserId?: number;
        clientName?: string;
        projectId?: number;
        requestId?: number;
        projectCode?: string;
        surveyType?: string;
        location?: string;
        areaText?: string;
        subtotal?: number;
        taxAmount?: number;
        discountAmount?: number;
        workDescription?: string;
        termsText?: string;
        validUntil?: string;
        notes?: string;
        humanVerified?: boolean;
        status?: string;
        items?: Array<{ description: string; quantity: number; unit: string; unitPrice: number }>;
      };

      if (!b.clientUserId || !b.surveyType) {
        res.status(400).json({ error: 'clientUserId and surveyType are required.' });
        return;
      }

      const items = Array.isArray(b.items) ? b.items : [];
      const computedSub =
        items.length > 0
          ? items.reduce((s, it) => s + (Number(it.quantity) || 1) * (Number(it.unitPrice) || 0), 0)
          : Number(b.subtotal) || 0;
      const tax = Number(b.taxAmount) || 0;
      const discount = Number(b.discountAmount) || 0;
      const total = Math.max(0, computedSub + tax - discount);
      const quoteNumber = `SR-Q-${Date.now().toString().slice(-5)}-${crypto.randomBytes(1).toString('hex').toUpperCase()}`;

      const created = await db.transaction(async (tx) => {
        const inserted = await tx
          .insert(quotations)
          .values({
            quoteNumber,
            clientUserId: b.clientUserId!,
            clientName: (b.clientName || 'Client').slice(0, 120),
            projectId: b.projectId ?? null,
            requestId: b.requestId ?? null,
            projectCode: b.projectCode ?? null,
            surveyType: b.surveyType!.slice(0, 120),
            location: (b.location || '').slice(0, 240) || null,
            areaText: (b.areaText || '').slice(0, 80) || null,
            subtotal: computedSub,
            taxAmount: tax,
            discountAmount: discount,
            totalAmount: total,
            currency: 'INR',
            workDescription: (b.workDescription || '').slice(0, 2000) || null,
            termsText: (b.termsText || '50% advance before field visit, 50% on CAD/PDF drawing delivery.').slice(0, 1200),
            validUntil: b.validUntil || null,
            status: b.status || 'draft',
            humanVerified: Boolean(b.humanVerified),
            verifiedBy: b.humanVerified ? req.sqlUser!.displayName || req.sqlUser!.email : null,
            notes: (b.notes || '').slice(0, 1200) || null,
          })
          .returning();
        const q = inserted[0];
        if (items.length > 0) {
          await tx.insert(quotationItems).values(
            items.map((it) => ({
              quotationId: q.id,
              description: String(it.description || '').slice(0, 200),
              quantity: Number(it.quantity) || 1,
              unit: String(it.unit || 'job').slice(0, 30),
              unitPrice: Number(it.unitPrice) || 0,
              lineTotal: (Number(it.quantity) || 1) * (Number(it.unitPrice) || 0),
            }))
          );
        }
        return q;
      });

      if (created.status === 'sent' && created.humanVerified && created.clientUserId) {
        const owner = await db.select().from(users).where(eq(users.id, created.clientUserId)).limit(1);
        if (owner.length > 0) {
          await createNotificationAndPush({
            recipientUid: owner[0].uid,
            dedupeKey: `quo_sent_${created.id}`,
            type: 'quotation',
            title: `Verified Quotation Ready (${created.quoteNumber})`,
            message: `INR ${Number(created.totalAmount || 0).toLocaleString('en-IN')} — ready for review & approval.`,
            link: '/portal',
          });
        }
      }

      emitRealtimeEvent('quotation:created', { id: created.id, quoteNumber: created.quoteNumber });
      res.status(201).json({ quotation: created });
    } catch (err) {
      console.error('Create quotation error:', err);
      res.status(500).json({ error: 'Could not create quotation.' });
    }
  });

  app.patch('/api/quotations/:id', requireRole(PRIVILEGED_ROLES), async (req: SessionRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Invalid quotation ID.' });
      return;
    }
    const b = req.body as Record<string, unknown>;
    const existing = await db.select().from(quotations).where(eq(quotations.id, id)).limit(1);
    if (existing.length === 0) {
      res.status(404).json({ error: 'Quotation not found.' });
      return;
    }

    const subtotal = typeof b.subtotal === 'number' ? b.subtotal : existing[0].subtotal;
    const taxAmount = typeof b.taxAmount === 'number' ? b.taxAmount : existing[0].taxAmount;
    const discountAmount = typeof b.discountAmount === 'number' ? b.discountAmount : existing[0].discountAmount;
    const totalAmount = Math.max(0, subtotal + taxAmount - discountAmount);

    const updated = await db
      .update(quotations)
      .set({
        ...(typeof b.status === 'string' ? { status: b.status } : {}),
        ...(typeof b.humanVerified === 'boolean'
          ? {
              humanVerified: b.humanVerified,
              verifiedBy: b.humanVerified ? req.sqlUser!.displayName || req.sqlUser!.email : null,
            }
          : {}),
        ...(typeof b.workDescription === 'string' ? { workDescription: b.workDescription.slice(0, 2000) } : {}),
        ...(typeof b.notes === 'string' ? { notes: b.notes.slice(0, 1200) } : {}),
        subtotal,
        taxAmount,
        discountAmount,
        totalAmount,
        updatedAt: new Date(),
      })
      .where(eq(quotations.id, id))
      .returning();

    if (b.status === 'sent' && updated[0].clientUserId) {
      const owner = await db.select().from(users).where(eq(users.id, updated[0].clientUserId)).limit(1);
      if (owner.length > 0) {
        await createNotificationAndPush({
          recipientUid: owner[0].uid,
          dedupeKey: `quo_sent_${id}_${Date.now()}`,
          type: 'quotation',
          title: `Quotation ${updated[0].quoteNumber} Sent`,
          message: `Verified quotation of INR ${Number(totalAmount).toLocaleString('en-IN')} is ready in your portal.`,
          link: '/portal',
        });
      }
    }

    emitRealtimeEvent('quotation:updated', { id, status: updated[0].status });
    res.json({ quotation: updated[0] });
  });

  app.post('/api/quotations/:id/approve', requireSession, async (req: SessionRequest, res: Response) => {
    const id = Number(req.params.id);
    const b = req.body as { action?: 'approved' | 'rejected' | 'revision_requested'; comment?: string };
    const action = b.action && ['approved', 'rejected', 'revision_requested'].includes(b.action) ? b.action : 'approved';
    const rows = await db.select().from(quotations).where(eq(quotations.id, id)).limit(1);
    if (rows.length === 0) {
      res.status(404).json({ error: 'Quotation not found.' });
      return;
    }
    const q = rows[0];
    if (q.clientUserId !== req.sqlUser!.id && !PRIVILEGED_ROLES.has(req.sqlUser!.role)) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    if (!q.humanVerified && action === 'approved') {
      res.status(400).json({ error: 'Quotation must be human-verified by S.R. Associates before final client approval.' });
      return;
    }

    await db.transaction(async (tx) => {
      await tx.update(quotations).set({ status: action, updatedAt: new Date() }).where(eq(quotations.id, id));
      await tx.insert(quotationApprovals).values({
        quotationId: id,
        action,
        actorUid: req.sqlUser!.uid,
        actorName: req.sqlUser!.displayName || req.sqlUser!.email,
        comment: (b.comment || '').slice(0, 600) || null,
      });
    });

    emitRealtimeEvent('quotation:updated', { id, status: action });
    res.json({ ok: true, status: action });
  });

  app.post('/api/quotations/:id/revision', requireSession, async (req: SessionRequest, res: Response) => {
    const id = Number(req.params.id);
    const b = req.body as { reason?: string; newTotal?: number };
    const rows = await db.select().from(quotations).where(eq(quotations.id, id)).limit(1);
    if (rows.length === 0) {
      res.status(404).json({ error: 'Quotation not found.' });
      return;
    }
    if (rows[0].clientUserId !== req.sqlUser!.id && !PRIVILEGED_ROLES.has(req.sqlUser!.role)) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    const reason = (b.reason || 'Revision requested').slice(0, 600);
    const prevRevs = await db.select().from(quotationRevisions).where(eq(quotationRevisions.quotationId, id));
    const revNum = prevRevs.length + 1;

    await db.transaction(async (tx) => {
      await tx.insert(quotationRevisions).values({
        quotationId: id,
        versionNumber: revNum,
        previousTotal: rows[0].totalAmount,
        newTotal: typeof b.newTotal === 'number' ? b.newTotal : rows[0].totalAmount,
        reason,
        createdByUid: req.sqlUser!.uid,
      });
      await tx
        .update(quotations)
        .set({
          status: PRIVILEGED_ROLES.has(req.sqlUser!.role) ? 'sent' : 'revision_requested',
          ...(typeof b.newTotal === 'number' ? { totalAmount: b.newTotal } : {}),
          updatedAt: new Date(),
        })
        .where(eq(quotations.id, id));
    });
    emitRealtimeEvent('quotation:updated', { id, revision: revNum });
    res.json({ ok: true, versionNumber: revNum });
  });

  // -------------------------------------------------------------------------
  // Projects, Milestones, Field Updates & Observations (Section 7)
  // -------------------------------------------------------------------------
  app.get('/api/projects', requireSession, async (req: SessionRequest, res: Response) => {
    const isPriv = PRIVILEGED_ROLES.has(req.sqlUser!.role);
    const rows = isPriv
      ? await db.select().from(surveyProjects).orderBy(desc(surveyProjects.createdAt)).limit(120)
      : await db
          .select()
          .from(surveyProjects)
          .where(eq(surveyProjects.clientUserId, req.sqlUser!.id))
          .orderBy(desc(surveyProjects.createdAt))
          .limit(80);
    res.json({ projects: rows });
  });

  app.get('/api/projects/:id', requireSession, async (req: SessionRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Invalid project ID.' });
      return;
    }
    const rows = await db.select().from(surveyProjects).where(eq(surveyProjects.id, id)).limit(1);
    if (rows.length === 0) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    const isPriv = PRIVILEGED_ROLES.has(req.sqlUser!.role);
    if (rows[0].clientUserId !== req.sqlUser!.id && !isPriv) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }

    const [milestones, updates, docs, layers, reports, observations, history] = await Promise.all([
      db.select().from(projectMilestones).where(eq(projectMilestones.projectId, id)).orderBy(projectMilestones.stepOrder),
      isPriv
        ? db.select().from(fieldUpdates).where(eq(fieldUpdates.projectId, id)).orderBy(desc(fieldUpdates.createdAt))
        : db.select().from(fieldUpdates).where(and(eq(fieldUpdates.projectId, id), eq(fieldUpdates.clientVisible, true))).orderBy(desc(fieldUpdates.createdAt)),
      isPriv
        ? db.select().from(documents).where(eq(documents.projectId, id)).orderBy(desc(documents.createdAt))
        : db.select().from(documents).where(and(eq(documents.projectId, id), eq(documents.clientVisible, true))).orderBy(desc(documents.createdAt)),
      db.select().from(gisLayers).where(eq(gisLayers.projectId, id)).orderBy(desc(gisLayers.createdAt)),
      db.select().from(surveyReports).where(eq(surveyReports.projectId, id)).orderBy(desc(surveyReports.createdAt)),
      db.select().from(surveyObservations).where(eq(surveyObservations.projectId, id)).orderBy(desc(surveyObservations.recordedAt)),
      db.select().from(projectStatusHistory).where(eq(projectStatusHistory.projectId, id)).orderBy(desc(projectStatusHistory.createdAt)),
    ]);

    res.json({
      project: rows[0],
      milestones,
      updates,
      documents: docs.map((d) => ({ ...d, contentData: d.contentData ? '[PRESENT]' : null })),
      gisLayers,
      reports,
      observations,
      history,
    });
  });

  app.post('/api/projects', requireRole(PRIVILEGED_ROLES), async (req: SessionRequest, res: Response) => {
    const b = req.body as Record<string, unknown>;
    const title = String(b.title || '').trim().slice(0, 160);
    const location = String(b.location || '').trim().slice(0, 240);
    const surveyType = String(b.surveyType || 'Boundary & Land Measurement').trim().slice(0, 120);
    if (!title || !location) {
      res.status(400).json({ error: 'Project title and location are required.' });
      return;
    }
    const code = `SRA-${Date.now().toString().slice(-4)}-${crypto.randomBytes(1).toString('hex').toUpperCase()}`;
    const created = await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(surveyProjects)
        .values({
          code,
          title,
          clientUserId: typeof b.clientUserId === 'number' ? b.clientUserId : null,
          clientName: String(b.clientName || 'Client').slice(0, 120),
          surveyType,
          location,
          lat: typeof b.lat === 'number' ? b.lat : null,
          lng: typeof b.lng === 'number' ? b.lng : null,
          areaText: typeof b.areaText === 'string' ? b.areaText.slice(0, 80) : null,
          status: 'intake',
          progressPct: 12,
          assignedSurveyorName: typeof b.assignedSurveyorName === 'string' ? b.assignedSurveyorName : null,
          assignedEquipment: typeof b.assignedEquipment === 'string' ? b.assignedEquipment : 'Trimble GPS R12i',
          scheduledDate: typeof b.scheduledDate === 'string' ? b.scheduledDate : null,
          summary: typeof b.summary === 'string' ? b.summary.slice(0, 1500) : null,
        })
        .returning();
      await tx.insert(projectMilestones).values(
        WORKFLOW_MILESTONES.map((m, i) => ({
          projectId: inserted[0].id,
          stepOrder: m.stepOrder,
          slug: m.slug,
          title: m.title,
          status: i === 0 ? 'completed' : 'pending',
          updatedByUid: req.sqlUser!.uid,
        }))
      );
      return inserted[0];
    });
    emitRealtimeEvent('project:created', { id: created.id, code: created.code });
    res.status(201).json({ project: created });
  });

  app.patch('/api/projects/:id', requireRole(PRIVILEGED_ROLES), async (req: SessionRequest, res: Response) => {
    const id = Number(req.params.id);
    const b = req.body as Record<string, unknown>;
    const existing = await db.select().from(surveyProjects).where(eq(surveyProjects.id, id)).limit(1);
    if (existing.length === 0) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }

    const updated = await db
      .update(surveyProjects)
      .set({
        ...(typeof b.status === 'string' ? { status: b.status } : {}),
        ...(typeof b.progressPct === 'number' ? { progressPct: Math.max(0, Math.min(100, b.progressPct)) } : {}),
        ...(typeof b.assignedSurveyorName === 'string' ? { assignedSurveyorName: b.assignedSurveyorName } : {}),
        ...(typeof b.assignedEquipment === 'string' ? { assignedEquipment: b.assignedEquipment } : {}),
        ...(typeof b.scheduledDate === 'string' ? { scheduledDate: b.scheduledDate } : {}),
        ...(typeof b.summary === 'string' ? { summary: b.summary.slice(0, 1500) } : {}),
        updatedAt: new Date(),
      })
      .where(eq(surveyProjects.id, id))
      .returning();

    if (typeof b.status === 'string' && b.status !== existing[0].status) {
      await db.insert(projectStatusHistory).values({
        projectId: id,
        fromStatus: existing[0].status,
        toStatus: b.status,
        progressPct: updated[0].progressPct,
        changedByUid: req.sqlUser!.uid,
        changedByName: req.sqlUser!.displayName || req.sqlUser!.email,
        note: typeof b.note === 'string' ? b.note.slice(0, 400) : null,
      });

      if (updated[0].clientUserId) {
        const owner = await db.select().from(users).where(eq(users.id, updated[0].clientUserId)).limit(1);
        if (owner.length > 0) {
          await createNotificationAndPush({
            recipientUid: owner[0].uid,
            dedupeKey: `proj_st_${id}_${b.status}_${Date.now()}`,
            type: 'project',
            title: `Project ${updated[0].code}: ${b.status.replace('_', ' ')}`,
            message: `Progress updated to ${updated[0].progressPct}%.`,
            link: '/portal',
          });
        }
      }
    }

    emitRealtimeEvent('project:updated', { id, status: updated[0].status, progressPct: updated[0].progressPct });
    res.json({ project: updated[0] });
  });

  app.post('/api/projects/:id/assign', requireRole(PRIVILEGED_ROLES), async (req: SessionRequest, res: Response) => {
    const id = Number(req.params.id);
    const b = req.body as { surveyorName?: string; equipmentName?: string; scheduledDate?: string };
    const updated = await db
      .update(surveyProjects)
      .set({
        ...(b.surveyorName ? { assignedSurveyorName: b.surveyorName.slice(0, 120) } : {}),
        ...(b.equipmentName ? { assignedEquipment: b.equipmentName.slice(0, 180) } : {}),
        ...(b.scheduledDate ? { scheduledDate: b.scheduledDate.slice(0, 40) } : {}),
        updatedAt: new Date(),
      })
      .where(eq(surveyProjects.id, id))
      .returning();
    if (updated.length === 0) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    emitRealtimeEvent('project:updated', { id, assignedSurveyorName: updated[0].assignedSurveyorName });
    res.json({ project: updated[0] });
  });

  app.patch('/api/projects/:id/milestones', requireRole(PRIVILEGED_ROLES), async (req: SessionRequest, res: Response) => {
    const id = Number(req.params.id);
    const b = req.body as { milestoneId?: number; status?: string; notes?: string };
    if (!b.milestoneId || !['pending', 'in_progress', 'completed', 'skipped'].includes(String(b.status))) {
      res.status(400).json({ error: 'milestoneId and valid status are required.' });
      return;
    }
    await db
      .update(projectMilestones)
      .set({
        status: b.status!,
        ...(b.notes !== undefined ? { notes: b.notes.slice(0, 500) } : {}),
        completedAt: b.status === 'completed' ? new Date() : null,
        updatedByUid: req.sqlUser!.uid,
      })
      .where(and(eq(projectMilestones.id, b.milestoneId), eq(projectMilestones.projectId, id)));

    const allMs = await db.select().from(projectMilestones).where(eq(projectMilestones.projectId, id)).orderBy(projectMilestones.stepOrder);
    const completedCount = allMs.filter((m) => m.status === 'completed').length;
    const progressPct = allMs.length > 0 ? Math.round((completedCount / allMs.length) * 100) : 0;
    await db.update(surveyProjects).set({ progressPct, updatedAt: new Date() }).where(eq(surveyProjects.id, id));

    emitRealtimeEvent('project:milestone', { projectId: id, progressPct });
    res.json({ milestones: allMs, progressPct });
  });

  app.post('/api/projects/:id/updates', requireRole(PRIVILEGED_ROLES), async (req: SessionRequest, res: Response) => {
    const id = Number(req.params.id);
    const b = req.body as { stage?: string; note?: string; coordinatesNote?: string; clientVisible?: boolean };
    if (!b.note?.trim()) {
      res.status(400).json({ error: 'Update note is required.' });
      return;
    }
    const inserted = await db
      .insert(fieldUpdates)
      .values({
        projectId: id,
        authorUid: req.sqlUser!.uid,
        authorName: req.sqlUser!.displayName || req.sqlUser!.email,
        stage: (b.stage || 'FIELD UPDATE').slice(0, 60),
        note: b.note.trim().slice(0, 1500),
        coordinatesNote: b.coordinatesNote ? b.coordinatesNote.slice(0, 240) : null,
        clientVisible: b.clientVisible !== false,
      })
      .returning();

    const proj = await db.select().from(surveyProjects).where(eq(surveyProjects.id, id)).limit(1);
    if (b.clientVisible !== false && proj[0]?.clientUserId) {
      const owner = await db.select().from(users).where(eq(users.id, proj[0].clientUserId)).limit(1);
      if (owner.length > 0) {
        await createNotificationAndPush({
          recipientUid: owner[0].uid,
          dedupeKey: `proj_upd_${inserted[0].id}`,
          type: 'project',
          title: `Field Update: ${proj[0].code}`,
          message: b.note.trim().slice(0, 200),
          link: '/portal',
        });
      }
    }
    emitRealtimeEvent('project:update', { projectId: id, update: inserted[0] });
    res.status(201).json({ update: inserted[0] });
  });

  app.post('/api/projects/:id/observations', requireRole(PRIVILEGED_ROLES), async (req: SessionRequest, res: Response) => {
    const id = Number(req.params.id);
    const b = req.body as Record<string, unknown>;
    if (!b.stationName || !b.instrumentName) {
      res.status(400).json({ error: 'stationName and instrumentName are required.' });
      return;
    }
    const inserted = await db
      .insert(surveyObservations)
      .values({
        projectId: id,
        stationName: String(b.stationName).slice(0, 60),
        instrumentName: String(b.instrumentName).slice(0, 100),
        easting: typeof b.easting === 'number' ? b.easting : null,
        northing: typeof b.northing === 'number' ? b.northing : null,
        elevationRl: typeof b.elevationRl === 'number' ? b.elevationRl : null,
        lat: typeof b.lat === 'number' ? b.lat : null,
        lng: typeof b.lng === 'number' ? b.lng : null,
        bsReading: typeof b.bsReading === 'number' ? b.bsReading : null,
        fsReading: typeof b.fsReading === 'number' ? b.fsReading : null,
        remarks: typeof b.remarks === 'string' ? b.remarks.slice(0, 400) : null,
        recordedBy: req.sqlUser!.displayName || req.sqlUser!.email,
      })
      .returning();
    res.status(201).json({ observation: inserted[0] });
  });

  // -------------------------------------------------------------------------
  // Scheduling, Conflict Detection, Team & Equipment (Section 8)
  // -------------------------------------------------------------------------
  app.get('/api/schedules', requireSession, async (req: SessionRequest, res: Response) => {
    const isPriv = PRIVILEGED_ROLES.has(req.sqlUser!.role);
    const list = isPriv
      ? await db.select().from(surveySchedules).orderBy(desc(surveySchedules.visitDate)).limit(120)
      : await db
          .select()
          .from(surveySchedules)
          .where(eq(surveySchedules.clientUserId, req.sqlUser!.id))
          .orderBy(desc(surveySchedules.visitDate))
          .limit(60);
    res.json({ schedules: list });
  });

  app.get('/api/admin/schedules', requireRole(PRIVILEGED_ROLES), async (_req: SessionRequest, res: Response) => {
    const list = await db.select().from(surveySchedules).orderBy(desc(surveySchedules.visitDate)).limit(150);
    res.json({ schedules: list });
  });

  app.post('/api/admin/schedules/check', requireRole(PRIVILEGED_ROLES), async (req: SessionRequest, res: Response) => {
    const b = req.body as { visitDate?: string; timeSlot?: string; surveyorName?: string; equipmentName?: string; excludeId?: number };
    if (!b.visitDate || !b.timeSlot) {
      res.status(400).json({ error: 'visitDate and timeSlot are required.' });
      return;
    }
    const sameDay = await db
      .select()
      .from(surveySchedules)
      .where(and(eq(surveySchedules.visitDate, b.visitDate), inArray(surveySchedules.status, ['scheduled', 'confirmed', 'rescheduled'])));

    const conflicts = sameDay.filter((s) => {
      if (b.excludeId && s.id === b.excludeId) return false;
      if (s.timeSlot !== b.timeSlot) return false;
      const surveyorConflict = b.surveyorName && s.surveyorName && s.surveyorName.toLowerCase() === b.surveyorName.toLowerCase();
      const equipConflict = b.equipmentName && s.equipmentName && s.equipmentName.toLowerCase() === b.equipmentName.toLowerCase();
      return Boolean(surveyorConflict || equipConflict);
    });

    res.json({ available: conflicts.length === 0, conflicts });
  });

  app.post('/api/admin/schedules', requireRole(PRIVILEGED_ROLES), async (req: SessionRequest, res: Response) => {
    const b = req.body as {
      title?: string;
      clientUserId?: number;
      projectId?: number;
      visitDate?: string;
      timeSlot?: string;
      location?: string;
      surveyorName?: string;
      equipmentName?: string;
      notes?: string;
      allowConflict?: boolean;
    };
    if (!b.title || !b.visitDate || !b.timeSlot) {
      res.status(400).json({ error: 'title, visitDate, and timeSlot are required.' });
      return;
    }

    if (!b.allowConflict) {
      const sameDay = await db
        .select()
        .from(surveySchedules)
        .where(and(eq(surveySchedules.visitDate, b.visitDate), inArray(surveySchedules.status, ['scheduled', 'confirmed'])));
      const clash = sameDay.find(
        (s) =>
          s.timeSlot === b.timeSlot &&
          ((b.surveyorName && s.surveyorName?.toLowerCase() === b.surveyorName.toLowerCase()) ||
            (b.equipmentName && s.equipmentName?.toLowerCase() === b.equipmentName.toLowerCase()))
      );
      if (clash) {
        res.status(409).json({
          error: `Scheduling conflict detected with "${clash.title}" (${clash.surveyorName || ''} / ${clash.equipmentName || ''}).`,
          conflict: clash,
        });
        return;
      }
    }

    const inserted = await db
      .insert(surveySchedules)
      .values({
        title: b.title.slice(0, 160),
        clientUserId: b.clientUserId ?? null,
        projectId: b.projectId ?? null,
        visitDate: b.visitDate.slice(0, 40),
        timeSlot: b.timeSlot.slice(0, 60),
        location: (b.location || 'Daund, Pune').slice(0, 240),
        surveyorName: b.surveyorName ? b.surveyorName.slice(0, 120) : null,
        equipmentName: b.equipmentName ? b.equipmentName.slice(0, 120) : null,
        notes: b.notes ? b.notes.slice(0, 500) : null,
        status: 'scheduled',
      })
      .returning();

    if (inserted[0].clientUserId) {
      const owner = await db.select().from(users).where(eq(users.id, inserted[0].clientUserId)).limit(1);
      if (owner.length > 0) {
        await createNotificationAndPush({
          recipientUid: owner[0].uid,
          dedupeKey: `sch_cr_${inserted[0].id}`,
          type: 'schedule',
          title: 'Site Visit Scheduled',
          message: `${inserted[0].title} on ${inserted[0].visitDate} (${inserted[0].timeSlot})`,
          link: '/portal',
        });
      }
    }

    emitRealtimeEvent('schedule:created', { id: inserted[0].id, visitDate: inserted[0].visitDate });
    res.status(201).json({ schedule: inserted[0] });
  });

  app.patch('/api/admin/schedules/:id', requireRole(PRIVILEGED_ROLES), async (req: SessionRequest, res: Response) => {
    const id = Number(req.params.id);
    const b = req.body as { status?: string; visitDate?: string; timeSlot?: string; surveyorName?: string; equipmentName?: string };
    const updated = await db
      .update(surveySchedules)
      .set({
        ...(b.status ? { status: b.status } : {}),
        ...(b.visitDate ? { visitDate: b.visitDate } : {}),
        ...(b.timeSlot ? { timeSlot: b.timeSlot } : {}),
        ...(b.surveyorName ? { surveyorName: b.surveyorName } : {}),
        ...(b.equipmentName ? { equipmentName: b.equipmentName } : {}),
        updatedAt: new Date(),
      })
      .where(eq(surveySchedules.id, id))
      .returning();
    if (updated.length === 0) {
      res.status(404).json({ error: 'Schedule not found.' });
      return;
    }
    emitRealtimeEvent('schedule:updated', { id, status: updated[0].status });
    res.json({ schedule: updated[0] });
  });

  // Equipment & Team
  app.get('/api/admin/equipment', requireRole(PRIVILEGED_ROLES), async (_req: SessionRequest, res: Response) => {
    const [items, assignments] = await Promise.all([
      db.select().from(surveyEquipment).orderBy(surveyEquipment.id),
      db.select().from(equipmentAssignments).orderBy(desc(equipmentAssignments.createdAt)).limit(50),
    ]);
    res.json({ equipment: items, assignments });
  });

  app.post('/api/admin/equipment', requireRole(PRIVILEGED_ROLES), async (req: SessionRequest, res: Response) => {
    const b = req.body as {
      id?: number;
      code?: string;
      name?: string;
      model?: string;
      category?: string;
      serialNumber?: string;
      status?: string;
      lastCalibration?: string;
      nextCalibration?: string;
      notes?: string;
    };
    if (b.id) {
      const updated = await db
        .update(surveyEquipment)
        .set({
          ...(b.name ? { name: b.name } : {}),
          ...(b.model ? { model: b.model } : {}),
          ...(b.category ? { category: b.category } : {}),
          ...(b.status ? { status: b.status } : {}),
          ...(b.lastCalibration !== undefined ? { lastCalibration: b.lastCalibration } : {}),
          ...(b.nextCalibration !== undefined ? { nextCalibration: b.nextCalibration } : {}),
          ...(b.notes !== undefined ? { notes: b.notes } : {}),
          updatedAt: new Date(),
        })
        .where(eq(surveyEquipment.id, b.id))
        .returning();
      invalidateSurveyGptCache();
      res.json({ item: updated[0] });
      return;
    }
    if (!b.name || !b.model) {
      res.status(400).json({ error: 'Equipment name and model are required.' });
      return;
    }
    const code = b.code || `EQ-${Date.now().toString().slice(-5)}`;
    const inserted = await db
      .insert(surveyEquipment)
      .values({
        code,
        name: b.name.slice(0, 120),
        model: b.model.slice(0, 120),
        category: b.category || 'total_station',
        serialNumber: b.serialNumber || null,
        status: b.status || 'available',
        lastCalibration: b.lastCalibration || null,
        nextCalibration: b.nextCalibration || null,
        notes: b.notes || null,
      })
      .returning();
    invalidateSurveyGptCache();
    res.status(201).json({ item: inserted[0] });
  });

  app.post('/api/admin/equipment/assign', requireRole(PRIVILEGED_ROLES), async (req: SessionRequest, res: Response) => {
    const b = req.body as { equipmentId?: number; projectId?: number; assignedToMemberId?: number; assignedDate?: string; notes?: string };
    if (!b.equipmentId) {
      res.status(400).json({ error: 'equipmentId is required.' });
      return;
    }
    const inserted = await db
      .insert(equipmentAssignments)
      .values({
        equipmentId: b.equipmentId,
        projectId: b.projectId ?? null,
        assignedToMemberId: b.assignedToMemberId ?? null,
        assignedDate: b.assignedDate || new Date().toISOString().slice(0, 10),
        status: 'assigned',
        notes: b.notes || null,
      })
      .returning();
    await db
      .update(surveyEquipment)
      .set({ status: 'in_field', updatedAt: new Date() })
      .where(eq(surveyEquipment.id, b.equipmentId));
    res.status(201).json({ assignment: inserted[0] });
  });

  const sanitizeTeamPhoto = (
    photoData?: string | null,
    photoMime?: string | null
  ): { ok: true; data: string | null; mime: string | null } | { ok: false; error: string } => {
    if (photoData === null || photoData === '') {
      return { ok: true, data: null, mime: null };
    }
    if (!photoData) {
      return { ok: true, data: null, mime: null };
    }
    const allowedMimes = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
    let mime = (photoMime || '').toLowerCase();
    let payload = photoData.trim();
    const dataUrlMatch = payload.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/i);
    if (dataUrlMatch) {
      mime = dataUrlMatch[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : dataUrlMatch[1].toLowerCase();
      payload = `data:${mime};base64,${dataUrlMatch[2].replace(/\s+/g, '')}`;
    } else if (/^\/(?:images|assets)\//.test(payload)) {
      return { ok: true, data: payload.slice(0, 500), mime: mime || 'image/jpeg' };
    } else {
      return { ok: false, error: 'Photo must be a valid JPG, PNG, or WebP image.' };
    }
    if (!allowedMimes.has(mime)) {
      return { ok: false, error: 'Only JPG, PNG, and WebP photos are supported.' };
    }
    if (payload.length > 3_600_000) {
      return { ok: false, error: 'Photo exceeds maximum allowed size (2.5 MB).' };
    }
    return { ok: true, data: payload, mime };
  };

  interface TeamMemberPayload {
    id?: number;
    name?: string;
    roleTitle?: string;
    phone?: string;
    email?: string | null;
    specialization?: string | null;
    photoData?: string | null;
    photoMime?: string | null;
    removePhoto?: boolean;
    shortBio?: string;
    qualification?: string;
    experience?: string;
    expertise?: string;
    responsibilities?: string;
    detailedBio?: string;
    sortOrder?: number;
    active?: boolean;
  }

  app.get('/api/admin/team', requireRole(PRIVILEGED_ROLES), async (_req: SessionRequest, res: Response) => {
    const rows = await db.select().from(teamMembers).orderBy(teamMembers.sortOrder, teamMembers.id);
    res.json({ team: rows });
  });

  app.post('/api/admin/team', requireRole(PRIVILEGED_ROLES), async (req: SessionRequest, res: Response) => {
    try {
      const b = req.body as TeamMemberPayload;
      if (b.id) {
        const patch: Record<string, unknown> = { updatedAt: new Date() };
        if (b.name !== undefined && b.name.trim()) patch.name = b.name.trim().slice(0, 120);
        if (b.roleTitle !== undefined && b.roleTitle.trim()) patch.roleTitle = b.roleTitle.trim().slice(0, 100);
        if (b.phone !== undefined) patch.phone = b.phone.trim().slice(0, 30);
        if (b.email !== undefined) patch.email = b.email ? b.email.trim().slice(0, 160) : null;
        if (b.specialization !== undefined) patch.specialization = b.specialization ? b.specialization.trim().slice(0, 240) : null;
        if (b.shortBio !== undefined) patch.shortBio = String(b.shortBio).slice(0, 400);
        if (b.qualification !== undefined) patch.qualification = String(b.qualification).slice(0, 300);
        if (b.experience !== undefined) patch.experience = String(b.experience).slice(0, 300);
        if (b.expertise !== undefined) patch.expertise = String(b.expertise).slice(0, 1000);
        if (b.responsibilities !== undefined) patch.responsibilities = String(b.responsibilities).slice(0, 1500);
        if (b.detailedBio !== undefined) patch.detailedBio = String(b.detailedBio).slice(0, 3000);
        if (typeof b.sortOrder === 'number' && Number.isFinite(b.sortOrder)) patch.sortOrder = Math.round(b.sortOrder);
        if (typeof b.active === 'boolean') patch.active = b.active;
        if (b.removePhoto) {
          patch.photoData = null;
          patch.photoMime = null;
        } else if (b.photoData !== undefined) {
          const checked = sanitizeTeamPhoto(b.photoData, b.photoMime);
          if (!checked.ok) {
            res.status(400).json({ error: checked.error });
            return;
          }
          patch.photoData = checked.data;
          patch.photoMime = checked.mime;
        }
        const updated = await db
          .update(teamMembers)
          .set(patch)
          .where(eq(teamMembers.id, Number(b.id)))
          .returning();
        if (updated.length === 0) {
          res.status(404).json({ error: 'Team member not found.' });
          return;
        }
        invalidateSurveyGptCache();
        res.json({ member: updated[0], message: 'Updated Successfully' });
        return;
      }

      if (!b.name || !b.name.trim()) {
        res.status(400).json({ error: 'Team member name is required.' });
        return;
      }
      let photoData: string | null = null;
      let photoMime: string | null = null;
      if (b.photoData) {
        const checked = sanitizeTeamPhoto(b.photoData, b.photoMime);
        if (!checked.ok) {
          res.status(400).json({ error: checked.error });
          return;
        }
        photoData = checked.data;
        photoMime = checked.mime;
      }
      const inserted = await db
        .insert(teamMembers)
        .values({
          name: b.name.trim().slice(0, 120),
          roleTitle: (b.roleTitle || 'Field Surveyor').trim().slice(0, 100),
          phone: (b.phone || '').trim().slice(0, 30),
          email: b.email ? b.email.trim().slice(0, 160) : null,
          specialization: b.specialization ? b.specialization.trim().slice(0, 240) : null,
          photoData,
          photoMime,
          shortBio: String(b.shortBio || '').slice(0, 400),
          qualification: String(b.qualification || '').slice(0, 300),
          experience: String(b.experience || '').slice(0, 300),
          expertise: String(b.expertise || '').slice(0, 1000),
          responsibilities: String(b.responsibilities || '').slice(0, 1500),
          detailedBio: String(b.detailedBio || '').slice(0, 3000),
          sortOrder: typeof b.sortOrder === 'number' && Number.isFinite(b.sortOrder) ? Math.round(b.sortOrder) : 0,
          active: typeof b.active === 'boolean' ? b.active : true,
        })
        .returning();
      invalidateSurveyGptCache();
      res.status(201).json({ member: inserted[0], message: 'Updated Successfully' });
    } catch (err) {
      console.error('Admin team save error:', err);
      res.status(500).json({ error: 'Failed to save team member.' });
    }
  });

  app.patch('/api/admin/team/:id', requireRole(PRIVILEGED_ROLES), async (req: SessionRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isFinite(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid team member ID.' });
        return;
      }
      const b = req.body as TeamMemberPayload;
      const patch: Record<string, unknown> = { updatedAt: new Date() };
      if (b.name !== undefined && b.name.trim()) patch.name = b.name.trim().slice(0, 120);
      if (b.roleTitle !== undefined && b.roleTitle.trim()) patch.roleTitle = b.roleTitle.trim().slice(0, 100);
      if (b.phone !== undefined) patch.phone = b.phone.trim().slice(0, 30);
      if (b.email !== undefined) patch.email = b.email ? b.email.trim().slice(0, 160) : null;
      if (b.specialization !== undefined) patch.specialization = b.specialization ? b.specialization.trim().slice(0, 240) : null;
      if (b.shortBio !== undefined) patch.shortBio = String(b.shortBio).slice(0, 400);
      if (b.qualification !== undefined) patch.qualification = String(b.qualification).slice(0, 300);
      if (b.experience !== undefined) patch.experience = String(b.experience).slice(0, 300);
      if (b.expertise !== undefined) patch.expertise = String(b.expertise).slice(0, 1000);
      if (b.responsibilities !== undefined) patch.responsibilities = String(b.responsibilities).slice(0, 1500);
      if (b.detailedBio !== undefined) patch.detailedBio = String(b.detailedBio).slice(0, 3000);
      if (typeof b.sortOrder === 'number' && Number.isFinite(b.sortOrder)) patch.sortOrder = Math.round(b.sortOrder);
      if (typeof b.active === 'boolean') patch.active = b.active;
      if (b.removePhoto) {
        patch.photoData = null;
        patch.photoMime = null;
      } else if (b.photoData !== undefined) {
        const checked = sanitizeTeamPhoto(b.photoData, b.photoMime);
        if (!checked.ok) {
          res.status(400).json({ error: checked.error });
          return;
        }
        patch.photoData = checked.data;
        patch.photoMime = checked.mime;
      }
      const updated = await db
        .update(teamMembers)
        .set(patch)
        .where(eq(teamMembers.id, id))
        .returning();
      if (updated.length === 0) {
        res.status(404).json({ error: 'Team member not found.' });
        return;
      }
      invalidateSurveyGptCache();
      res.json({ member: updated[0], message: 'Updated Successfully' });
    } catch (err) {
      console.error('Admin team patch error:', err);
      res.status(500).json({ error: 'Failed to update team member.' });
    }
  });

  app.delete('/api/admin/team/:id', requireRole(PRIVILEGED_ROLES), async (req: SessionRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isFinite(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid team member ID.' });
        return;
      }
      const deleted = await db
        .delete(teamMembers)
        .where(eq(teamMembers.id, id))
        .returning({ id: teamMembers.id });
      if (deleted.length === 0) {
        res.status(404).json({ error: 'Team member not found.' });
        return;
      }
      invalidateSurveyGptCache();
      res.json({ ok: true, id, message: 'Updated Successfully' });
    } catch (err) {
      console.error('Admin team delete error:', err);
      res.status(500).json({ error: 'Failed to delete team member.' });
    }
  });

  app.post('/api/admin/team/reorder', requireRole(PRIVILEGED_ROLES), async (req: SessionRequest, res: Response) => {
    try {
      const body = req.body as {
        orderedIds?: unknown;
        items?: Array<{ id: number; sortOrder: number }>;
      };
      const updates: Array<{ id: number; sortOrder: number }> = [];
      if (Array.isArray(body.orderedIds)) {
        body.orderedIds.forEach((rawId, idx) => {
          const id = Number(rawId);
          if (Number.isFinite(id) && id > 0) {
            updates.push({ id, sortOrder: idx + 1 });
          }
        });
      } else if (Array.isArray(body.items)) {
        body.items.forEach((entry, idx) => {
          const id = Number(entry?.id);
          const sortOrder = Number.isFinite(Number(entry?.sortOrder)) ? Math.round(Number(entry.sortOrder)) : idx + 1;
          if (Number.isFinite(id) && id > 0) {
            updates.push({ id, sortOrder });
          }
        });
      }

      if (updates.length === 0) {
        res.status(400).json({ error: 'No team member order items provided.' });
        return;
      }

      const now = new Date();
      for (const u of updates) {
        await db
          .update(teamMembers)
          .set({ sortOrder: u.sortOrder, updatedAt: now })
          .where(eq(teamMembers.id, u.id));
      }
      invalidateSurveyGptCache();
      const rows = await db.select().from(teamMembers).orderBy(teamMembers.sortOrder, teamMembers.id);
      res.json({ ok: true, team: rows, message: 'Team order saved successfully.' });
    } catch (err) {
      console.error('Admin team reorder error:', err);
      res.status(500).json({ error: 'Failed to reorder team members.' });
    }
  });

  // -------------------------------------------------------------------------
  // GIS Layers, Map & Coordinates (Section 9)
  // -------------------------------------------------------------------------
  app.get('/api/projects/:id/map', requireSession, async (req: SessionRequest, res: Response) => {
    const id = Number(req.params.id);
    const proj = await db.select().from(surveyProjects).where(eq(surveyProjects.id, id)).limit(1);
    if (proj.length === 0) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    if (proj[0].clientUserId !== req.sqlUser!.id && !PRIVILEGED_ROLES.has(req.sqlUser!.role)) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    const [layers, coords] = await Promise.all([
      db.select().from(gisLayers).where(eq(gisLayers.projectId, id)).orderBy(desc(gisLayers.createdAt)),
      db.select().from(siteCoordinates).where(eq(siteCoordinates.projectId, id)),
    ]);
    res.json({ project: proj[0], layers, coordinates: coords });
  });

  app.get('/api/gis/layers', requireSession, async (req: SessionRequest, res: Response) => {
    const isPriv = PRIVILEGED_ROLES.has(req.sqlUser!.role);
    const layers = isPriv
      ? await db.select().from(gisLayers).orderBy(desc(gisLayers.createdAt)).limit(80)
      : await db
          .select()
          .from(gisLayers)
          .where(eq(gisLayers.clientUserId, req.sqlUser!.id))
          .orderBy(desc(gisLayers.createdAt))
          .limit(50);
    res.json({ layers });
  });

  app.post('/api/gis/upload', requireSession, async (req: SessionRequest, res: Response) => {
    const b = req.body as {
      projectId?: number;
      name?: string;
      sourceFormat?: string;
      centerLat?: number;
      centerLng?: number;
      featureCount?: number;
      geojsonData?: string;
      equipmentUsed?: string;
    };
    if (!b.name || typeof b.centerLat !== 'number' || typeof b.centerLng !== 'number') {
      res.status(400).json({ error: 'Layer name and valid center coordinates are required.' });
      return;
    }
    const isPriv = PRIVILEGED_ROLES.has(req.sqlUser!.role);
    const inserted = await db
      .insert(gisLayers)
      .values({
        projectId: b.projectId ?? null,
        clientUserId: req.sqlUser!.id,
        name: b.name.slice(0, 160),
        sourceFormat: (b.sourceFormat || 'geojson').slice(0, 30),
        verified: isPriv,
        centerLat: b.centerLat,
        centerLng: b.centerLng,
        featureCount: Number(b.featureCount) || 0,
        geojsonData: b.geojsonData ? b.geojsonData.slice(0, 350000) : null,
        equipmentUsed: b.equipmentUsed ? b.equipmentUsed.slice(0, 120) : null,
        uploadedByName: req.sqlUser!.displayName || req.sqlUser!.email,
      })
      .returning();
    emitRealtimeEvent('gis:uploaded', { id: inserted[0].id, projectId: b.projectId });
    res.status(201).json({ layer: inserted[0] });
  });

  app.patch('/api/gis/layers/:id', requireRole(PRIVILEGED_ROLES), async (req: SessionRequest, res: Response) => {
    const id = Number(req.params.id);
    const b = req.body as { verified?: boolean };
    const updated = await db
      .update(gisLayers)
      .set({ verified: Boolean(b.verified) })
      .where(eq(gisLayers.id, id))
      .returning();
    if (updated.length === 0) {
      res.status(404).json({ error: 'GIS layer not found.' });
      return;
    }
    emitRealtimeEvent('gis:verified', { id, verified: updated[0].verified });
    res.json({ layer: updated[0] });
  });

  // -------------------------------------------------------------------------
  // Documents & Reports (Section 10)
  // -------------------------------------------------------------------------
  app.get('/api/documents', requireSession, async (req: SessionRequest, res: Response) => {
    const isPriv = PRIVILEGED_ROLES.has(req.sqlUser!.role);
    const list = isPriv
      ? await db.select().from(documents).orderBy(desc(documents.createdAt)).limit(120)
      : await db
          .select()
          .from(documents)
          .where(or(eq(documents.clientUserId, req.sqlUser!.id), eq(documents.uploadedByUid, req.sqlUser!.uid)))
          .orderBy(desc(documents.createdAt))
          .limit(80);
    res.json({
      documents: list.map((d) => ({ ...d, hasContent: Boolean(d.contentData), contentData: undefined })),
    });
  });

  app.get('/api/projects/:id/documents', requireSession, async (req: SessionRequest, res: Response) => {
    const id = Number(req.params.id);
    const proj = await db.select().from(surveyProjects).where(eq(surveyProjects.id, id)).limit(1);
    if (proj.length === 0) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    const isPriv = PRIVILEGED_ROLES.has(req.sqlUser!.role);
    if (proj[0].clientUserId !== req.sqlUser!.id && !isPriv) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    const list = isPriv
      ? await db.select().from(documents).where(eq(documents.projectId, id)).orderBy(desc(documents.createdAt))
      : await db
          .select()
          .from(documents)
          .where(and(eq(documents.projectId, id), eq(documents.clientVisible, true)))
          .orderBy(desc(documents.createdAt));
    res.json({
      documents: list.map((d) => ({ ...d, hasContent: Boolean(d.contentData), contentData: undefined })),
    });
  });

  app.post('/api/documents/upload', requireSession, async (req: SessionRequest, res: Response) => {
    try {
      const b = req.body as {
        projectId?: number;
        title?: string;
        fileName?: string;
        folder?: string;
        mimeType?: string;
        sizeBytes?: number;
        clientVisible?: boolean;
        summary?: string;
        contentData?: string;
      };
      const fileName = String(b.fileName || '').trim().slice(0, 180);
      const mimeType = String(b.mimeType || 'application/octet-stream').trim().slice(0, 120);
      if (!fileName) {
        res.status(400).json({ error: 'fileName is required.' });
        return;
      }

      const contentData =
        typeof b.contentData === 'string' && b.contentData.length <= 1_800_000
          ? b.contentData
          : null;

      const isPriv = PRIVILEGED_ROLES.has(req.sqlUser!.role);
      const inserted = await db.transaction(async (tx) => {
        const rows = await tx
          .insert(documents)
          .values({
            projectId: b.projectId ?? null,
            clientUserId: req.sqlUser!.id,
            uploadedByUid: req.sqlUser!.uid,
            uploadedByName: req.sqlUser!.displayName || req.sqlUser!.email,
            title: (b.title || fileName).slice(0, 180),
            fileName,
            folder: (b.folder || 'land_records').slice(0, 40),
            mimeType,
            sizeBytes: Number(b.sizeBytes) || (contentData ? contentData.length : 0),
            version: 1,
            clientVisible: b.clientVisible !== false,
            verified: isPriv,
            summary: b.summary ? b.summary.slice(0, 800) : null,
            storageType: contentData ? 'db_inline' : 'metadata_only',
            contentData,
          })
          .returning();
        await tx.insert(documentVersions).values({
          documentId: rows[0].id,
          versionNumber: 1,
          fileName,
          sizeBytes: rows[0].sizeBytes,
          uploadedByName: rows[0].uploadedByName,
          contentData,
        });
        return rows[0];
      });

      emitRealtimeEvent('document:uploaded', { id: inserted.id, fileName: inserted.fileName });
      res.status(201).json({
        document: { ...inserted, hasContent: Boolean(inserted.contentData), contentData: undefined },
      });
    } catch (err) {
      console.error('Upload doc error:', err);
      res.status(500).json({ error: 'Could not save document.' });
    }
  });

  app.get('/api/documents/:id', requireSession, async (req: SessionRequest, res: Response) => {
    const id = Number(req.params.id);
    const rows = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
    if (rows.length === 0) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    const d = rows[0];
    if (
      d.clientUserId !== req.sqlUser!.id &&
      d.uploadedByUid !== req.sqlUser!.uid &&
      !PRIVILEGED_ROLES.has(req.sqlUser!.role)
    ) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    res.json({ document: d });
  });

  app.get('/api/documents/:id/download', requireSession, async (req: SessionRequest, res: Response) => {
    const id = Number(req.params.id);
    const rows = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
    if (rows.length === 0) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    const d = rows[0];
    if (
      d.clientUserId !== req.sqlUser!.id &&
      d.uploadedByUid !== req.sqlUser!.uid &&
      !PRIVILEGED_ROLES.has(req.sqlUser!.role)
    ) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    if (!d.contentData) {
      res.status(404).json({ error: 'No binary content stored for this metadata-only record.' });
      return;
    }
    res.setHeader('Content-Disposition', `attachment; filename="${d.fileName.replace(/["\\]/g, '_')}"`);
    if (d.contentData.startsWith('data:')) {
      const comma = d.contentData.indexOf(',');
      const b64 = comma >= 0 ? d.contentData.slice(comma + 1) : d.contentData;
      res.setHeader('Content-Type', d.mimeType || 'application/octet-stream');
      res.send(Buffer.from(b64, 'base64'));
      return;
    }
    res.setHeader('Content-Type', d.mimeType || 'text/plain; charset=utf-8');
    res.send(d.contentData);
  });

  app.patch('/api/documents/:id', requireRole(PRIVILEGED_ROLES), async (req: SessionRequest, res: Response) => {
    const id = Number(req.params.id);
    const b = req.body as { verified?: boolean; clientVisible?: boolean };
    const updated = await db
      .update(documents)
      .set({
        ...(typeof b.verified === 'boolean' ? { verified: b.verified } : {}),
        ...(typeof b.clientVisible === 'boolean' ? { clientVisible: b.clientVisible } : {}),
        updatedAt: new Date(),
      })
      .where(eq(documents.id, id))
      .returning();
    if (updated.length === 0) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    res.json({ document: { ...updated[0], contentData: undefined } });
  });

  app.delete('/api/documents/:id', requireSession, async (req: SessionRequest, res: Response) => {
    const id = Number(req.params.id);
    const rows = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
    if (rows.length === 0) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    if (rows[0].uploadedByUid !== req.sqlUser!.uid && !PRIVILEGED_ROLES.has(req.sqlUser!.role)) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    await db.delete(documents).where(eq(documents.id, id));
    res.json({ ok: true });
  });

  // -------------------------------------------------------------------------
  // Notifications & Web Push (Section 13)
  // -------------------------------------------------------------------------
  app.get('/api/notifications', requireSession, async (req: SessionRequest, res: Response) => {
    const list = await db
      .select()
      .from(notifications)
      .where(eq(notifications.recipientUid, req.sqlUser!.uid))
      .orderBy(desc(notifications.createdAt))
      .limit(50);
    res.json({ notifications: list });
  });

  app.post('/api/notifications/:id/read', requireSession, async (req: SessionRequest, res: Response) => {
    const id = Number(req.params.id);
    await db
      .update(notifications)
      .set({ read: true })
      .where(and(eq(notifications.id, id), eq(notifications.recipientUid, req.sqlUser!.uid)));
    res.json({ ok: true });
  });

  app.post('/api/notifications/read-all', requireSession, async (req: SessionRequest, res: Response) => {
    await db
      .update(notifications)
      .set({ read: true })
      .where(eq(notifications.recipientUid, req.sqlUser!.uid));
    res.json({ ok: true });
  });

  app.delete('/api/notifications/:id', requireSession, async (req: SessionRequest, res: Response) => {
    const id = Number(req.params.id);
    await db
      .delete(notifications)
      .where(and(eq(notifications.id, id), eq(notifications.recipientUid, req.sqlUser!.uid)));
    res.json({ ok: true });
  });

  app.get('/api/push/public-key', (_req: Request, res: Response) => {
    res.json({
      configured: isWebPushConfigured(),
      publicKey: getVapidPublicKey() || null,
    });
  });

  app.post('/api/push/subscribe', requireSession, async (req: SessionRequest, res: Response) => {
    const b = req.body as { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
    if (!b.endpoint || !b.keys?.p256dh || !b.keys?.auth) {
      res.status(400).json({ error: 'Valid Web Push subscription payload is required.' });
      return;
    }
    await db
      .insert(pushSubscriptions)
      .values({
        userId: req.sqlUser!.id,
        endpoint: b.endpoint,
        p256dh: b.keys.p256dh,
        authKey: b.keys.auth,
        userAgent: String(req.headers['user-agent'] || '').slice(0, 200),
      })
      .onConflictDoUpdate({
        target: pushSubscriptions.endpoint,
        set: {
          userId: req.sqlUser!.id,
          p256dh: b.keys.p256dh,
          authKey: b.keys.auth,
        },
      });
    res.status(201).json({ ok: true, pushConfigured: isWebPushConfigured() });
  });

  app.post('/api/push/unsubscribe', requireSession, async (req: SessionRequest, res: Response) => {
    const endpoint = String((req.body as { endpoint?: string })?.endpoint || '');
    if (endpoint) {
      await db
        .delete(pushSubscriptions)
        .where(and(eq(pushSubscriptions.endpoint, endpoint), eq(pushSubscriptions.userId, req.sqlUser!.id)));
    }
    res.json({ ok: true });
  });

  // -------------------------------------------------------------------------
  // Admin Config, Users, Services, Pricing, Hours, AI KB & Logs (Section 14)
  // -------------------------------------------------------------------------
  app.get('/api/admin/users', requireRole(PRIVILEGED_ROLES), async (_req: SessionRequest, res: Response) => {
    const list = await db
      .select({
        id: users.id,
        uid: users.uid,
        email: users.email,
        displayName: users.displayName,
        phone: users.phone,
        role: users.role,
        authProvider: users.authProvider,
        emailVerified: users.emailVerified,
        isActive: users.isActive,
        lastLoginAt: users.lastLoginAt,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(desc(users.createdAt))
      .limit(150);
    res.json({ users: list });
  });

  app.patch('/api/admin/users/:id/role', requireRole(ADMIN_ROLES), async (req: SessionRequest, res: Response) => {
    const id = Number(req.params.id);
    const b = req.body as { role?: string; isActive?: boolean };
    const allowedRoles = new Set(['client', 'surveyor', 'staff', 'project_manager', 'admin', 'super_admin']);
    if (b.role && !allowedRoles.has(b.role)) {
      res.status(400).json({ error: 'Invalid role.' });
      return;
    }
    if (b.role === 'super_admin' && req.sqlUser!.role !== 'super_admin') {
      res.status(403).json({ error: 'Only Super Admin can assign super_admin role.' });
      return;
    }
    const updated = await db
      .update(users)
      .set({
        ...(b.role ? { role: b.role } : {}),
        ...(typeof b.isActive === 'boolean' ? { isActive: b.isActive } : {}),
        updatedAt: new Date(),
      })
      .where(eq(users.id, id))
      .returning();
    if (updated.length === 0) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    await db.insert(adminActionLogs).values({
      adminUid: req.sqlUser!.uid,
      adminEmail: req.sqlUser!.email,
      action: 'UPDATE_USER_ROLE',
      targetType: 'users',
      targetId: String(id),
      payloadSummary: JSON.stringify(b),
    });
    res.json({ user: updated[0] });
  });

  app.patch('/api/admin/company', requireRole(ADMIN_ROLES), async (req: SessionRequest, res: Response) => {
    const b = req.body as Record<string, unknown>;
    const updated = await db
      .insert(companySettings)
      .values({
        key: 'global',
        companyName: String(b.companyName || 'S.R. Associates').slice(0, 120),
        tagline: String(b.tagline || 'From Field to Drawing').slice(0, 160),
        ownerName: String(b.ownerName || 'Amir Mulani').slice(0, 100),
        phone: String(b.phone || '+91 99757 65600').slice(0, 40),
        email: String(b.email || 'srassociatesdaund@gmail.com').slice(0, 160),
        directEmail: typeof b.directEmail === 'string' ? b.directEmail.slice(0, 160) : 'amirmulani82@gmail.com',
        address: String(b.address || 'Ganesh Peth, Pune, Maharashtra, 411002').slice(0, 300),
        serviceArea: typeof b.serviceArea === 'string' ? b.serviceArea.slice(0, 240) : null,
        workingHours: String(b.workingHours || 'Mon-Sun 9:00 AM - 6:00 PM').slice(0, 160),
        disclaimer: String(b.disclaimer || '').slice(0, 800),
        updatedByUid: req.sqlUser!.uid,
      })
      .onConflictDoUpdate({
        target: companySettings.key,
        set: {
          companyName: String(b.companyName || 'S.R. Associates').slice(0, 120),
          tagline: String(b.tagline || 'From Field to Drawing').slice(0, 160),
          ownerName: String(b.ownerName || 'Amir Mulani').slice(0, 100),
          phone: String(b.phone || '+91 99757 65600').slice(0, 40),
          email: String(b.email || 'srassociatesdaund@gmail.com').slice(0, 160),
          address: String(b.address || 'Ganesh Peth, Pune, Maharashtra, 411002').slice(0, 300),
          workingHours: String(b.workingHours || 'Mon-Sun 9:00 AM - 6:00 PM').slice(0, 160),
          disclaimer: String(b.disclaimer || '').slice(0, 800),
          updatedByUid: req.sqlUser!.uid,
          updatedAt: new Date(),
        },
      })
        .returning();
    invalidateSurveyGptCache();
    res.json({ company: updated[0] });
  });

  // Admin Notification Settings (Meta WhatsApp Cloud API config status + Admin receiver number)
  app.get('/api/admin/notification-settings', requireRole(ADMIN_ROLES), async (_req: SessionRequest, res: Response) => {
    try {
      await ensureOperationalSchema();
      const cfg = getWhatsAppRuntimeConfig();
      const rows = await db
        .select()
        .from(companySettings)
        .where(eq(companySettings.key, 'global'))
        .limit(1);
      const company = rows[0];
      res.json({
        configured: cfg.configured,
        hasAccessToken: cfg.hasAccessToken,
        hasPhoneNumberId: cfg.hasPhoneNumberId,
        apiVersion: cfg.apiVersion,
        whatsappAdminNumber: company?.whatsappAdminNumber || cfg.defaultAdminNumber,
        whatsappAutoSend: company ? company.whatsappAutoSend !== false : true,
        whatsappVerified: Boolean(company?.whatsappVerified),
        whatsappLastStatus: company?.whatsappLastStatus || (cfg.configured ? 'ready' : 'not_configured'),
        whatsappLastError: company?.whatsappLastError || null,
        whatsappLastTestedAt: company?.whatsappLastTestedAt
          ? company.whatsappLastTestedAt.toISOString()
          : null,
      });
    } catch (err) {
      console.error('Read notification settings error:', err);
      res.status(500).json({ error: 'Could not read notification settings.' });
    }
  });

  app.patch('/api/admin/notification-settings', requireRole(ADMIN_ROLES), async (req: SessionRequest, res: Response) => {
    try {
      await ensureOperationalSchema();
      const b = req.body as { whatsappAdminNumber?: string; whatsappAutoSend?: boolean };
      const normalized = normalizeWhatsAppDigits(b.whatsappAdminNumber || '');
      if (b.whatsappAdminNumber !== undefined && !normalized) {
        res.status(400).json({
          error: 'Enter a valid WhatsApp number including country code (e.g. +91 99757 65600).',
        });
        return;
      }
      const autoSend = b.whatsappAutoSend !== undefined ? Boolean(b.whatsappAutoSend) : true;
      const existing = await db
        .select()
        .from(companySettings)
        .where(eq(companySettings.key, 'global'))
        .limit(1);

      const finalNumber = normalized || existing[0]?.whatsappAdminNumber || getWhatsAppRuntimeConfig().defaultAdminNumber;
      const updated = await db
        .insert(companySettings)
        .values({
          key: 'global',
          companyName: 'S.R. Associates',
          tagline: 'From Field to Drawing',
          ownerName: 'Amir Mulani',
          phone: '+91 99757 65600',
          email: 'srassociatesdaund@gmail.com',
          directEmail: 'amirmulani82@gmail.com',
          address: 'Ganesh Peth, Pune, Maharashtra, 411002',
          workingHours: 'Mon-Sun 9:00 AM - 6:00 PM',
          disclaimer:
            'S.R. Associates is an independent private land-surveying consultancy. Survey drawings are for engineering and planning guidance only.',
          whatsappAdminNumber: finalNumber,
          whatsappAutoSend: autoSend,
          updatedByUid: req.sqlUser!.uid,
        })
        .onConflictDoUpdate({
          target: companySettings.key,
          set: {
            whatsappAdminNumber: finalNumber,
            whatsappAutoSend: autoSend,
            updatedByUid: req.sqlUser!.uid,
            updatedAt: new Date(),
          },
        })
        .returning();

      await db.insert(adminActionLogs).values({
        adminUid: req.sqlUser!.uid,
        adminEmail: req.sqlUser!.email,
        action: 'UPDATE_WHATSAPP_NOTIFICATION_SETTINGS',
        targetType: 'company_settings',
        targetId: 'global',
        payloadSummary: `number=${finalNumber}; autoSend=${autoSend}`,
      });

      res.json({
        ok: true,
        whatsappAdminNumber: updated[0].whatsappAdminNumber,
        whatsappAutoSend: updated[0].whatsappAutoSend,
      });
    } catch (err) {
      console.error('Update notification settings error:', err);
      res.status(500).json({ error: 'Could not save notification settings.' });
    }
  });

  app.post('/api/admin/notification-settings/test', requireRole(ADMIN_ROLES), async (req: SessionRequest, res: Response) => {
    try {
      await ensureOperationalSchema();
      const b = req.body as { whatsappAdminNumber?: string };
      const existing = await db
        .select()
        .from(companySettings)
        .where(eq(companySettings.key, 'global'))
        .limit(1);
      const targetDigits = normalizeWhatsAppDigits(
        b.whatsappAdminNumber || existing[0]?.whatsappAdminNumber || getWhatsAppRuntimeConfig().defaultAdminNumber
      );

      const result = await testWhatsAppCloudConnection(targetDigits);
      const now = new Date();
      await db
        .update(companySettings)
        .set({
          whatsappVerified: result.ok,
          whatsappLastStatus: result.status,
          whatsappLastError: result.ok ? null : (result.error || 'Test failed').slice(0, 500),
          whatsappLastTestedAt: now,
          updatedByUid: req.sqlUser!.uid,
          updatedAt: now,
        })
        .where(eq(companySettings.key, 'global'));

      res.json({
        ok: result.ok,
        status: result.status,
        configured: result.configured,
        messageId: result.messageId || null,
        error: result.error || null,
        testedAt: now.toISOString(),
      });
    } catch (err) {
      console.error('Test notification settings error:', err);
      res.status(500).json({ error: 'Could not run WhatsApp Cloud API test.' });
    }
  });

  app.post('/api/admin/services', requireRole(ADMIN_ROLES), async (req: SessionRequest, res: Response) => {
    const b = req.body as {
      id?: number;
      slug?: string;
      title?: string;
      category?: string;
      shortDesc?: string;
      deliverablesText?: string;
      whoNeedsIt?: string;
      defaultEquipment?: string;
      active?: boolean;
    };
    if (b.id) {
      const updated = await db
        .update(surveyServices)
        .set({
          ...(b.title ? { title: b.title } : {}),
          ...(b.category ? { category: b.category } : {}),
          ...(b.shortDesc ? { shortDesc: b.shortDesc } : {}),
          ...(b.defaultEquipment ? { defaultEquipment: b.defaultEquipment } : {}),
          ...(typeof b.active === 'boolean' ? { active: b.active } : {}),
          updatedAt: new Date(),
        })
        .where(eq(surveyServices.id, b.id))
        .returning();
      invalidateSurveyGptCache();
      res.json({ service: updated[0] });
      return;
    }
    if (!b.title || !b.shortDesc) {
      res.status(400).json({ error: 'title and shortDesc are required.' });
      return;
    }
    const slug = (b.slug || b.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')).slice(0, 60);
    const inserted = await db
      .insert(surveyServices)
      .values({
        slug,
        title: b.title.slice(0, 120),
        category: (b.category || 'Land Surveying').slice(0, 80),
        shortDesc: b.shortDesc.slice(0, 500),
        deliverablesText: b.deliverablesText || null,
        whoNeedsIt: b.whoNeedsIt || null,
        defaultEquipment: b.defaultEquipment || 'Total Station / GNSS-RTK',
      })
      .returning();
    invalidateSurveyGptCache();
    res.status(201).json({ service: inserted[0] });
  });

  app.post('/api/admin/pricing', requireRole(ADMIN_ROLES), async (req: SessionRequest, res: Response) => {
    const b = req.body as {
      serviceName?: string;
      unitLabel?: string;
      basePriceInr?: number;
      ratePerUnitInr?: number;
      taxPct?: number;
      notes?: string;
    };
    if (!b.serviceName) {
      res.status(400).json({ error: 'serviceName is required.' });
      return;
    }
    const saved = await db
      .insert(servicePricing)
      .values({
        serviceName: b.serviceName.slice(0, 120),
        unitLabel: (b.unitLabel || 'per plot').slice(0, 60),
        basePriceInr: Number(b.basePriceInr) || 0,
        ratePerUnitInr: Number(b.ratePerUnitInr) || 0,
        taxPct: Number(b.taxPct) || 18,
        notes: b.notes || null,
      })
      .onConflictDoUpdate({
        target: servicePricing.serviceName,
        set: {
          unitLabel: (b.unitLabel || 'per plot').slice(0, 60),
          basePriceInr: Number(b.basePriceInr) || 0,
          ratePerUnitInr: Number(b.ratePerUnitInr) || 0,
          taxPct: Number(b.taxPct) || 18,
          notes: b.notes || null,
          updatedAt: new Date(),
        },
      })
      .returning();
    invalidateSurveyGptCache();
    res.json({ pricing: saved[0] });
  });

  app.patch('/api/admin/business-hours', requireRole(ADMIN_ROLES), async (req: SessionRequest, res: Response) => {
    const b = req.body as { dayOfWeek?: number; openTime?: string; closeTime?: string; isClosed?: boolean };
    if (typeof b.dayOfWeek !== 'number') {
      res.status(400).json({ error: 'dayOfWeek is required.' });
      return;
    }
    const updated = await db
      .update(businessHours)
      .set({
        ...(b.openTime ? { openTime: b.openTime } : {}),
        ...(b.closeTime ? { closeTime: b.closeTime } : {}),
        ...(typeof b.isClosed === 'boolean' ? { isClosed: b.isClosed } : {}),
      })
      .where(eq(businessHours.dayOfWeek, b.dayOfWeek))
      .returning();
    invalidateSurveyGptCache();
    res.json({ day: updated[0] });
  });

  app.get('/api/admin/ai-knowledge', requireRole(PRIVILEGED_ROLES), async (_req: SessionRequest, res: Response) => {
    const [sources, usage] = await Promise.all([
      db.select().from(aiKnowledgeSources).orderBy(desc(aiKnowledgeSources.updatedAt)),
      db.select().from(aiUsageLogs).orderBy(desc(aiUsageLogs.createdAt)).limit(60),
    ]);
    res.json({ sources, usage });
  });

  app.post('/api/admin/ai-knowledge', requireRole(PRIVILEGED_ROLES), async (req: SessionRequest, res: Response) => {
    const b = req.body as { id?: number; title?: string; category?: string; content?: string; enabled?: boolean };
    if (b.id) {
      const updated = await db
        .update(aiKnowledgeSources)
        .set({
          ...(b.title ? { title: b.title } : {}),
          ...(b.category ? { category: b.category } : {}),
          ...(b.content ? { content: b.content } : {}),
          ...(typeof b.enabled === 'boolean' ? { enabled: b.enabled } : {}),
          updatedByUid: req.sqlUser!.uid,
          updatedAt: new Date(),
        })
        .where(eq(aiKnowledgeSources.id, b.id))
        .returning();
      invalidateSurveyGptCache();
      res.json({ source: updated[0] });
      return;
    }
    if (!b.title || !b.content) {
      res.status(400).json({ error: 'title and content are required.' });
      return;
    }
    const inserted = await db
      .insert(aiKnowledgeSources)
      .values({
        title: b.title.slice(0, 160),
        category: (b.category || 'general').slice(0, 40),
        content: b.content.slice(0, 6000),
        enabled: true,
        updatedByUid: req.sqlUser!.uid,
      })
      .returning();
    invalidateSurveyGptCache();
    res.status(201).json({ source: inserted[0] });
  });

  app.get('/api/admin/logs', requireRole(PRIVILEGED_ROLES), async (_req: SessionRequest, res: Response) => {
    const [audit, adminActions, errors, events] = await Promise.all([
      db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(80),
      db.select().from(adminActionLogs).orderBy(desc(adminActionLogs.createdAt)).limit(80),
      db.select().from(appErrorLogs).orderBy(desc(appErrorLogs.createdAt)).limit(60),
      db.select().from(systemEvents).orderBy(desc(systemEvents.createdAt)).limit(60),
    ]);
    res.json({ auditLogs: audit, adminActionLogs: adminActions, errorLogs: errors, systemEvents: events });
  });

  app.post('/api/logs/client-error', async (req: SessionRequest, res: Response) => {
    const b = req.body as { route?: string; message?: string; stack?: string };
    if (b.message) {
      await db
        .insert(appErrorLogs)
        .values({
          route: (b.route || '/').slice(0, 160),
          source: 'client',
          message: String(b.message).slice(0, 600),
          stack: b.stack ? String(b.stack).slice(0, 1500) : null,
        })
        .catch(() => undefined);
    }
    res.json({ ok: true });
  });

  // -------------------------------------------------------------------------
  // Two-Step Protected Super-Admin System Reset (Section 15)
  // -------------------------------------------------------------------------
  const SUPER_ONLY = new Set(['super_admin']);

  app.get('/api/admin/reset/preview', requireRole(SUPER_ONLY), async (req: SessionRequest, res: Response) => {
    const scope = String(req.query.scope || 'demo_data');
    const items: Array<{ table: string; id: number; label: string }> = [];

    if (scope === 'demo_data') {
      const [reqs, projs, quotes, scheds] = await Promise.all([
        db.select().from(surveyRequests).where(eq(surveyRequests.isDemo, true)),
        db.select().from(surveyProjects).where(eq(surveyProjects.isDemo, true)),
        db.select().from(quotations).where(and(eq(quotations.isDemo, true))),
        db.select().from(surveySchedules).where(eq(surveySchedules.isDemo, true)),
      ]);
      reqs.forEach((r) => items.push({ table: 'survey_requests', id: r.id, label: `${r.referenceId} (${r.clientName})` }));
      projs.forEach((p) => items.push({ table: 'survey_projects', id: p.id, label: `${p.code} (${p.title})` }));
      quotes
        .filter((q) => q.status !== 'approved') // Approved quotations are permanently protected!
        .forEach((q) => items.push({ table: 'quotations', id: q.id, label: `${q.quoteNumber} (${q.clientName})` }));
      scheds.forEach((s) => items.push({ table: 'survey_schedules', id: s.id, label: `${s.title} (${s.visitDate})` }));
    } else if (scope === 'pending_requests') {
      const reqs = await db.select().from(surveyRequests).where(eq(surveyRequests.status, 'pending'));
      reqs.forEach((r) => items.push({ table: 'survey_requests', id: r.id, label: `${r.referenceId} — ${r.clientName}` }));
    } else if (scope === 'temp_schedules') {
      const scheds = await db
        .select()
        .from(surveySchedules)
        .where(inArray(surveySchedules.status, ['scheduled', 'cancelled']));
      scheds.forEach((s) => items.push({ table: 'survey_schedules', id: s.id, label: `${s.title} (${s.visitDate})` }));
    }

    res.json({ scope, items });
  });

  app.post('/api/admin/reset/verify-password', requireRole(SUPER_ONLY), async (req: SessionRequest, res: Response) => {
    const b = req.body as { password?: string; idToken?: string };
    const uRows = await db.select().from(users).where(eq(users.id, req.sqlUser!.id)).limit(1);
    if (uRows.length === 0) {
      res.status(401).json({ error: 'Account not found.' });
      return;
    }
    const u = uRows[0];

    let verified = false;
    if (b.password) {
      const envMatch = matchesEnvAdminCredentials(u.email, b.password);
      if (envMatch.envConfigured && envMatch.emailMatches) {
        verified = envMatch.passwordMatches;
      } else {
        verified = verifyPassword(b.password, u.passwordHash, u.passwordSalt);
      }
    } else if (b.idToken) {
      try {
        const decoded = await adminAuth.verifyIdToken(b.idToken);
        verified = decoded.uid === u.uid && Boolean(decoded.email_verified);
      } catch {
        verified = false;
      }
    }

    if (!verified) {
      res.status(401).json({ error: 'Super Admin credential verification failed.' });
      return;
    }

    const resetToken = signHmacPayload(
      { uid: u.uid, purpose: 'super_admin_reset' },
      5 * 60 * 1000
    );
    res.json({ ok: true, resetToken, expiresInSec: 300 });
  });

  app.post('/api/admin/reset/execute', requireRole(SUPER_ONLY), async (req: SessionRequest, res: Response) => {
    const b = req.body as {
      resetToken?: string;
      confirmationPhrase?: string;
      scope?: string;
    };
    if (b.confirmationPhrase?.trim() !== 'RESET PROJECT DATA') {
      res.status(400).json({ error: 'Type exact confirmation phrase "RESET PROJECT DATA".' });
      return;
    }
    const verified = b.resetToken
      ? verifyHmacPayload<{ uid: string; purpose: string }>(b.resetToken)
      : null;
    if (!verified || verified.purpose !== 'super_admin_reset' || verified.uid !== req.sqlUser!.uid) {
      res.status(401).json({ error: 'Invalid or expired reset verification token. Re-verify first.' });
      return;
    }

    const scope = b.scope || 'demo_data';
    let deletedCount = 0;

    await db.transaction(async (tx) => {
      if (scope === 'demo_data') {
        const d1 = await tx.delete(surveySchedules).where(eq(surveySchedules.isDemo, true)).returning();
        const d2 = await tx
          .delete(quotations)
          .where(and(eq(quotations.isDemo, true), inArray(quotations.status, ['draft', 'sent', 'rejected'])))
          .returning();
        const d3 = await tx.delete(surveyProjects).where(eq(surveyProjects.isDemo, true)).returning();
        const d4 = await tx.delete(surveyRequests).where(eq(surveyRequests.isDemo, true)).returning();
        deletedCount = d1.length + d2.length + d3.length + d4.length;
      } else if (scope === 'pending_requests') {
        const d = await tx.delete(surveyRequests).where(eq(surveyRequests.status, 'pending')).returning();
        deletedCount = d.length;
      } else if (scope === 'temp_schedules') {
        const d = await tx
          .delete(surveySchedules)
          .where(inArray(surveySchedules.status, ['scheduled', 'cancelled']))
          .returning();
        deletedCount = d.length;
      }

      await tx.insert(auditLogs).values({
        actorUid: req.sqlUser!.uid,
        actorEmail: req.sqlUser!.email,
        action: 'SUPER_ADMIN_CONTROLLED_RESET',
        entityType: scope,
        entityId: scope,
        details: `Deleted ${deletedCount} records under scope ${scope}`,
      });
      await tx.insert(adminActionLogs).values({
        adminUid: req.sqlUser!.uid,
        adminEmail: req.sqlUser!.email,
        action: 'CONTROLLED_RESET',
        targetType: scope,
        targetId: scope,
        payloadSummary: `deletedCount=${deletedCount}`,
      });
      await tx.insert(systemEvents).values({
        eventType: 'CONTROLLED_RESET',
        severity: 'warn',
        message: `Super Admin executed controlled reset (${scope}): ${deletedCount} records deleted.`,
      });
    });

    emitRealtimeEvent('system:reset', { scope, deletedCount });
    res.json({ ok: true, deletedCount, scope });
  });
}
