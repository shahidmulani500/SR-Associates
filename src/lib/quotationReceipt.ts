import { jsPDF } from 'jspdf';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db } from './firebase';
import { BUSINESS_CONFIG } from '../config/business';

export type QuotationRequestStatus =
  | 'new_request'
  | 'under_review'
  | 'contacted'
  | 'quotation_prepared'
  | 'quotation_sent'
  | 'approved'
  | 'rejected'
  | 'completed';

export const QUOTATION_STATUS_OPTIONS: Array<{
  value: QuotationRequestStatus;
  label: string;
  badgeClass: string;
}> = [
  { value: 'new_request', label: 'New Request', badgeClass: 'bg-blue-50 text-blue-700 border-blue-200' },
  { value: 'under_review', label: 'Under Review', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  { value: 'contacted', label: 'Contacted', badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  { value: 'quotation_prepared', label: 'Quotation Prepared', badgeClass: 'bg-cyan-50 text-cyan-800 border-cyan-200' },
  { value: 'quotation_sent', label: 'Quotation Sent', badgeClass: 'bg-purple-50 text-purple-700 border-purple-200' },
  { value: 'approved', label: 'Approved', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { value: 'rejected', label: 'Rejected', badgeClass: 'bg-rose-50 text-rose-700 border-rose-200' },
  { value: 'completed', label: 'Completed', badgeClass: 'bg-slate-100 text-slate-800 border-slate-300' },
];

export function normalizeQuotationStatus(raw?: string | null): QuotationRequestStatus {
  const s = String(raw || '').toLowerCase().trim();
  if (s === 'pending' || s === 'new_request') return 'new_request';
  if (s === 'reviewed' || s === 'reviewing' || s === 'under_review') return 'under_review';
  if (s === 'contacted') return 'contacted';
  if (s === 'quoted' || s === 'quotation_prepared') return 'quotation_prepared';
  if (s === 'quotation_sent') return 'quotation_sent';
  if (s === 'approved' || s === 'accepted') return 'approved';
  if (s === 'rejected') return 'rejected';
  if (s === 'completed' || s === 'converted') return 'completed';
  return 'new_request';
}

export function getStatusLabel(status?: string | null): string {
  const norm = normalizeQuotationStatus(status);
  return QUOTATION_STATUS_OPTIONS.find((o) => o.value === norm)?.label || 'New Request';
}

export function getStatusBadgeClass(status?: string | null): string {
  const norm = normalizeQuotationStatus(status);
  return (
    QUOTATION_STATUS_OPTIONS.find((o) => o.value === norm)?.badgeClass ||
    'bg-blue-50 text-blue-700 border-blue-200'
  );
}

export type QuotationDecisionStatus = 'pending' | 'accepted' | 'rejected';
export type WhatsAppReceiptStatus = 'pending' | 'not_configured' | 'sent' | 'failed' | 'skipped';

export function getDecisionLabel(decisionStatus?: string | null): string {
  if (decisionStatus === 'accepted') return 'Receipt Accepted';
  if (decisionStatus === 'rejected') return 'Receipt Rejected';
  return 'Pending Admin Review';
}

export function getDecisionBadgeClass(decisionStatus?: string | null): string {
  if (decisionStatus === 'accepted') {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800';
  }
  if (decisionStatus === 'rejected') {
    return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800';
  }
  return 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800';
}

export interface ReceiptAttachmentMeta {
  name: string;
  sizeBytes?: number;
  mimeType?: string;
  storagePath?: string;
}

export interface QuotationBusinessInfo {
  companyName: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  workingHours?: string;
  logoSrc: string;
  primaryNotice?: string;
  disclaimer?: string;
  footerText?: string;
}

export interface QuotationRequestRecord {
  id?: string | number;
  firestoreId?: string;
  referenceId: string;
  statusToken?: string;
  source?: 'sql' | 'firestore' | 'both';
  submittedAtIso: string;
  status: QuotationRequestStatus;
  decisionStatus?: QuotationDecisionStatus;
  decisionReason?: string;
  decisionAtIso?: string;
  decisionByName?: string;
  whatsappStatus?: WhatsAppReceiptStatus;
  whatsappMessageId?: string;
  whatsappError?: string;
  whatsappSentAtIso?: string;
  whatsappAttempts?: number;
  receiptJpgUrl?: string;
  receiptJpgPath?: string;
  archived?: boolean;
  // Customer information (only populated fields are printed)
  fullName: string;
  mobile: string;
  email?: string;
  siteLocation: string;
  cityDistrict?: string;
  preferredContact?: string;
  // Survey requirement details
  surveyService: string;
  propertyType?: string;
  plotOrSurveyNumber?: string;
  landArea?: string;
  areaUnit?: string;
  preferredDate?: string;
  projectDescription?: string;
  additionalRequirements?: string;
  attachments?: ReceiptAttachmentMeta[];
  // Admin-only notes (never rendered on customer receipt!)
  internalNotes?: string;
}

export interface OfficialQuotationLineItem {
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
}

export interface OfficialQuotationDocument {
  quoteNumber: string;
  requestReferenceId: string;
  issuedDateIso: string;
  validityDays: number;
  customerName: string;
  customerPhone?: string;
  customerEmail?: string;
  siteLocation: string;
  surveyService: string;
  items: OfficialQuotationLineItem[];
  taxEnabled: boolean;
  taxPercent: number;
  discountAmount: number;
  paymentTerms: string;
  additionalConditions: string;
  authorizedBy: string;
  currency: string;
}

export const RECEIPT_NOTICE_PRIMARY =
  'Thank you for contacting S.R. Associates. Your quotation request has been successfully received. Our team will review the provided information and contact you regarding the next steps.';

export const RECEIPT_NOTICE_DISCLAIMER =
  'This document confirms receipt of your quotation request only. It is not a final quotation, payment receipt, work order, or confirmation of project acceptance. Final pricing and project details will be communicated separately after review.';

export const RECEIPT_FOOTER_TEXT = 'Thank you for choosing S.R. Associates.';

export function getVerifiedBusinessInfo(override?: Partial<QuotationBusinessInfo>): QuotationBusinessInfo {
  return {
    companyName: (override?.companyName || BUSINESS_CONFIG.brandName || 'S.R. Associates').toUpperCase(),
    tagline: override?.tagline || 'Land Surveyors & Geospatial Services',
    address: override?.address || BUSINESS_CONFIG.officeAddress,
    phone: override?.phone || BUSINESS_CONFIG.owner.phoneDisplay,
    email: override?.email || BUSINESS_CONFIG.businessEmail,
    workingHours: override?.workingHours || BUSINESS_CONFIG.workingHours,
    logoSrc: override?.logoSrc || BUSINESS_CONFIG.logoSrc,
    primaryNotice: override?.primaryNotice || RECEIPT_NOTICE_PRIMARY,
    disclaimer: override?.disclaimer || RECEIPT_NOTICE_DISCLAIMER,
    footerText: override?.footerText || RECEIPT_FOOTER_TEXT,
  };
}

export function formatReceiptDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function sanitizeFileNamePart(raw: string): string {
  return String(raw || 'receipt').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'receipt';
}

export function buildCleanReceiptFields(req: QuotationRequestRecord): {
  customerFields: Array<[string, string]>;
  requirementFields: Array<[string, string]>;
} {
  const add = (list: Array<[string, string]>, label: string, val?: string | null) => {
    const clean = typeof val === 'string' ? val.trim() : '';
    if (clean && clean !== 'undefined' && clean !== 'null') {
      list.push([label, clean]);
    }
  };

  const customerFields: Array<[string, string]> = [];
  add(customerFields, 'Customer Name', req.fullName);
  add(customerFields, 'Mobile Number', req.mobile);
  add(customerFields, 'Email Address', req.email);
  add(customerFields, 'Site / Project Location', req.siteLocation);
  add(customerFields, 'City / District', req.cityDistrict);
  add(customerFields, 'Preferred Contact', req.preferredContact);
  add(customerFields, 'Submission Date', formatReceiptDateTime(req.submittedAtIso));

  const requirementFields: Array<[string, string]> = [];
  add(requirementFields, 'Survey Service Requested', req.surveyService);
  add(requirementFields, 'Land / Property Type', req.propertyType);
  add(requirementFields, 'Plot / Survey / Gat No.', req.plotOrSurveyNumber);
  add(requirementFields, 'Property Location', req.siteLocation);
  if (req.landArea && req.landArea.trim()) {
    add(
      requirementFields,
      'Approximate Land Area',
      req.areaUnit ? `${req.landArea.trim()} ${req.areaUnit.trim()}` : req.landArea.trim()
    );
  }
  add(requirementFields, 'Preferred Site Date', req.preferredDate);
  add(requirementFields, 'Project Description', req.projectDescription);
  add(requirementFields, 'Additional Requirements', req.additionalRequirements);
  if (req.attachments && req.attachments.length > 0) {
    const names = req.attachments
      .map((a) => a.name)
      .filter(Boolean)
      .join(', ');
    add(requirementFields, 'Reference Documents', names);
  }

  return { customerFields, requirementFields };
}

// ---------------------------------------------------------------------------
// Customer Receipt Persistence (refresh-safe, no duplicates)
// ---------------------------------------------------------------------------
const LAST_RECEIPT_KEY = 'sr_last_quotation_receipt_v1';

export function saveLastReceiptToStorage(record: QuotationRequestRecord): void {
  try {
    localStorage.setItem(LAST_RECEIPT_KEY, JSON.stringify(record));
  } catch {
    // ignore storage quota errors
  }
}

export function loadLastReceiptFromStorage(): QuotationRequestRecord | null {
  try {
    const raw = localStorage.getItem(LAST_RECEIPT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as QuotationRequestRecord;
    if (!parsed || !parsed.referenceId || !parsed.fullName) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearLastReceiptFromStorage(): void {
  try {
    localStorage.removeItem(LAST_RECEIPT_KEY);
  } catch {
    // ignore
  }
}

// ---------------------------------------------------------------------------
// Firestore Sync Helpers (strictly authenticated owner/admin per firestore.rules)
// ---------------------------------------------------------------------------

export async function saveQuotationRequestToFirestore(
  record: QuotationRequestRecord
): Promise<{ saved: boolean; firestoreId?: string }> {
  try {
    await auth.authStateReady();
    const user = auth.currentUser;
    if (!user || !user.emailVerified) {
      return { saved: false };
    }
    const safeId = sanitizeFileNamePart(record.referenceId);
    const attachmentsSummary = (record.attachments || [])
      .map((a) => a.name)
      .filter(Boolean)
      .join(', ')
      .slice(0, 1000);

    await setDoc(doc(db, 'quotation_requests', safeId), {
      referenceId: record.referenceId.slice(0, 64),
      ownerUid: user.uid,
      fullName: record.fullName.trim().slice(0, 120),
      mobile: record.mobile.trim().slice(0, 30),
      ...(record.email ? { email: record.email.trim().slice(0, 160) } : {}),
      siteLocation: record.siteLocation.trim().slice(0, 240),
      ...(record.cityDistrict ? { cityDistrict: record.cityDistrict.trim().slice(0, 120) } : {}),
      ...(record.preferredContact ? { preferredContact: record.preferredContact.trim().slice(0, 60) } : {}),
      surveyService: record.surveyService.trim().slice(0, 140),
      ...(record.propertyType ? { propertyType: record.propertyType.trim().slice(0, 100) } : {}),
      ...(record.plotOrSurveyNumber ? { plotOrSurveyNumber: record.plotOrSurveyNumber.trim().slice(0, 120) } : {}),
      ...(record.landArea ? { landArea: record.landArea.trim().slice(0, 40) } : {}),
      ...(record.areaUnit ? { areaUnit: record.areaUnit.trim().slice(0, 40) } : {}),
      ...(record.projectDescription ? { projectDescription: record.projectDescription.trim().slice(0, 2000) } : {}),
      ...(record.additionalRequirements ? { additionalRequirements: record.additionalRequirements.trim().slice(0, 1500) } : {}),
      ...(record.preferredDate ? { preferredDate: record.preferredDate.trim().slice(0, 40) } : {}),
      ...(attachmentsSummary ? { attachmentsSummary } : {}),
      status: 'new_request',
      decisionStatus: record.decisionStatus || 'pending',
      ...(record.whatsappStatus ? { whatsappStatus: record.whatsappStatus } : {}),
      ...(record.whatsappError ? { whatsappError: record.whatsappError.slice(0, 500) } : {}),
      ...(record.whatsappSentAtIso ? { whatsappSentAtIso: record.whatsappSentAtIso.slice(0, 64) } : {}),
      ...(record.receiptJpgUrl ? { receiptJpgUrl: record.receiptJpgUrl.slice(0, 1000) } : {}),
      archived: false,
      submittedAtIso: record.submittedAtIso,
      receiptVersion: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { saved: true, firestoreId: safeId };
  } catch {
    return { saved: false };
  }
}

export async function deliverReceiptToBackend(input: {
  referenceId: string;
  statusToken?: string;
  receiptJpgBase64: string;
  receiptJpgUrl?: string;
  receiptJpgPath?: string;
}): Promise<{
  ok: boolean;
  status: WhatsAppReceiptStatus;
  configured: boolean;
  messageId?: string | null;
  error?: string | null;
  sentAt?: string | null;
}> {
  try {
    const res = await fetch('/api/public/quotation-receipt/deliver', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(input),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      status?: WhatsAppReceiptStatus;
      configured?: boolean;
      messageId?: string | null;
      error?: string | null;
      sentAt?: string | null;
    };
    return {
      ok: Boolean(res.ok && data.ok),
      status: data.status || (res.ok ? 'pending' : 'failed'),
      configured: Boolean(data.configured),
      messageId: data.messageId || null,
      error: data.error || (!res.ok ? `HTTP ${res.status}` : null),
      sentAt: data.sentAt || null,
    };
  } catch (err) {
    return {
      ok: false,
      status: 'failed',
      configured: false,
      error: err instanceof Error ? err.message : 'Network error delivering receipt.',
    };
  }
}

export async function fetchAdminQuotationRequestsFromFirestore(): Promise<QuotationRequestRecord[]> {
  try {
    await auth.authStateReady();
    if (!auth.currentUser) return [];
    const snap = await getDocs(query(collection(db, 'quotation_requests'), limit(150)));
    const items: QuotationRequestRecord[] = [];
    snap.forEach((d) => {
      const data = d.data();
      if (!data.referenceId || !data.fullName) return;
      items.push({
        firestoreId: d.id,
        referenceId: String(data.referenceId),
        source: 'firestore',
        submittedAtIso: String(data.submittedAtIso || new Date().toISOString()),
        status: normalizeQuotationStatus(String(data.status || 'new_request')),
        decisionStatus:
          data.decisionStatus === 'accepted' || data.decisionStatus === 'rejected'
            ? data.decisionStatus
            : 'pending',
        decisionReason: data.decisionReason ? String(data.decisionReason) : undefined,
        decisionAtIso: data.decisionAtIso ? String(data.decisionAtIso) : undefined,
        decisionByName: data.decisionByName ? String(data.decisionByName) : undefined,
        whatsappStatus: data.whatsappStatus
          ? (String(data.whatsappStatus) as WhatsAppReceiptStatus)
          : undefined,
        whatsappError: data.whatsappError ? String(data.whatsappError) : undefined,
        whatsappSentAtIso: data.whatsappSentAtIso ? String(data.whatsappSentAtIso) : undefined,
        receiptJpgUrl: data.receiptJpgUrl ? String(data.receiptJpgUrl) : undefined,
        archived: Boolean(data.archived),
        fullName: String(data.fullName),
        mobile: String(data.mobile || ''),
        email: data.email ? String(data.email) : undefined,
        siteLocation: String(data.siteLocation || ''),
        cityDistrict: data.cityDistrict ? String(data.cityDistrict) : undefined,
        preferredContact: data.preferredContact ? String(data.preferredContact) : undefined,
        surveyService: String(data.surveyService || ''),
        propertyType: data.propertyType ? String(data.propertyType) : undefined,
        plotOrSurveyNumber: data.plotOrSurveyNumber ? String(data.plotOrSurveyNumber) : undefined,
        landArea: data.landArea ? String(data.landArea) : undefined,
        areaUnit: data.areaUnit ? String(data.areaUnit) : undefined,
        preferredDate: data.preferredDate ? String(data.preferredDate) : undefined,
        projectDescription: data.projectDescription ? String(data.projectDescription) : undefined,
        additionalRequirements: data.additionalRequirements ? String(data.additionalRequirements) : undefined,
        attachments: data.attachmentsSummary
          ? String(data.attachmentsSummary)
              .split(',')
              .map((name) => ({ name: name.trim() }))
              .filter((a) => a.name)
          : undefined,
      });
    });
    return items;
  } catch {
    return [];
  }
}

export async function updateQuotationRequestInFirestore(
  firestoreId: string,
  patch: {
    status?: QuotationRequestStatus;
    archived?: boolean;
    decisionStatus?: QuotationDecisionStatus;
    decisionReason?: string;
    decisionAtIso?: string;
    decisionByName?: string;
    whatsappStatus?: WhatsAppReceiptStatus;
    whatsappError?: string;
    whatsappSentAtIso?: string;
  }
): Promise<boolean> {
  try {
    await auth.authStateReady();
    if (!auth.currentUser) return false;
    await updateDoc(doc(db, 'quotation_requests', firestoreId), {
      ...(patch.status ? { status: patch.status } : {}),
      ...(typeof patch.archived === 'boolean' ? { archived: patch.archived } : {}),
      ...(patch.decisionStatus ? { decisionStatus: patch.decisionStatus } : {}),
      ...(typeof patch.decisionReason === 'string'
        ? { decisionReason: patch.decisionReason.slice(0, 600) }
        : {}),
      ...(patch.decisionAtIso ? { decisionAtIso: patch.decisionAtIso.slice(0, 64) } : {}),
      ...(patch.decisionByName ? { decisionByName: patch.decisionByName.slice(0, 120) } : {}),
      ...(patch.whatsappStatus ? { whatsappStatus: patch.whatsappStatus } : {}),
      ...(typeof patch.whatsappError === 'string'
        ? { whatsappError: patch.whatsappError.slice(0, 500) }
        : {}),
      ...(patch.whatsappSentAtIso ? { whatsappSentAtIso: patch.whatsappSentAtIso.slice(0, 64) } : {}),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch {
    return false;
  }
}

export async function saveAdminNoteInFirestore(requestId: string, internalNotes: string): Promise<boolean> {
  try {
    await auth.authStateReady();
    const user = auth.currentUser;
    if (!user) return false;
    const safeId = sanitizeFileNamePart(requestId);
    const ref = doc(db, 'quotation_request_notes', safeId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        internalNotes: internalNotes.slice(0, 4000),
        updatedByUid: user.uid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        requestId: safeId,
        internalNotes: internalNotes.slice(0, 4000),
        updatedByUid: user.uid,
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch {
    return false;
  }
}

export async function fetchAdminNotesMapFromFirestore(): Promise<Record<string, string>> {
  try {
    await auth.authStateReady();
    if (!auth.currentUser) return {};
    const snap = await getDocs(query(collection(db, 'quotation_request_notes'), limit(200)));
    const map: Record<string, string> = {};
    snap.forEach((d) => {
      const note = d.data()?.internalNotes;
      if (typeof note === 'string') map[d.id] = note;
    });
    return map;
  } catch {
    return {};
  }
}

// ---------------------------------------------------------------------------
// Image loader for crisp aspect-ratio-preserving logo embedding
// ---------------------------------------------------------------------------
function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i += 1) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

function triggerDownload(url: string, filename: string): void {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

// ---------------------------------------------------------------------------
// High-Resolution Branded Corporate Receipt JPEG Generator (A4 1654x2339)
// Returns array of JPEG dataUrls (multi-page safe when descriptions are long!)
// ---------------------------------------------------------------------------
export async function renderReceiptToJpgPages(
  record: QuotationRequestRecord,
  businessOverride?: Partial<QuotationBusinessInfo>
): Promise<string[]> {
  const biz = getVerifiedBusinessInfo(businessOverride);
  const logoImg = await loadImage(biz.logoSrc);
  const { customerFields, requirementFields } = buildCleanReceiptFields(record);

  const W = 1654;
  const H = 2339;
  const M = 104;
  const CONTENT_W = W - M * 2;
  const FOOTER_TOP = H - 230;

  const pages: string[] = [];
  let canvas!: HTMLCanvasElement;
  let ctx!: CanvasRenderingContext2D;
  let y = 0;

  const createPage = (pageNum: number) => {
    canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not initialize canvas renderer.');
    ctx = context;

    // Pure white corporate document background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    // Subtle outer border frame
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2;
    ctx.strokeRect(36, 36, W - 72, H - 72);

    // Top corporate blue accent bar
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, W, 18);
    ctx.fillStyle = '#1D4ED8';
    ctx.fillRect(0, 18, W, 6);

    y = 78;

    // Header band
    const logoSize = 112;
    if (logoImg) {
      ctx.save();
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 2;
      ctx.fillRect(M, y, logoSize, logoSize);
      ctx.strokeRect(M, y, logoSize, logoSize);
      const ratio = Math.min(
        (logoSize - 12) / (logoImg.naturalWidth || 1),
        (logoSize - 12) / (logoImg.naturalHeight || 1)
      );
      const drawW = (logoImg.naturalWidth || 1) * ratio;
      const drawH = (logoImg.naturalHeight || 1) * ratio;
      ctx.drawImage(
        logoImg,
        M + (logoSize - drawW) / 2,
        y + (logoSize - drawH) / 2,
        drawW,
        drawH
      );
      ctx.restore();
    }

    const brandX = logoImg ? M + logoSize + 28 : M;
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 46px "Segoe UI", Arial, sans-serif';
    ctx.fillText(biz.companyName, brandX, y + 44);
    ctx.fillStyle = '#1D4ED8';
    ctx.font = '600 22px "Segoe UI", Arial, sans-serif';
    ctx.fillText(biz.tagline, brandX, y + 78);
    ctx.fillStyle = '#475569';
    ctx.font = '19px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`${biz.address}`, brandX, y + 108);
    ctx.fillText(`${biz.phone}  |  ${biz.email}`, brandX, y + 136);

    // Right document title & reference block
    ctx.textAlign = 'right';
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 28px "Segoe UI", Arial, sans-serif';
    ctx.fillText('QUOTATION REQUEST RECEIPT', W - M, y + 36);
    ctx.fillStyle = '#1D4ED8';
    ctx.font = 'bold 32px "Segoe UI", Arial, sans-serif';
    ctx.fillText(record.referenceId, W - M, y + 78);
    ctx.fillStyle = '#475569';
    ctx.font = '19px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`Submitted: ${formatReceiptDateTime(record.submittedAtIso)}`, W - M, y + 108);
    if (pageNum > 1) {
      ctx.fillText(`Continuation — Page ${pageNum}`, W - M, y + 136);
    }
    ctx.textAlign = 'left';

    y += 172;
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(M, y);
    ctx.lineTo(W - M, y);
    ctx.stroke();
    y += 34;

    if (pageNum === 1) {
      // Status indicator bar — REQUEST RECEIVED
      ctx.fillStyle = '#EFF6FF';
      ctx.strokeStyle = '#93C5FD';
      ctx.lineWidth = 2;
      ctx.fillRect(M, y, CONTENT_W, 84);
      ctx.strokeRect(M, y, CONTENT_W, 84);

      ctx.fillStyle = '#1E40AF';
      ctx.font = 'bold 22px "Segoe UI", Arial, sans-serif';
      ctx.fillText('STATUS:  REQUEST RECEIVED', M + 30, y + 36);

      ctx.fillStyle = '#334155';
      ctx.font = '20px "Segoe UI", Arial, sans-serif';
      ctx.fillText(
        `Acknowledgement copy  •  Reference ${record.referenceId}  •  Pending team review`,
        M + 30,
        y + 66
      );

      ctx.textAlign = 'right';
      ctx.fillStyle = '#1D4ED8';
      ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
      ctx.fillText(getStatusLabel(record.status).toUpperCase(), W - M - 30, y + 50);
      ctx.textAlign = 'left';

      y += 126;
    }
  };

  const drawFooter = (pageNum: number) => {
    const fy = H - 180;
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(M, fy);
    ctx.lineTo(W - M, fy);
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 22px "Segoe UI", Arial, sans-serif';
    ctx.fillText(biz.footerText || RECEIPT_FOOTER_TEXT, M, fy + 44);

    ctx.fillStyle = '#64748B';
    ctx.font = '18px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`${biz.companyName}  •  ${biz.phone}  •  ${biz.email}`, M, fy + 76);

    ctx.textAlign = 'right';
    ctx.fillText(`Page ${pageNum}  •  Ref: ${record.referenceId}`, W - M, fy + 44);
    ctx.fillText('Acknowledgement Only — Not a Final Quotation', W - M, fy + 76);
    ctx.textAlign = 'left';
  };

  let pageNum = 1;
  createPage(pageNum);

  const ensureSpace = (neededHeight: number) => {
    if (y + neededHeight > FOOTER_TOP) {
      drawFooter(pageNum);
      pages.push(canvas.toDataURL('image/jpeg', 0.94));
      pageNum += 1;
      createPage(pageNum);
    }
  };

  const drawSectionHeader = (title: string) => {
    ensureSpace(80);
    ctx.fillStyle = '#F1F5F9';
    ctx.fillRect(M, y, CONTENT_W, 50);
    ctx.fillStyle = '#1D4ED8';
    ctx.fillRect(M, y, 7, 50);
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 23px "Segoe UI", Arial, sans-serif';
    ctx.fillText(title, M + 24, y + 33);
    y += 66;
  };

  const drawKeyValueRows = (rows: Array<[string, string]>) => {
    const labelW = 360;
    const valX = M + labelW + 24;
    const valMaxW = CONTENT_W - labelW - 44;

    rows.forEach(([label, value], idx) => {
      ctx.font = '23px "Segoe UI", Arial, sans-serif';
      const lines = wrapCanvasText(ctx, value, valMaxW);
      const rowH = Math.max(52, lines.length * 32 + 24);
      ensureSpace(rowH + 6);

      ctx.fillStyle = idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
      ctx.fillRect(M, y, CONTENT_W, rowH);
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(M, y + rowH);
      ctx.lineTo(W - M, y + rowH);
      ctx.stroke();

      ctx.fillStyle = '#475569';
      ctx.font = 'bold 21px "Segoe UI", Arial, sans-serif';
      ctx.fillText(label, M + 20, y + 34);

      ctx.fillStyle = '#0F172A';
      ctx.font = '23px "Segoe UI", Arial, sans-serif';
      lines.forEach((line, li) => {
        ctx.fillText(line, valX, y + 34 + li * 32);
      });

      y += rowH;
    });
    y += 42;
  };

  drawSectionHeader('CUSTOMER INFORMATION');
  drawKeyValueRows(customerFields);

  drawSectionHeader('SURVEY REQUIREMENT DETAILS');
  drawKeyValueRows(requirementFields);

  // Important notice box
  ctx.font = '21px "Segoe UI", Arial, sans-serif';
  const p1 = wrapCanvasText(ctx, biz.primaryNotice || RECEIPT_NOTICE_PRIMARY, CONTENT_W - 60);
  const p2 = wrapCanvasText(ctx, biz.disclaimer || RECEIPT_NOTICE_DISCLAIMER, CONTENT_W - 60);
  const noticeH = 62 + p1.length * 31 + 22 + p2.length * 29 + 34;
  ensureSpace(noticeH + 20);

  ctx.fillStyle = '#F8FAFC';
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.5;
  ctx.fillRect(M, y, CONTENT_W, noticeH);
  ctx.strokeRect(M, y, CONTENT_W, noticeH);

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 21px "Segoe UI", Arial, sans-serif';
  ctx.fillText('IMPORTANT ACKNOWLEDGEMENT NOTICE', M + 30, y + 40);

  let ny = y + 76;
  ctx.fillStyle = '#1E293B';
  ctx.font = '21px "Segoe UI", Arial, sans-serif';
  p1.forEach((line) => {
    ctx.fillText(line, M + 30, ny);
    ny += 31;
  });

  ny += 18;
  ctx.fillStyle = '#475569';
  ctx.font = 'italic 20px "Segoe UI", Arial, sans-serif';
  p2.forEach((line) => {
    ctx.fillText(line, M + 30, ny);
    ny += 29;
  });

  drawFooter(pageNum);
  pages.push(canvas!.toDataURL('image/jpeg', 0.94));
  return pages;
}

export async function downloadReceiptJpg(
  record: QuotationRequestRecord,
  businessOverride?: Partial<QuotationBusinessInfo>,
  preRenderedPages?: string[]
): Promise<{ pagesCount: number }> {
  const pages = preRenderedPages && preRenderedPages.length > 0
    ? preRenderedPages
    : await renderReceiptToJpgPages(record, businessOverride);
  const safeRef = sanitizeFileNamePart(record.referenceId);
  if (pages.length === 1) {
    triggerDownload(pages[0], `SR-Associates-Receipt-${safeRef}.jpg`);
  } else {
    pages.forEach((url, idx) => {
      setTimeout(() => {
        triggerDownload(url, `SR-Associates-Receipt-${safeRef}-page-${idx + 1}.jpg`);
      }, idx * 250);
    });
  }
  return { pagesCount: pages.length };
}

// ---------------------------------------------------------------------------
// Multi-Page A4 PDF Generator (matches exact branded receipt layout)
// ---------------------------------------------------------------------------
export async function downloadReceiptPdf(
  record: QuotationRequestRecord,
  businessOverride?: Partial<QuotationBusinessInfo>
): Promise<void> {
  const biz = getVerifiedBusinessInfo(businessOverride);
  const logoImg = await loadImage(biz.logoSrc);
  const { customerFields, requirementFields } = buildCleanReceiptFields(record);

  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  const W = 210;
  const H = 297;
  const M = 15;
  const CW = W - M * 2;
  const FOOTER_Y = H - 24;
  let pageNum = 1;
  let y = 0;

  const paintHeader = () => {
    pdf.setFillColor(15, 23, 42);
    pdf.rect(0, 0, W, 3, 'F');
    pdf.setFillColor(29, 78, 216);
    pdf.rect(0, 3, W, 1.2, 'F');

    pdf.setDrawColor(226, 232, 240);
    pdf.setLineWidth(0.3);
    pdf.rect(5, 5, W - 10, H - 10);

    y = 14;
    const logoSize = 18;
    let textX = M;
    if (logoImg) {
      try {
        const tmp = document.createElement('canvas');
        tmp.width = logoImg.naturalWidth || 200;
        tmp.height = logoImg.naturalHeight || 200;
        const tctx = tmp.getContext('2d');
        if (tctx) {
          tctx.fillStyle = '#FFFFFF';
          tctx.fillRect(0, 0, tmp.width, tmp.height);
          tctx.drawImage(logoImg, 0, 0);
          pdf.setDrawColor(226, 232, 240);
          pdf.rect(M, y, logoSize, logoSize);
          pdf.addImage(tmp.toDataURL('image/jpeg', 0.92), 'JPEG', M + 1, y + 1, logoSize - 2, logoSize - 2);
          textX = M + logoSize + 4;
        }
      } catch {
        // skip logo gracefully if cross-origin prevents canvas export
      }
    }

    pdf.setTextColor(15, 23, 42);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(14);
    pdf.text(biz.companyName, textX, y + 5.5);
    pdf.setTextColor(29, 78, 216);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.8);
    pdf.text(biz.tagline, textX, y + 9.5);
    pdf.setTextColor(71, 85, 105);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.text(biz.address, textX, y + 13.5);
    pdf.text(`${biz.phone} | ${biz.email}`, textX, y + 17.2);

    pdf.setTextColor(15, 23, 42);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10.5);
    pdf.text('QUOTATION REQUEST RECEIPT', W - M, y + 5.5, { align: 'right' });
    pdf.setTextColor(29, 78, 216);
    pdf.setFontSize(12);
    pdf.text(record.referenceId, W - M, y + 11, { align: 'right' });
    pdf.setTextColor(71, 85, 105);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.text(`Submitted: ${formatReceiptDateTime(record.submittedAtIso)}`, W - M, y + 15.5, { align: 'right' });
    if (pageNum > 1) {
      pdf.text(`Page ${pageNum}`, W - M, y + 19, { align: 'right' });
    }

    y += 23;
    pdf.setDrawColor(15, 23, 42);
    pdf.setLineWidth(0.5);
    pdf.line(M, y, W - M, y);
    y += 6;

    if (pageNum === 1) {
      pdf.setFillColor(239, 246, 255);
      pdf.setDrawColor(147, 197, 253);
      pdf.setLineWidth(0.35);
      pdf.rect(M, y, CW, 14, 'FD');
      pdf.setTextColor(30, 64, 175);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(9.5);
      pdf.text('STATUS:  REQUEST RECEIVED', M + 5, y + 6);
      pdf.setTextColor(51, 65, 85);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.8);
      pdf.text(
        `Acknowledgement copy  •  Ref ${record.referenceId}  •  Pending team review`,
        M + 5,
        y + 10.6
      );
      pdf.setTextColor(29, 78, 216);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.5);
      pdf.text(getStatusLabel(record.status).toUpperCase(), W - M - 5, y + 8.5, { align: 'right' });
      y += 20;
    }
  };

  const paintFooter = () => {
    pdf.setDrawColor(203, 213, 225);
    pdf.setLineWidth(0.3);
    pdf.line(M, FOOTER_Y, W - M, FOOTER_Y);
    pdf.setTextColor(15, 23, 42);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);
    pdf.text(biz.footerText || RECEIPT_FOOTER_TEXT, M, FOOTER_Y + 6);
    pdf.setTextColor(100, 116, 139);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.2);
    pdf.text(`${biz.companyName} • ${biz.phone} • ${biz.email}`, M, FOOTER_Y + 10.5);
    pdf.text(`Page ${pageNum} • Ref: ${record.referenceId}`, W - M, FOOTER_Y + 6, { align: 'right' });
    pdf.text('Acknowledgement Only — Not a Final Quotation', W - M, FOOTER_Y + 10.5, { align: 'right' });
  };

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > FOOTER_Y - 5) {
      paintFooter();
      pdf.addPage();
      pageNum += 1;
      paintHeader();
    }
  };

  const drawSection = (title: string, rows: Array<[string, string]>) => {
    ensureSpace(16);
    pdf.setFillColor(241, 245, 249);
    pdf.rect(M, y, CW, 8, 'F');
    pdf.setFillColor(29, 78, 216);
    pdf.rect(M, y, 1.5, 8, 'F');
    pdf.setTextColor(15, 23, 42);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);
    pdf.text(title, M + 4.5, y + 5.4);
    y += 10.5;

    const labelW = 50;
    const valW = CW - labelW - 6;

    rows.forEach(([label, value], idx) => {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.8);
      const wrapped = pdf.splitTextToSize(value, valW) as string[];
      const rowH = Math.max(8, wrapped.length * 4.5 + 3.5);
      ensureSpace(rowH + 1);

      if (idx % 2 === 1) {
        pdf.setFillColor(248, 250, 252);
        pdf.rect(M, y, CW, rowH, 'F');
      }
      pdf.setDrawColor(226, 232, 240);
      pdf.setLineWidth(0.2);
      pdf.line(M, y + rowH, W - M, y + rowH);

      pdf.setTextColor(71, 85, 105);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8);
      pdf.text(label, M + 3, y + 5.2);

      pdf.setTextColor(15, 23, 42);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.6);
      pdf.text(wrapped, M + labelW, y + 5.2);
      y += rowH;
    });
    y += 7;
  };

  paintHeader();
  drawSection('CUSTOMER INFORMATION', customerFields);
  drawSection('SURVEY REQUIREMENT DETAILS', requirementFields);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.3);
  const p1 = pdf.splitTextToSize(biz.primaryNotice || RECEIPT_NOTICE_PRIMARY, CW - 10) as string[];
  pdf.setFontSize(7.8);
  const p2 = pdf.splitTextToSize(biz.disclaimer || RECEIPT_NOTICE_DISCLAIMER, CW - 10) as string[];
  const boxH = 11 + p1.length * 4.2 + 3 + p2.length * 4 + 5;
  ensureSpace(boxH + 4);

  pdf.setFillColor(248, 250, 252);
  pdf.setDrawColor(203, 213, 225);
  pdf.setLineWidth(0.3);
  pdf.rect(M, y, CW, boxH, 'FD');

  pdf.setTextColor(15, 23, 42);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8);
  pdf.text('IMPORTANT ACKNOWLEDGEMENT NOTICE', M + 5, y + 6.2);

  let ny = y + 11.2;
  pdf.setTextColor(30, 41, 59);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.2);
  pdf.text(p1, M + 5, ny);
  ny += p1.length * 4.2 + 3;

  pdf.setTextColor(71, 85, 105);
  pdf.setFont('helvetica', 'italic');
  pdf.setFontSize(7.8);
  pdf.text(p2, M + 5, ny);

  paintFooter();
  pdf.save(`SR-Associates-Receipt-${sanitizeFileNamePart(record.referenceId)}.pdf`);
}

// ---------------------------------------------------------------------------
// Official Final Quotation Document Generator (Admin-Prepared Only!)
// ---------------------------------------------------------------------------
export function computeOfficialQuotationTotals(q: OfficialQuotationDocument) {
  const subtotal = q.items.reduce((acc, it) => acc + Math.max(0, Number(it.quantity) || 0) * Math.max(0, Number(it.unitPrice) || 0), 0);
  const discount = Math.min(subtotal, Math.max(0, Number(q.discountAmount) || 0));
  const taxable = Math.max(0, subtotal - discount);
  const tax = q.taxEnabled ? taxable * (Math.max(0, Number(q.taxPercent) || 0) / 100) : 0;
  const total = taxable + tax;
  return { subtotal, discount, tax, total };
}

export async function downloadOfficialQuotationPdf(
  q: OfficialQuotationDocument,
  businessOverride?: Partial<QuotationBusinessInfo>
): Promise<void> {
  const biz = getVerifiedBusinessInfo(businessOverride);
  const { subtotal, discount, tax, total } = computeOfficialQuotationTotals(q);
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210;
  const M = 15;
  const CW = W - M * 2;

  pdf.setFillColor(15, 23, 42);
  pdf.rect(0, 0, W, 3.2, 'F');
  pdf.setFillColor(29, 78, 216);
  pdf.rect(0, 3.2, W, 1.2, 'F');

  let y = 16;
  pdf.setTextColor(15, 23, 42);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16);
  pdf.text(biz.companyName, M, y);
  pdf.setTextColor(29, 78, 216);
  pdf.setFontSize(8.5);
  pdf.text(biz.tagline, M, y + 4.8);
  pdf.setTextColor(71, 85, 105);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.6);
  pdf.text(`${biz.address} | ${biz.phone} | ${biz.email}`, M, y + 9.2);

  pdf.setTextColor(15, 23, 42);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11);
  pdf.text('OFFICIAL QUOTATION', W - M, y, { align: 'right' });
  pdf.setTextColor(29, 78, 216);
  pdf.setFontSize(11);
  pdf.text(q.quoteNumber, W - M, y + 5.2, { align: 'right' });
  pdf.setTextColor(71, 85, 105);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.6);
  pdf.text(`Request Ref: ${q.requestReferenceId}`, W - M, y + 9.5, { align: 'right' });
  pdf.text(`Issued: ${new Date(q.issuedDateIso).toLocaleDateString('en-IN')} | Valid: ${q.validityDays} days`, W - M, y + 13.5, { align: 'right' });

  y += 20;
  pdf.setDrawColor(15, 23, 42);
  pdf.line(M, y, W - M, y);
  y += 8;

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.setTextColor(15, 23, 42);
  pdf.text(`Prepared For: ${q.customerName}`, M, y);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.2);
  if (q.customerPhone) { y += 4.8; pdf.text(`Phone: ${q.customerPhone}`, M, y); }
  if (q.customerEmail) { y += 4.8; pdf.text(`Email: ${q.customerEmail}`, M, y); }
  y += 4.8;
  pdf.text(`Site Location: ${q.siteLocation}`, M, y);
  y += 4.8;
  pdf.text(`Service: ${q.surveyService}`, M, y);
  y += 9;

  // Table header
  pdf.setFillColor(15, 23, 42);
  pdf.rect(M, y, CW, 8, 'F');
  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8);
  pdf.text('Description', M + 3, y + 5.3);
  pdf.text('Qty', M + 108, y + 5.3, { align: 'right' });
  pdf.text('Unit Price', M + 140, y + 5.3, { align: 'right' });
  pdf.text('Amount', W - M - 3, y + 5.3, { align: 'right' });
  y += 8;

  q.items.forEach((it, idx) => {
    const lineAmt = Math.max(0, it.quantity) * Math.max(0, it.unitPrice);
    const descLines = pdf.splitTextToSize(it.description || 'Survey service', 92) as string[];
    const rowH = Math.max(8, descLines.length * 4.5 + 3.5);
    if (idx % 2 === 1) {
      pdf.setFillColor(248, 250, 252);
      pdf.rect(M, y, CW, rowH, 'F');
    }
    pdf.setDrawColor(226, 232, 240);
    pdf.line(M, y + rowH, W - M, y + rowH);
    pdf.setTextColor(15, 23, 42);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.2);
    pdf.text(descLines, M + 3, y + 5.1);
    pdf.text(`${it.quantity} ${it.unit}`, M + 108, y + 5.1, { align: 'right' });
    pdf.text(`${q.currency} ${it.unitPrice.toLocaleString('en-IN')}`, M + 140, y + 5.1, { align: 'right' });
    pdf.text(`${q.currency} ${lineAmt.toLocaleString('en-IN')}`, W - M - 3, y + 5.1, { align: 'right' });
    y += rowH;
  });

  y += 6;
  const tx = M + 115;
  pdf.setFontSize(8.5);
  pdf.setTextColor(71, 85, 105);
  pdf.text('Subtotal:', tx, y);
  pdf.setTextColor(15, 23, 42);
  pdf.text(`${q.currency} ${subtotal.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`, W - M - 3, y, { align: 'right' });

  if (discount > 0) {
    y += 5.5;
    pdf.setTextColor(71, 85, 105);
    pdf.text('Discount:', tx, y);
    pdf.setTextColor(15, 23, 42);
    pdf.text(`- ${q.currency} ${discount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`, W - M - 3, y, { align: 'right' });
  }
  if (q.taxEnabled && tax > 0) {
    y += 5.5;
    pdf.setTextColor(71, 85, 105);
    pdf.text(`Tax (${q.taxPercent}%):`, tx, y);
    pdf.setTextColor(15, 23, 42);
    pdf.text(`${q.currency} ${tax.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`, W - M - 3, y, { align: 'right' });
  }
  y += 7.5;
  pdf.setFillColor(239, 246, 255);
  pdf.rect(tx - 3, y - 5, W - M - tx + 3, 9, 'F');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10);
  pdf.setTextColor(29, 78, 216);
  pdf.text('Final Payable:', tx, y + 1);
  pdf.text(`${q.currency} ${total.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`, W - M - 3, y + 1, { align: 'right' });

  y += 14;
  if (q.paymentTerms.trim()) {
    pdf.setTextColor(15, 23, 42);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.3);
    pdf.text('Payment Terms', M, y);
    y += 4.5;
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(51, 65, 85);
    const lines = pdf.splitTextToSize(q.paymentTerms, CW) as string[];
    pdf.text(lines, M, y);
    y += lines.length * 4.2 + 5;
  }
  if (q.additionalConditions.trim()) {
    pdf.setTextColor(15, 23, 42);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.3);
    pdf.text('Additional Conditions', M, y);
    y += 4.5;
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(51, 65, 85);
    const lines = pdf.splitTextToSize(q.additionalConditions, CW) as string[];
    pdf.text(lines, M, y);
    y += lines.length * 4.2 + 10;
  }

  // Authorized Signature Area
  y = Math.max(y, 246);
  pdf.setDrawColor(148, 163, 184);
  pdf.line(W - M - 60, y + 12, W - M, y + 12);
  pdf.setTextColor(15, 23, 42);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.text(q.authorizedBy || biz.companyName, W - M - 30, y + 17, { align: 'center' });
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.2);
  pdf.setTextColor(100, 116, 139);
  pdf.text('Authorized Signatory', W - M - 30, y + 21, { align: 'center' });

  pdf.save(`SR-Associates-Quotation-${sanitizeFileNamePart(q.quoteNumber)}.pdf`);
}

export async function downloadOfficialQuotationJpg(
  q: OfficialQuotationDocument,
  businessOverride?: Partial<QuotationBusinessInfo>
): Promise<void> {
  const biz = getVerifiedBusinessInfo(businessOverride);
  const logoImg = await loadImage(biz.logoSrc);
  const { subtotal, discount, tax, total } = computeOfficialQuotationTotals(q);

  const W = 1654;
  const H = 2339;
  const M = 104;
  const CW = W - M * 2;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, W, 18);
  ctx.fillStyle = '#1D4ED8';
  ctx.fillRect(0, 18, W, 6);

  let y = 76;
  const logoSize = 104;
  if (logoImg) {
    const ratio = Math.min(92 / (logoImg.naturalWidth || 1), 92 / (logoImg.naturalHeight || 1));
    const dw = (logoImg.naturalWidth || 1) * ratio;
    const dh = (logoImg.naturalHeight || 1) * ratio;
    ctx.drawImage(logoImg, M + (logoSize - dw) / 2, y + (logoSize - dh) / 2, dw, dh);
  }
  const bx = logoImg ? M + logoSize + 24 : M;
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 44px "Segoe UI", Arial, sans-serif';
  ctx.fillText(biz.companyName, bx, y + 40);
  ctx.fillStyle = '#1D4ED8';
  ctx.font = '600 21px "Segoe UI", Arial, sans-serif';
  ctx.fillText(biz.tagline, bx, y + 72);
  ctx.fillStyle = '#475569';
  ctx.font = '18px "Segoe UI", Arial, sans-serif';
  ctx.fillText(`${biz.address}  |  ${biz.phone}`, bx, y + 102);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 30px "Segoe UI", Arial, sans-serif';
  ctx.fillText('OFFICIAL QUOTATION', W - M, y + 36);
  ctx.fillStyle = '#1D4ED8';
  ctx.font = 'bold 28px "Segoe UI", Arial, sans-serif';
  ctx.fillText(q.quoteNumber, W - M, y + 72);
  ctx.fillStyle = '#475569';
  ctx.font = '18px "Segoe UI", Arial, sans-serif';
  ctx.fillText(`Ref: ${q.requestReferenceId}  |  Valid ${q.validityDays} days`, W - M, y + 102);
  ctx.textAlign = 'left';

  y += 150;
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(M, y); ctx.lineTo(W - M, y); ctx.stroke();
  y += 46;

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 26px "Segoe UI", Arial, sans-serif';
  ctx.fillText(`Prepared For: ${q.customerName}`, M, y);
  y += 34;
  ctx.fillStyle = '#475569';
  ctx.font = '21px "Segoe UI", Arial, sans-serif';
  ctx.fillText(`${q.siteLocation}  •  ${q.surveyService}`, M, y);
  if (q.customerPhone || q.customerEmail) {
    y += 30;
    ctx.fillText([q.customerPhone, q.customerEmail].filter(Boolean).join('  |  '), M, y);
  }
  y += 48;

  ctx.fillStyle = '#0F172A';
  ctx.fillRect(M, y, CW, 56);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 21px "Segoe UI", Arial, sans-serif';
  ctx.fillText('DESCRIPTION', M + 22, y + 36);
  ctx.textAlign = 'right';
  ctx.fillText('QTY', M + 950, y + 36);
  ctx.fillText('UNIT PRICE', M + 1190, y + 36);
  ctx.fillText('AMOUNT', W - M - 22, y + 36);
  ctx.textAlign = 'left';
  y += 56;

  q.items.forEach((it, idx) => {
    const amt = Math.max(0, it.quantity) * Math.max(0, it.unitPrice);
    ctx.fillStyle = idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
    ctx.fillRect(M, y, CW, 62);
    ctx.strokeStyle = '#E2E8F0';
    ctx.strokeRect(M, y, CW, 62);
    ctx.fillStyle = '#0F172A';
    ctx.font = '21px "Segoe UI", Arial, sans-serif';
    ctx.fillText(it.description.slice(0, 52), M + 22, y + 39);
    ctx.textAlign = 'right';
    ctx.fillText(`${it.quantity} ${it.unit}`, M + 950, y + 39);
    ctx.fillText(`${q.currency} ${it.unitPrice.toLocaleString('en-IN')}`, M + 1190, y + 39);
    ctx.fillText(`${q.currency} ${amt.toLocaleString('en-IN')}`, W - M - 22, y + 39);
    ctx.textAlign = 'left';
    y += 62;
  });

  y += 44;
  ctx.textAlign = 'right';
  ctx.font = '22px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText(`Subtotal:  ${q.currency} ${subtotal.toLocaleString('en-IN')}`, W - M - 22, y);
  if (discount > 0) {
    y += 34;
    ctx.fillText(`Discount:  - ${q.currency} ${discount.toLocaleString('en-IN')}`, W - M - 22, y);
  }
  if (q.taxEnabled && tax > 0) {
    y += 34;
    ctx.fillText(`Tax (${q.taxPercent}%):  ${q.currency} ${tax.toLocaleString('en-IN')}`, W - M - 22, y);
  }
  y += 48;
  ctx.fillStyle = '#EFF6FF';
  ctx.fillRect(W - M - 520, y - 40, 520, 62);
  ctx.fillStyle = '#1D4ED8';
  ctx.font = 'bold 30px "Segoe UI", Arial, sans-serif';
  ctx.fillText(`Final Payable: ${q.currency} ${total.toLocaleString('en-IN')}`, W - M - 22, y);
  ctx.textAlign = 'left';

  y += 60;
  if (q.paymentTerms.trim()) {
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 21px "Segoe UI", Arial, sans-serif';
    ctx.fillText('Payment Terms:', M, y);
    y += 30;
    ctx.fillStyle = '#475569';
    ctx.font = '20px "Segoe UI", Arial, sans-serif';
    wrapCanvasText(ctx, q.paymentTerms, CW).slice(0, 6).forEach((ln) => {
      ctx.fillText(ln, M, y);
      y += 28;
    });
    y += 18;
  }

  ctx.strokeStyle = '#94A3B8';
  ctx.beginPath(); ctx.moveTo(W - M - 400, H - 240); ctx.lineTo(W - M, H - 240); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 22px "Segoe UI", Arial, sans-serif';
  ctx.fillText(q.authorizedBy || biz.companyName, W - M - 200, H - 204);
  ctx.fillStyle = '#64748B';
  ctx.font = '18px "Segoe UI", Arial, sans-serif';
  ctx.fillText('Authorized Signatory', W - M - 200, H - 174);
  ctx.textAlign = 'left';

  triggerDownload(
    canvas.toDataURL('image/jpeg', 0.94),
    `SR-Associates-Quotation-${sanitizeFileNamePart(q.quoteNumber)}.jpg`
  );
}
