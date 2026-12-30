import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  addDoc,
  deleteDoc,
  where,
  writeBatch,
  type QueryConstraint,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import type {
  AiAgentConfig,
  AiKnowledgeDoc,
  AiMessage,
  AiSession,
  AuditLog,
  BusinessSettings,
  EquipmentItem,
  GisLayer,
  NotificationItem,
  NotificationType,
  Project,
  ProjectDocument,
  ProjectUpdate,
  Quotation,
  ScheduleItem,
  StaffMember,
  SurveyRequest,
  UserProfile,
} from '../types/platform';

function makeSafeId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function clampStr(v: unknown, max: number): string {
  return String(v ?? '').trim().slice(0, max);
}

// ---------------------------------------------------------------------------
// Audit Logging (Append-Only Immutable)
// ---------------------------------------------------------------------------
export async function logAudit(
  action: string,
  targetType: string,
  targetId = '',
  details = ''
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const logId = makeSafeId('log');
  try {
    await setDoc(doc(db, 'auditLogs', logId), {
      actorUid: user.uid,
      actorEmail: clampStr(user.email || 'unknown', 200),
      action: clampStr(action, 120),
      targetType: clampStr(targetType, 80),
      targetId: clampStr(targetId, 128),
      details: clampStr(details, 1500),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Audit log write skipped:', err);
  }
}

export async function listAuditLogs(max = 80): Promise<AuditLog[]> {
  try {
    const q = query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(max));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLog, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'auditLogs');
  }
}

// ---------------------------------------------------------------------------
// Deduplicated Notifications
// ---------------------------------------------------------------------------
export async function createNotification(input: {
  recipientUid: string;
  dedupeKey?: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
}): Promise<void> {
  try {
    const id = input.dedupeKey
      ? `ntf_${input.dedupeKey.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 100)}`
      : makeSafeId('ntf');
    const ref = doc(db, 'notifications', id);
    if (input.dedupeKey) {
      const existing = await getDoc(ref);
      if (existing.exists()) return; // Prevent duplicate notification
    }
    await setDoc(ref, {
      recipientUid: input.recipientUid,
      dedupeKey: clampStr(input.dedupeKey || id, 160),
      type: input.type,
      title: clampStr(input.title, 160),
      message: clampStr(input.message, 600),
      link: clampStr(input.link || '', 200),
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Notification creation skipped:', err);
  }
}

export async function markNotificationRead(id: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', id), { read: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${id}`);
  }
}

export async function deleteNotification(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'notifications', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `notifications/${id}`);
  }
}

// ---------------------------------------------------------------------------
// Users (Admin View)
// ---------------------------------------------------------------------------
export async function listUsers(max = 100): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'users'), limit(max));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as UserProfile), uid: d.id }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function updateUserRole(uid: string, role: UserProfile['role']): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), { role, updatedAt: serverTimestamp() });
    await logAudit('UPDATE_USER_ROLE', 'users', uid, `Changed role to ${role}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

// ---------------------------------------------------------------------------
// Survey Requests
// ---------------------------------------------------------------------------
export async function createSurveyRequest(data: {
  clientName: string;
  phone: string;
  email?: string;
  surveyType: string;
  location: string;
  lat?: number;
  lng?: number;
  areaValue?: string;
  areaUnit?: string;
  preferredDate?: string;
  notes?: string;
  isDemo?: boolean;
}): Promise<{ id: string; referenceId: string }> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in to submit an online tracked survey request.');
  const id = makeSafeId('req');
  const referenceId = `SR-REQ-${Date.now().toString().slice(-6)}`;
  try {
    await setDoc(doc(db, 'surveyRequests', id), {
      referenceId,
      clientUid: user.uid,
      clientName: clampStr(data.clientName, 120),
      phone: clampStr(data.phone, 30),
      email: clampStr(data.email || user.email || '', 160),
      surveyType: clampStr(data.surveyType, 120),
      location: clampStr(data.location, 240),
      ...(typeof data.lat === 'number' && Number.isFinite(data.lat) ? { lat: data.lat } : {}),
      ...(typeof data.lng === 'number' && Number.isFinite(data.lng) ? { lng: data.lng } : {}),
      areaValue: clampStr(data.areaValue || '', 40),
      areaUnit: clampStr(data.areaUnit || '', 30),
      preferredDate: clampStr(data.preferredDate || '', 40),
      notes: clampStr(data.notes || '', 1500),
      status: 'pending',
      isDemo: Boolean(data.isDemo),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await createNotification({
      recipientUid: user.uid,
      dedupeKey: `req_created_${id}`,
      type: 'request',
      title: 'Survey Request Received',
      message: `Reference ${referenceId} (${data.surveyType} — ${data.location}) has been submitted.`,
      link: '/portal',
    });
    await logAudit('CREATE_SURVEY_REQUEST', 'surveyRequests', id, `${referenceId} - ${data.surveyType}`);
    return { id, referenceId };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `surveyRequests/${id}`);
  }
}

export async function listSurveyRequests(isAdmin: boolean, max = 80): Promise<SurveyRequest[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  try {
    const constraints: QueryConstraint[] = isAdmin
      ? [orderBy('createdAt', 'desc'), limit(max)]
      : [where('clientUid', '==', uid), limit(max)];
    const snap = await getDocs(query(collection(db, 'surveyRequests'), ...constraints));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SurveyRequest, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'surveyRequests');
  }
}

export async function updateSurveyRequestStatus(
  id: string,
  clientUid: string,
  status: SurveyRequest['status'],
  projectId?: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'surveyRequests', id), {
      status,
      ...(projectId ? { projectId } : {}),
      updatedAt: serverTimestamp(),
    });
    await createNotification({
      recipientUid: clientUid,
      dedupeKey: `req_status_${id}_${status}`,
      type: 'request',
      title: `Request ${status.charAt(0).toUpperCase() + status.slice(1)}`,
      message: `Your survey request status has been updated to "${status}".`,
      link: '/portal',
    });
    await logAudit('UPDATE_REQUEST_STATUS', 'surveyRequests', id, `Status -> ${status}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `surveyRequests/${id}`);
  }
}

// ---------------------------------------------------------------------------
// Projects & Subcollections (Updates, Documents, GIS Layers)
// ---------------------------------------------------------------------------
export async function createProject(data: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const id = makeSafeId('prj');
  try {
    await setDoc(doc(db, 'projects', id), {
      code: clampStr(data.code || `SRA-${Date.now().toString().slice(-4)}`, 40),
      title: clampStr(data.title, 160),
      clientUid: data.clientUid,
      clientName: clampStr(data.clientName, 120),
      surveyType: clampStr(data.surveyType, 120),
      location: clampStr(data.location, 240),
      ...(typeof data.lat === 'number' && Number.isFinite(data.lat) ? { lat: data.lat } : {}),
      ...(typeof data.lng === 'number' && Number.isFinite(data.lng) ? { lng: data.lng } : {}),
      areaText: clampStr(data.areaText || '', 80),
      status: data.status,
      progressPct: Math.max(0, Math.min(100, Number(data.progressPct) || 0)),
      assignedSurveyorId: clampStr(data.assignedSurveyorId || '', 128),
      assignedSurveyorName: clampStr(data.assignedSurveyorName || '', 120),
      assignedEquipment: clampStr(data.assignedEquipment || '', 240),
      scheduledDate: clampStr(data.scheduledDate || '', 40),
      summary: clampStr(data.summary || '', 1500),
      isDemo: Boolean(data.isDemo),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await createNotification({
      recipientUid: data.clientUid,
      dedupeKey: `proj_created_${id}`,
      type: 'project',
      title: 'Project Created',
      message: `Project ${data.code}: ${data.title} is now active in your Client Portal.`,
      link: '/portal',
    });
    await logAudit('CREATE_PROJECT', 'projects', id, `${data.code} - ${data.title}`);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${id}`);
  }
}

export async function listProjects(isAdmin: boolean, max = 80): Promise<Project[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  try {
    const constraints: QueryConstraint[] = isAdmin
      ? [orderBy('createdAt', 'desc'), limit(max)]
      : [where('clientUid', '==', uid), limit(max)];
    const snap = await getDocs(query(collection(db, 'projects'), ...constraints));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Project, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'projects');
  }
}

export async function updateProject(
  id: string,
  clientUid: string,
  patch: Partial<Pick<Project, 'title' | 'surveyType' | 'location' | 'lat' | 'lng' | 'areaText' | 'status' | 'progressPct' | 'assignedSurveyorId' | 'assignedSurveyorName' | 'assignedEquipment' | 'scheduledDate' | 'summary'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'projects', id), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
    if (patch.status) {
      await createNotification({
        recipientUid: clientUid,
        dedupeKey: `proj_status_${id}_${patch.status}_${patch.progressPct ?? ''}`,
        type: 'project',
        title: `Project Update: ${patch.status.replace('_', ' ')}`,
        message: `Your project progressed to ${patch.status.replace('_', ' ')}${patch.progressPct !== undefined ? ` (${patch.progressPct}%)` : ''}.`,
        link: '/portal',
      });
    }
    await logAudit('UPDATE_PROJECT', 'projects', id, JSON.stringify(patch).slice(0, 600));
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${id}`);
  }
}

export async function addProjectUpdate(
  projectId: string,
  clientUid: string,
  data: { stage: string; note: string; coordinatesNote?: string; clientVisible: boolean }
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const updateId = makeSafeId('upd');
  try {
    await setDoc(doc(db, 'projects', projectId, 'updates', updateId), {
      authorUid: user.uid,
      authorName: clampStr(user.displayName || user.email || 'S.R. Associates', 120),
      stage: clampStr(data.stage, 60),
      note: clampStr(data.note, 1500),
      coordinatesNote: clampStr(data.coordinatesNote || '', 240),
      clientVisible: data.clientVisible,
      createdAt: serverTimestamp(),
    });
    if (data.clientVisible) {
      await createNotification({
        recipientUid: clientUid,
        dedupeKey: `proj_upd_${updateId}`,
        type: 'project',
        title: `Field Update: ${data.stage}`,
        message: clampStr(data.note, 220),
        link: '/portal',
      });
    }
    await logAudit('ADD_PROJECT_UPDATE', 'projects/updates', `${projectId}/${updateId}`, data.stage);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${projectId}/updates/${updateId}`);
  }
}

export async function listProjectUpdates(projectId: string, isAdmin: boolean): Promise<ProjectUpdate[]> {
  try {
    const constraints: QueryConstraint[] = isAdmin
      ? [orderBy('createdAt', 'desc'), limit(50)]
      : [where('clientVisible', '==', true), limit(50)];
    const snap = await getDocs(query(collection(db, 'projects', projectId, 'updates'), ...constraints));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProjectUpdate, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `projects/${projectId}/updates`);
  }
}

export async function addProjectDocument(
  projectId: string,
  clientUid: string,
  isAdmin: boolean,
  data: Omit<ProjectDocument, 'id' | 'uploadedByUid' | 'uploadedByName' | 'createdAt' | 'verified'> & { verified?: boolean }
): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required to upload documents.');
  const docId = makeSafeId('doc');
  try {
    await setDoc(doc(db, 'projects', projectId, 'documents', docId), {
      fileName: clampStr(data.fileName, 180),
      folder: data.folder,
      mimeType: clampStr(data.mimeType || 'application/octet-stream', 120),
      sizeBytes: Math.max(0, Math.min(52428800, Number(data.sizeBytes) || 0)),
      version: Math.max(1, Number(data.version) || 1),
      uploadedByUid: user.uid,
      uploadedByName: clampStr(user.displayName || user.email || 'User', 120),
      clientVisible: data.clientVisible,
      verified: isAdmin ? Boolean(data.verified) : false,
      summary: clampStr(data.summary || '', 1200),
      ...(data.contentPreview ? { contentPreview: data.contentPreview.slice(0, 240000) } : {}),
      storageType: data.storageType,
      createdAt: serverTimestamp(),
    });
    if (isAdmin && data.clientVisible) {
      await createNotification({
        recipientUid: clientUid,
        dedupeKey: `doc_${docId}`,
        type: 'document',
        title: 'New Document Available',
        message: `"${data.fileName}" has been added to your project folder.`,
        link: '/portal',
      });
    }
    await logAudit('UPLOAD_DOCUMENT', 'projects/documents', `${projectId}/${docId}`, data.fileName);
    return docId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${projectId}/documents/${docId}`);
  }
}

export async function listProjectDocuments(projectId: string, isAdmin: boolean): Promise<ProjectDocument[]> {
  try {
    const constraints: QueryConstraint[] = isAdmin
      ? [orderBy('createdAt', 'desc'), limit(50)]
      : [where('clientVisible', '==', true), limit(50)];
    const snap = await getDocs(query(collection(db, 'projects', projectId, 'documents'), ...constraints));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProjectDocument, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `projects/${projectId}/documents`);
  }
}

export async function toggleDocumentVerified(
  projectId: string,
  docId: string,
  verified: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'projects', projectId, 'documents', docId), { verified });
    await logAudit('VERIFY_DOCUMENT', 'projects/documents', `${projectId}/${docId}`, `verified=${verified}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${projectId}/documents/${docId}`);
  }
}

export async function addGisLayer(
  projectId: string,
  data: Omit<GisLayer, 'id' | 'createdAt'>
): Promise<string> {
  const id = makeSafeId('gis');
  try {
    await setDoc(doc(db, 'projects', projectId, 'gisLayers', id), {
      projectId,
      clientUid: data.clientUid || '',
      name: clampStr(data.name, 160),
      sourceFormat: data.sourceFormat,
      verified: Boolean(data.verified),
      centerLat: data.centerLat,
      centerLng: data.centerLng,
      featureCount: data.featureCount,
      ...(data.geojsonData ? { geojsonData: data.geojsonData.slice(0, 240000) } : {}),
      equipmentUsed: clampStr(data.equipmentUsed || '', 120),
      uploadedByName: clampStr(data.uploadedByName || auth.currentUser?.displayName || 'Surveyor', 120),
      createdAt: serverTimestamp(),
    });
    await logAudit('ADD_GIS_LAYER', 'projects/gisLayers', `${projectId}/${id}`, data.name);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${projectId}/gisLayers/${id}`);
  }
}

export async function listGisLayers(projectId: string): Promise<GisLayer[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'projects', projectId, 'gisLayers'), limit(30))
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GisLayer, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `projects/${projectId}/gisLayers`);
  }
}

// ---------------------------------------------------------------------------
// Quotations
// ---------------------------------------------------------------------------
export async function createQuotation(
  data: Omit<Quotation, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = makeSafeId('quo');
  try {
    await setDoc(doc(db, 'quotations', id), {
      quoteNumber: clampStr(data.quoteNumber || `SR-Q-${Date.now().toString().slice(-5)}`, 64),
      clientUid: data.clientUid,
      clientName: clampStr(data.clientName, 120),
      projectId: clampStr(data.projectId || '', 128),
      requestId: clampStr(data.requestId || '', 128),
      surveyType: clampStr(data.surveyType, 120),
      location: clampStr(data.location, 240),
      areaText: clampStr(data.areaText || '', 80),
      subtotal: Math.max(0, Number(data.subtotal) || 0),
      taxAmount: Math.max(0, Number(data.taxAmount) || 0),
      totalAmount: Math.max(0, Number(data.totalAmount) || 0),
      currency: clampStr(data.currency || 'INR', 8),
      lineItemsSummary: clampStr(data.lineItemsSummary || '', 2000),
      notes: clampStr(data.notes || '', 1200),
      status: data.status,
      humanVerified: Boolean(data.humanVerified),
      verifiedBy: clampStr(data.verifiedBy || '', 120),
      aiAssisted: Boolean(data.aiAssisted),
      isDemo: Boolean(data.isDemo),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (data.status === 'sent' && data.humanVerified) {
      await createNotification({
        recipientUid: data.clientUid,
        dedupeKey: `quo_sent_${id}`,
        type: 'quotation',
        title: 'Verified Quotation Ready',
        message: `Quotation ${data.quoteNumber} (INR ${data.totalAmount.toLocaleString('en-IN')}) is ready for your review.`,
        link: '/portal',
      });
    }
    await logAudit('CREATE_QUOTATION', 'quotations', id, `${data.quoteNumber} (${data.status})`);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `quotations/${id}`);
  }
}

export async function listQuotations(isAdmin: boolean, max = 80): Promise<Quotation[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  try {
    const constraints: QueryConstraint[] = isAdmin
      ? [orderBy('createdAt', 'desc'), limit(max)]
      : [where('clientUid', '==', uid), limit(max)];
    const snap = await getDocs(query(collection(db, 'quotations'), ...constraints));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Quotation, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'quotations');
  }
}

export async function updateQuotationStatus(
  id: string,
  clientUid: string,
  status: Quotation['status'],
  extra?: Partial<Pick<Quotation, 'humanVerified' | 'verifiedBy'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'quotations', id), {
      status,
      ...(extra || {}),
      updatedAt: serverTimestamp(),
    });
    await createNotification({
      recipientUid: clientUid,
      dedupeKey: `quo_${id}_${status}`,
      type: 'quotation',
      title: `Quotation ${status.charAt(0).toUpperCase() + status.slice(1)}`,
      message: `Quotation status is now "${status}".`,
      link: '/portal',
    });
    await logAudit('UPDATE_QUOTATION_STATUS', 'quotations', id, `status=${status}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `quotations/${id}`);
  }
}

// ---------------------------------------------------------------------------
// Staff, Equipment & Schedules
// ---------------------------------------------------------------------------
export async function listStaff(): Promise<StaffMember[]> {
  try {
    const snap = await getDocs(query(collection(db, 'staff'), limit(50)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StaffMember, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'staff');
  }
}

export async function upsertStaffMember(data: Omit<StaffMember, 'id' | 'createdAt' | 'updatedAt'>, existingId?: string): Promise<string> {
  const id = existingId || makeSafeId('stf');
  try {
    if (existingId) {
      await updateDoc(doc(db, 'staff', id), {
        name: clampStr(data.name, 120),
        role: clampStr(data.role, 80),
        phone: clampStr(data.phone, 30),
        email: clampStr(data.email || '', 160),
        specialization: clampStr(data.specialization || '', 200),
        active: data.active,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'staff', id), {
        name: clampStr(data.name, 120),
        role: clampStr(data.role, 80),
        phone: clampStr(data.phone, 30),
        email: clampStr(data.email || '', 160),
        specialization: clampStr(data.specialization || '', 200),
        active: data.active,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await logAudit(existingId ? 'UPDATE_STAFF' : 'CREATE_STAFF', 'staff', id, data.name);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `staff/${id}`);
  }
}

export async function listEquipment(): Promise<EquipmentItem[]> {
  try {
    const snap = await getDocs(query(collection(db, 'equipment'), limit(50)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EquipmentItem, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'equipment');
  }
}

export async function upsertEquipment(
  data: Omit<EquipmentItem, 'id' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || makeSafeId('eqp');
  try {
    await setDoc(doc(db, 'equipment', id), {
      name: clampStr(data.name, 120),
      model: clampStr(data.model, 120),
      serialNumber: clampStr(data.serialNumber || '', 80),
      category: data.category,
      status: data.status,
      lastCalibration: clampStr(data.lastCalibration || '', 40),
      assignedProjectCode: clampStr(data.assignedProjectCode || '', 60),
      notes: clampStr(data.notes || '', 600),
      updatedAt: serverTimestamp(),
    });
    await logAudit(existingId ? 'UPDATE_EQUIPMENT' : 'CREATE_EQUIPMENT', 'equipment', id, data.name);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `equipment/${id}`);
  }
}

export async function listSchedules(isAdmin: boolean): Promise<ScheduleItem[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  try {
    const constraints: QueryConstraint[] = isAdmin
      ? [orderBy('createdAt', 'desc'), limit(60)]
      : [where('clientUid', '==', uid), limit(60)];
    const snap = await getDocs(query(collection(db, 'schedules'), ...constraints));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ScheduleItem, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'schedules');
  }
}

export async function createSchedule(
  data: Omit<ScheduleItem, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = makeSafeId('sch');
  try {
    await setDoc(doc(db, 'schedules', id), {
      title: clampStr(data.title, 160),
      projectId: clampStr(data.projectId || '', 128),
      clientUid: data.clientUid,
      surveyorName: clampStr(data.surveyorName || '', 120),
      equipmentName: clampStr(data.equipmentName || '', 120),
      visitDate: clampStr(data.visitDate, 40),
      timeSlot: clampStr(data.timeSlot, 60),
      location: clampStr(data.location, 240),
      status: data.status,
      isDemo: Boolean(data.isDemo),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await createNotification({
      recipientUid: data.clientUid,
      dedupeKey: `sch_${id}`,
      type: 'schedule',
      title: 'Site Visit Scheduled',
      message: `${data.title} on ${data.visitDate} (${data.timeSlot}) at ${data.location}.`,
      link: '/portal',
    });
    await logAudit('CREATE_SCHEDULE', 'schedules', id, `${data.title} on ${data.visitDate}`);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `schedules/${id}`);
  }
}

export async function updateScheduleStatus(
  id: string,
  clientUid: string,
  status: ScheduleItem['status']
): Promise<void> {
  try {
    await updateDoc(doc(db, 'schedules', id), { status, updatedAt: serverTimestamp() });
    await createNotification({
      recipientUid: clientUid,
      dedupeKey: `sch_st_${id}_${status}`,
      type: 'schedule',
      title: `Schedule ${status.charAt(0).toUpperCase() + status.slice(1)}`,
      message: `Your site visit schedule status changed to "${status}".`,
      link: '/portal',
    });
    await logAudit('UPDATE_SCHEDULE', 'schedules', id, `status=${status}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `schedules/${id}`);
  }
}

// ---------------------------------------------------------------------------
// SurveyGPT Sessions, Messages, Knowledge Base & Agent Config
// ---------------------------------------------------------------------------
export async function listAiSessions(): Promise<AiSession[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  try {
    const q = query(collection(db, 'aiSessions'), where('ownerUid', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AiSession, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'aiSessions');
  }
}

export async function createAiSession(title: string, activeAgent: AiSession['activeAgent']): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in required.');
  const id = makeSafeId('ais');
  try {
    await setDoc(doc(db, 'aiSessions', id), {
      ownerUid: uid,
      title: clampStr(title, 160),
      activeAgent,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `aiSessions/${id}`);
  }
}

export async function listAiMessages(sessionId: string): Promise<AiMessage[]> {
  try {
    const q = query(
      collection(db, 'aiSessions', sessionId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AiMessage, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `aiSessions/${sessionId}/messages`);
  }
}

export async function addAiMessage(
  sessionId: string,
  msg: Omit<AiMessage, 'id' | 'createdAt'>
): Promise<string> {
  const id = makeSafeId('msg');
  try {
    await setDoc(doc(db, 'aiSessions', sessionId, 'messages', id), {
      role: msg.role,
      ...(msg.agentId ? { agentId: clampStr(msg.agentId, 40) } : {}),
      text: clampStr(msg.text, 12000),
      ...(typeof msg.requiresHumanVerification === 'boolean'
        ? { requiresHumanVerification: msg.requiresHumanVerification }
        : {}),
      createdAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'aiSessions', sessionId), { updatedAt: serverTimestamp() });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `aiSessions/${sessionId}/messages/${id}`);
  }
}

export async function saveAiMessageTranslation(
  sessionId: string,
  messageId: string,
  lang: 'en' | 'hi' | 'mr',
  translated: string
): Promise<void> {
  const field = lang === 'hi' ? 'translationHi' : lang === 'mr' ? 'translationMr' : 'translationEn';
  try {
    await updateDoc(doc(db, 'aiSessions', sessionId, 'messages', messageId), {
      [field]: clampStr(translated, 14000),
    });
  } catch (err) {
    console.warn('Could not persist message translation:', err);
  }
}

export async function listAiKnowledge(): Promise<AiKnowledgeDoc[]> {
  try {
    const snap = await getDocs(query(collection(db, 'aiKnowledge'), limit(50)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AiKnowledgeDoc, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'aiKnowledge');
  }
}

export async function upsertAiKnowledge(
  data: Omit<AiKnowledgeDoc, 'id' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || makeSafeId('kb');
  try {
    await setDoc(doc(db, 'aiKnowledge', id), {
      title: clampStr(data.title, 160),
      category: data.category,
      content: clampStr(data.content, 6000),
      enabled: data.enabled,
      updatedAt: serverTimestamp(),
    });
    await logAudit(existingId ? 'UPDATE_KB' : 'CREATE_KB', 'aiKnowledge', id, data.title);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `aiKnowledge/${id}`);
  }
}

export async function listAiAgentConfigs(): Promise<AiAgentConfig[]> {
  try {
    const snap = await getDocs(query(collection(db, 'aiAgentConfig'), limit(15)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AiAgentConfig, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'aiAgentConfig');
  }
}

export async function saveAiAgentConfig(cfg: Omit<AiAgentConfig, 'id' | 'updatedAt'>): Promise<void> {
  try {
    await setDoc(doc(db, 'aiAgentConfig', cfg.agentId), {
      agentId: cfg.agentId,
      displayName: clampStr(cfg.displayName, 80),
      enabled: cfg.enabled,
      instructions: clampStr(cfg.instructions || '', 2000),
      requireVerification: cfg.requireVerification,
      updatedAt: serverTimestamp(),
    });
    await logAudit('UPDATE_AGENT_CONFIG', 'aiAgentConfig', cfg.agentId, `enabled=${cfg.enabled}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `aiAgentConfig/${cfg.agentId}`);
  }
}

// ---------------------------------------------------------------------------
// Explicit One-Click Seed of Real S.R. Associates Equipment & Staff
// (Never runs automatically on mount; triggered only by admin button click)
// ---------------------------------------------------------------------------
export async function seedInitialEquipmentAndStaff(): Promise<number> {
  const equipmentDefaults: Array<Omit<EquipmentItem, 'id' | 'updatedAt'>> = [
    {
      name: 'Trimble GPS R12i',
      model: 'Trimble R12i GNSS/RTK with ProPoint IMU',
      category: 'gnss_rtk',
      status: 'available',
      notes: 'Primary GNSS/RTK receiver for boundary control & large-area mapping.',
    },
    {
      name: 'Leica Total Station 16',
      model: 'Leica TS16 Robotic/Manual Total Station',
      category: 'total_station',
      status: 'available',
      notes: 'Primary optical total station for high-precision stakeout, contours & layout marking.',
    },
    {
      name: 'Auto Level Set',
      model: 'Automatic Optical Level + Levelling Staff',
      category: 'auto_level',
      status: 'available',
      notes: 'Used for road, canal, drainage & plinth levelling (BS/IS/FS/HI/RL).',
    },
  ];
  const staffDefaults: Array<Omit<StaffMember, 'id' | 'createdAt' | 'updatedAt'>> = [
    {
      name: 'Amir Mulani',
      role: 'Owner / Lead Surveyor',
      phone: '+91 99757 65600',
      email: 'amirmulani82@gmail.com',
      specialization: 'Project oversight, client verification & final sign-off',
      active: true,
    },
    {
      name: 'Sohel Shaikh',
      role: 'Senior Surveyor',
      phone: '+91 85520 08921',
      specialization: 'Leica Total Station 16 & Layout Stakeout',
      active: true,
    },
    {
      name: 'Anwar Shaikh',
      role: 'Senior Surveyor',
      phone: '+91 97666 74386',
      specialization: 'Trimble GPS R12i & Topographic/Contour Surveys',
      active: true,
    },
    {
      name: 'Sahil Mulani',
      role: 'Field Assistant',
      phone: '+91 91454 80531',
      specialization: 'Prism pole, pegging & Auto Level staff support',
      active: true,
    },
  ];

  let added = 0;
  for (const eq of equipmentDefaults) {
    const id = `eq_${eq.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
    const snap = await getDoc(doc(db, 'equipment', id));
    if (!snap.exists()) {
      await upsertEquipment(eq, id);
      added++;
    }
  }
  for (const st of staffDefaults) {
    const id = `stf_${st.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
    const snap = await getDoc(doc(db, 'staff', id));
    if (!snap.exists()) {
      await upsertStaffMember(st, id);
      added++;
    }
  }
  return added;
}

// ---------------------------------------------------------------------------
// Controlled Super-Admin Reset Scopes (Never deletes real accounts, active
// projects, approved quotes, important documents, settings, or audit logs!)
// ---------------------------------------------------------------------------
export type ResetScope = 'demo_data' | 'pending_requests' | 'temp_schedules';

export interface ResetPreview {
  scope: ResetScope;
  items: Array<{ collection: string; id: string; label: string }>;
}

export async function previewResetScope(scope: ResetScope): Promise<ResetPreview> {
  const items: ResetPreview['items'] = [];

  if (scope === 'demo_data') {
    for (const col of ['surveyRequests', 'projects', 'quotations', 'schedules'] as const) {
      const snap = await getDocs(query(collection(db, col), where('isDemo', '==', true), limit(100)));
      snap.docs.forEach((d) => {
        const data = d.data() as Record<string, string>;
        if (col === 'quotations' && data.status === 'approved') return; // Never delete approved quotes
        items.push({
          collection: col,
          id: d.id,
          label: data.title || data.quoteNumber || data.referenceId || d.id,
        });
      });
    }
  } else if (scope === 'pending_requests') {
    const snap = await getDocs(
      query(collection(db, 'surveyRequests'), where('status', '==', 'pending'), limit(100))
    );
    snap.docs.forEach((d) => {
      const data = d.data() as Record<string, string>;
      items.push({
        collection: 'surveyRequests',
        id: d.id,
        label: `${data.referenceId || d.id} — ${data.clientName || 'Client'}`,
      });
    });
  } else if (scope === 'temp_schedules') {
    for (const st of ['scheduled', 'cancelled']) {
      const snap = await getDocs(
        query(collection(db, 'schedules'), where('status', '==', st), limit(100))
      );
      snap.docs.forEach((d) => {
        const data = d.data() as Record<string, string>;
        items.push({
          collection: 'schedules',
          id: d.id,
          label: `${data.title || d.id} (${data.visitDate || ''})`,
        });
      });
    }
  }

  return { scope, items };
}

export async function executeControlledReset(preview: ResetPreview): Promise<number> {
  if (preview.items.length === 0) return 0;
  const batch = writeBatch(db);
  for (const item of preview.items.slice(0, 400)) {
    batch.delete(doc(db, item.collection, item.id));
  }
  await batch.commit();

  await logAudit(
    'ADMIN_CONTROLLED_RESET',
    preview.scope,
    preview.scope,
    `Deleted ${preview.items.length} records: ${preview.items.slice(0, 15).map((i) => `${i.collection}/${i.id}`).join(', ')}`
  );
  return preview.items.length;
}

// Keep unused imports clean for TS
export { addDoc };
export type { BusinessSettings, NotificationItem };
