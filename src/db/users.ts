import { desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  auditLogs,
  quotations,
  surveyProjects,
  surveyRequests,
  userPreferences,
  users,
} from './schema.ts';

const BOOTSTRAP_SUPER_ADMIN_EMAIL = 'shahidmulani500@gmail.com';

export async function getOrCreateSqlUser(
  uid: string,
  email: string,
  displayName?: string | null,
  emailVerified?: boolean
) {
  try {
    const isBootstrapAdmin =
      Boolean(emailVerified) &&
      email.toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL.toLowerCase();

    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName ?? null,
        role: isBootstrapAdmin ? 'super_admin' : 'client',
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          displayName: displayName ?? null,
          updatedAt: new Date(),
          ...(isBootstrapAdmin ? { role: 'super_admin' } : {}),
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getUserPreferencesByUid(uid: string) {
  try {
    const rows = await db
      .select({
        language: userPreferences.language,
        defaultAreaUnit: userPreferences.defaultAreaUnit,
        notificationsEnabled: userPreferences.notificationsEnabled,
        pushEnabled: userPreferences.pushEnabled,
        soundEnabled: userPreferences.soundEnabled,
        swipeEnabled: userPreferences.swipeEnabled,
        compactDashboard: userPreferences.compactDashboard,
        updatedAt: userPreferences.updatedAt,
      })
      .from(userPreferences)
      .innerJoin(users, eq(userPreferences.userId, users.id))
      .where(eq(users.uid, uid))
      .limit(1);

    return rows[0] ?? null;
  } catch (error) {
    console.error('Database preferences fetch failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function upsertUserPreferences(
  userId: number,
  prefs: {
    language?: string;
    defaultAreaUnit?: string;
    notificationsEnabled?: boolean;
    pushEnabled?: boolean;
    soundEnabled?: boolean;
    swipeEnabled?: boolean;
    compactDashboard?: boolean;
  }
) {
  try {
    const result = await db
      .insert(userPreferences)
      .values({
        userId,
        language: prefs.language ?? 'en',
        defaultAreaUnit: prefs.defaultAreaUnit ?? 'guntha',
        notificationsEnabled: prefs.notificationsEnabled ?? true,
        pushEnabled: prefs.pushEnabled ?? false,
        soundEnabled: prefs.soundEnabled ?? true,
        swipeEnabled: prefs.swipeEnabled ?? true,
        compactDashboard: prefs.compactDashboard ?? false,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: userPreferences.userId,
        set: {
          ...(prefs.language !== undefined ? { language: prefs.language } : {}),
          ...(prefs.defaultAreaUnit !== undefined ? { defaultAreaUnit: prefs.defaultAreaUnit } : {}),
          ...(prefs.notificationsEnabled !== undefined
            ? { notificationsEnabled: prefs.notificationsEnabled }
            : {}),
          ...(prefs.pushEnabled !== undefined ? { pushEnabled: prefs.pushEnabled } : {}),
          ...(prefs.soundEnabled !== undefined ? { soundEnabled: prefs.soundEnabled } : {}),
          ...(prefs.swipeEnabled !== undefined ? { swipeEnabled: prefs.swipeEnabled } : {}),
          ...(prefs.compactDashboard !== undefined ? { compactDashboard: prefs.compactDashboard } : {}),
          updatedAt: new Date(),
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Database preferences upsert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getSurveyRequestsForUid(uid: string, isPrivileged: boolean) {
  try {
    if (isPrivileged) {
      return await db
        .select()
        .from(surveyRequests)
        .orderBy(desc(surveyRequests.createdAt))
        .limit(100);
    }

    return await db
      .select({
        id: surveyRequests.id,
        referenceId: surveyRequests.referenceId,
        clientName: surveyRequests.clientName,
        phone: surveyRequests.phone,
        email: surveyRequests.email,
        surveyType: surveyRequests.surveyType,
        location: surveyRequests.location,
        lat: surveyRequests.lat,
        lng: surveyRequests.lng,
        areaValue: surveyRequests.areaValue,
        areaUnit: surveyRequests.areaUnit,
        preferredDate: surveyRequests.preferredDate,
        notes: surveyRequests.notes,
        status: surveyRequests.status,
        isDemo: surveyRequests.isDemo,
        createdAt: surveyRequests.createdAt,
        updatedAt: surveyRequests.updatedAt,
      })
      .from(surveyRequests)
      .innerJoin(users, eq(surveyRequests.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(surveyRequests.createdAt))
      .limit(100);
  } catch (error) {
    console.error('Database survey requests query failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function createSurveyRequestRecord(input: {
  referenceId: string;
  userId: number;
  clientName: string;
  phone: string;
  email?: string | null;
  surveyType: string;
  location: string;
  lat?: number | null;
  lng?: number | null;
  areaValue?: string | null;
  areaUnit?: string | null;
  preferredDate?: string | null;
  notes?: string | null;
}) {
  try {
    const result = await db
      .insert(surveyRequests)
      .values({
        referenceId: input.referenceId,
        userId: input.userId,
        clientName: input.clientName,
        phone: input.phone,
        email: input.email ?? null,
        surveyType: input.surveyType,
        location: input.location,
        lat: input.lat ?? null,
        lng: input.lng ?? null,
        areaValue: input.areaValue ?? null,
        areaUnit: input.areaUnit ?? null,
        preferredDate: input.preferredDate ?? null,
        notes: input.notes ?? null,
        status: 'pending',
        isDemo: false,
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Database survey request insert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getSurveyProjectsForUid(uid: string, isPrivileged: boolean) {
  try {
    if (isPrivileged) {
      return await db
        .select()
        .from(surveyProjects)
        .orderBy(desc(surveyProjects.createdAt))
        .limit(100);
    }

    return await db
      .select({
        id: surveyProjects.id,
        code: surveyProjects.code,
        title: surveyProjects.title,
        clientName: surveyProjects.clientName,
        surveyType: surveyProjects.surveyType,
        location: surveyProjects.location,
        lat: surveyProjects.lat,
        lng: surveyProjects.lng,
        areaText: surveyProjects.areaText,
        status: surveyProjects.status,
        progressPct: surveyProjects.progressPct,
        assignedSurveyorName: surveyProjects.assignedSurveyorName,
        assignedEquipment: surveyProjects.assignedEquipment,
        scheduledDate: surveyProjects.scheduledDate,
        summary: surveyProjects.summary,
        isDemo: surveyProjects.isDemo,
        createdAt: surveyProjects.createdAt,
        updatedAt: surveyProjects.updatedAt,
      })
      .from(surveyProjects)
      .innerJoin(users, eq(surveyProjects.clientUserId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(surveyProjects.createdAt))
      .limit(100);
  } catch (error) {
    console.error('Database projects query failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getQuotationsForUid(uid: string, isPrivileged: boolean) {
  try {
    if (isPrivileged) {
      return await db
        .select()
        .from(quotations)
        .orderBy(desc(quotations.createdAt))
        .limit(100);
    }

    return await db
      .select({
        id: quotations.id,
        quoteNumber: quotations.quoteNumber,
        clientName: quotations.clientName,
        projectCode: quotations.projectCode,
        surveyType: quotations.surveyType,
        areaText: quotations.areaText,
        totalAmount: quotations.totalAmount,
        currency: quotations.currency,
        status: quotations.status,
        verifiedBy: quotations.verifiedBy,
        notes: quotations.notes,
        createdAt: quotations.createdAt,
        updatedAt: quotations.updatedAt,
      })
      .from(quotations)
      .innerJoin(users, eq(quotations.clientUserId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(quotations.createdAt))
      .limit(100);
  } catch (error) {
    console.error('Database quotations query failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function recordSqlAudit(input: {
  actorUid: string;
  actorEmail?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: string | null;
}) {
  try {
    await db.insert(auditLogs).values({
      actorUid: input.actorUid,
      actorEmail: input.actorEmail ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      details: input.details ?? null,
    });
  } catch (error) {
    console.error('Database audit log insert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}
