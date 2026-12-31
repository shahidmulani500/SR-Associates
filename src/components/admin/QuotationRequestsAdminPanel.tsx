import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Briefcase,
  CheckCircle2,
  Download,
  Eye,
  FileDown,
  FileSpreadsheet,
  LayoutGrid,
  Loader2,
  Mail,
  MessageCircle,
  Phone,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  Save,
  Search,
  Send,
  Table2,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import {
  computeOfficialQuotationTotals,
  downloadOfficialQuotationJpg,
  downloadOfficialQuotationPdf,
  downloadReceiptJpg,
  downloadReceiptPdf,
  fetchAdminNotesMapFromFirestore,
  fetchAdminQuotationRequestsFromFirestore,
  formatReceiptDateTime,
  getDecisionBadgeClass,
  getDecisionLabel,
  getStatusBadgeClass,
  getStatusLabel,
  normalizeQuotationStatus,
  QUOTATION_STATUS_OPTIONS,
  renderReceiptToJpgPages,
  sanitizeFileNamePart,
  saveAdminNoteInFirestore,
  updateQuotationRequestInFirestore,
  type OfficialQuotationDocument,
  type OfficialQuotationLineItem,
  type QuotationBusinessInfo,
  type QuotationDecisionStatus,
  type QuotationRequestRecord,
  type QuotationRequestStatus,
  type ReceiptAttachmentMeta,
  type WhatsAppReceiptStatus,
} from '../../lib/quotationReceipt';
import { QuotationReceiptCard } from '../quotation/QuotationReceiptCard';
import { BUSINESS_CONFIG, buildWhatsAppLink } from '../../config/business';
import type { BusinessSettings, SurveyRequest } from '../../types/platform';

interface QuotationRequestsAdminPanelProps {
  requests: SurveyRequest[];
  services: Array<{ id: number; title: string }>;
  businessSettings?: BusinessSettings | null;
  onReload: () => Promise<void> | void;
  onConvertRequest: (req: SurveyRequest) => Promise<void> | void;
  pushToast: (msg: string, tone?: 'success' | 'warning' | 'error' | 'info') => void;
}

type SegmentTab =
  | 'all'
  | 'new_request'
  | 'decision_accepted'
  | 'decision_rejected'
  | 'contacted'
  | 'quotation_prepared'
  | 'quotation_sent'
  | 'approved'
  | 'completed'
  | 'archived';

const SEGMENT_TABS: Array<{ id: SegmentTab; label: string }> = [
  { id: 'all', label: 'All Requests' },
  { id: 'new_request', label: 'New Requests' },
  { id: 'decision_accepted', label: 'Accepted' },
  { id: 'decision_rejected', label: 'Rejected' },
  { id: 'contacted', label: 'Contacted' },
  { id: 'quotation_prepared', label: 'Quotation Prepared' },
  { id: 'quotation_sent', label: 'Quotation Sent' },
  { id: 'approved', label: 'Approved' },
  { id: 'completed', label: 'Completed' },
  { id: 'archived', label: 'Archived' },
];

interface ParsedMeta {
  cityDistrict?: string;
  preferredContact?: string;
  propertyType?: string;
  plotOrSurveyNumber?: string;
  additionalRequirements?: string;
  attachments?: ReceiptAttachmentMeta[];
  archived?: boolean;
  internalNotes?: string;
}

function parseAttachmentsJson(raw?: string): ParsedMeta {
  if (!raw) return {};
  try {
    const obj = JSON.parse(raw) as Record<string, unknown>;
    if (!obj || typeof obj !== 'object') return {};
    const attachments = Array.isArray(obj.attachments)
      ? obj.attachments
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .map((item) => ({
            name: String(item.name || '').trim(),
            sizeBytes: typeof item.sizeBytes === 'number' ? item.sizeBytes : undefined,
            mimeType: typeof item.mimeType === 'string' ? item.mimeType : undefined,
            storagePath: typeof item.storagePath === 'string' ? item.storagePath : undefined,
          }))
          .filter((a) => a.name.length > 0)
      : undefined;
    return {
      cityDistrict: typeof obj.cityDistrict === 'string' ? obj.cityDistrict : undefined,
      preferredContact: typeof obj.preferredContact === 'string' ? obj.preferredContact : undefined,
      propertyType: typeof obj.propertyType === 'string' ? obj.propertyType : undefined,
      plotOrSurveyNumber: typeof obj.plotOrSurveyNumber === 'string' ? obj.plotOrSurveyNumber : undefined,
      additionalRequirements:
        typeof obj.additionalRequirements === 'string' ? obj.additionalRequirements : undefined,
      attachments,
      archived: Boolean(obj.archived),
      internalNotes: typeof obj.internalNotes === 'string' ? obj.internalNotes : undefined,
    };
  } catch {
    return {};
  }
}

function toIsoDate(raw: unknown): string {
  if (typeof raw === 'string' && raw.trim()) {
    const d = new Date(raw);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) return raw.toISOString();
  return new Date().toISOString();
}

function formatWaLabel(status?: WhatsAppReceiptStatus): { text: string; toneClass: string } {
  switch (status) {
    case 'sent':
      return {
        text: 'WhatsApp Sent',
        toneClass: 'text-emerald-700 dark:text-emerald-400',
      };
    case 'failed':
      return {
        text: 'WhatsApp Failed',
        toneClass: 'text-rose-700 dark:text-rose-400',
      };
    case 'not_configured':
      return {
        text: 'API Not Configured',
        toneClass: 'text-amber-700 dark:text-amber-400',
      };
    case 'skipped':
      return {
        text: 'Auto-Send Off',
        toneClass: 'text-ink-muted',
      };
    default:
      return {
        text: 'WhatsApp Pending',
        toneClass: 'text-blue-700 dark:text-sky-400',
      };
  }
}

export const QuotationRequestsAdminPanel: React.FC<QuotationRequestsAdminPanelProps> = ({
  requests,
  services,
  businessSettings,
  onReload,
  onConvertRequest,
  pushToast,
}) => {
  const [firestoreRecords, setFirestoreRecords] = useState<QuotationRequestRecord[]>([]);
  const [notesMap, setNotesMap] = useState<Record<string, string>>({});
  const [loadingCloud, setLoadingCloud] = useState(false);

  // Filters, sorting & layout toggle
  const [search, setSearch] = useState('');
  const [segmentTab, setSegmentTab] = useState<SegmentTab>('all');
  const [serviceFilter, setServiceFilter] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'name' | 'status'>('newest');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  // Selected request modals & decision dialog
  const [viewingRecord, setViewingRecord] = useState<QuotationRequestRecord | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [waRetryId, setWaRetryId] = useState<string | null>(null);
  const [exportBusyKey, setExportBusyKey] = useState<string | null>(null);

  const [rejectModalRecord, setRejectModalRecord] = useState<QuotationRequestRecord | null>(null);
  const [rejectReasonInput, setRejectReasonInput] = useState('');

  // Official Final Quotation Builder modal
  const [quoteModalRecord, setQuoteModalRecord] = useState<QuotationRequestRecord | null>(null);
  const [quoteNumber, setQuoteNumber] = useState('');
  const [validityDays, setValidityDays] = useState(15);
  const [currency, setCurrency] = useState('INR');
  const [lineItems, setLineItems] = useState<OfficialQuotationLineItem[]>([]);
  const [taxEnabled, setTaxEnabled] = useState(false);
  const [taxPercent, setTaxPercent] = useState(18);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [paymentTerms, setPaymentTerms] = useState(
    '50% advance on work order confirmation, balance 50% on delivery of final survey drawings/reports.'
  );
  const [additionalConditions, setAdditionalConditions] = useState(
    'Site access and boundary clearing to be arranged by the client prior to fieldwork. Private survey drawings are for planning and technical reference only and do not replace official government land measurement.'
  );
  const [authorizedBy, setAuthorizedBy] = useState(
    businessSettings?.companyName || BUSINESS_CONFIG.brandName
  );
  const [markPreparedOnExport, setMarkPreparedOnExport] = useState(true);
  const [quoteBusy, setQuoteBusy] = useState<'pdf' | 'jpg' | null>(null);

  const businessOverride = useMemo<Partial<QuotationBusinessInfo>>(
    () => ({
      companyName: businessSettings?.companyName || BUSINESS_CONFIG.brandName,
      tagline: businessSettings?.tagline || BUSINESS_CONFIG.tagline,
      address: businessSettings?.address || BUSINESS_CONFIG.officeAddress,
      phone: businessSettings?.phone || BUSINESS_CONFIG.owner.phoneDisplay,
      email: businessSettings?.email || BUSINESS_CONFIG.businessEmail,
      workingHours: businessSettings?.workingHours || BUSINESS_CONFIG.workingHours,
      logoSrc: BUSINESS_CONFIG.logoSrc,
    }),
    [businessSettings]
  );

  const loadFirestoreExtras = useCallback(async () => {
    setLoadingCloud(true);
    try {
      const [fsList, fsNotes] = await Promise.all([
        fetchAdminQuotationRequestsFromFirestore(),
        fetchAdminNotesMapFromFirestore(),
      ]);
      setFirestoreRecords(fsList);
      setNotesMap(fsNotes);
    } finally {
      setLoadingCloud(false);
    }
  }, []);

  useEffect(() => {
    void loadFirestoreExtras();
  }, [loadFirestoreExtras]);

  // Live auto-refresh when customer submits or WhatsApp/Decision state changes
  useEffect(() => {
    const onRealtime = (ev: Event) => {
      const detail = (ev as CustomEvent<{ type?: string }>).detail;
      if (
        detail?.type &&
        ['request:created', 'request:decision', 'request:whatsapp', 'request:updated'].includes(
          detail.type
        )
      ) {
        void onReload();
        void loadFirestoreExtras();
      }
    };
    window.addEventListener('sr:realtime', onRealtime);
    return () => window.removeEventListener('sr:realtime', onRealtime);
  }, [onReload, loadFirestoreExtras]);

  // Merge SQL rows with Firestore records (keyed by referenceId)
  const mergedRecords = useMemo<QuotationRequestRecord[]>(() => {
    const byRef = new Map<string, QuotationRequestRecord>();

    for (const r of requests) {
      const meta = parseAttachmentsJson(r.attachmentsJson);
      const safeKey = sanitizeFileNamePart(r.referenceId);
      const rec: QuotationRequestRecord = {
        id: r.id,
        referenceId: r.referenceId || `REQ-${r.id}`,
        source: 'sql',
        submittedAtIso: toIsoDate(r.createdAt),
        status: normalizeQuotationStatus(r.status),
        decisionStatus: (r.decisionStatus as QuotationDecisionStatus) || 'pending',
        decisionReason: r.decisionReason || undefined,
        decisionAtIso: r.decisionAt ? toIsoDate(r.decisionAt) : undefined,
        decisionByName: r.decisionByName || undefined,
        whatsappStatus: (r.whatsappStatus as WhatsAppReceiptStatus) || 'pending',
        whatsappMessageId: r.whatsappMessageId || undefined,
        whatsappError: r.whatsappError || undefined,
        whatsappSentAtIso: r.whatsappSentAt ? toIsoDate(r.whatsappSentAt) : undefined,
        whatsappAttempts: typeof r.whatsappAttempts === 'number' ? r.whatsappAttempts : undefined,
        receiptJpgUrl: r.receiptJpgUrl || undefined,
        receiptJpgPath: r.receiptJpgPath || undefined,
        archived: Boolean(meta.archived),
        fullName: r.clientName,
        mobile: r.phone,
        email: r.email || undefined,
        siteLocation: r.location,
        cityDistrict: meta.cityDistrict,
        preferredContact: meta.preferredContact,
        surveyService: r.surveyType,
        propertyType: meta.propertyType,
        plotOrSurveyNumber: meta.plotOrSurveyNumber,
        landArea: r.areaValue || undefined,
        areaUnit: r.areaUnit || undefined,
        preferredDate: r.preferredDate || undefined,
        projectDescription: r.notes || undefined,
        additionalRequirements: meta.additionalRequirements,
        attachments: meta.attachments,
        internalNotes: notesMap[safeKey] ?? meta.internalNotes ?? '',
      };
      byRef.set(rec.referenceId.toUpperCase(), rec);
    }

    for (const fs of firestoreRecords) {
      const key = fs.referenceId.toUpperCase();
      const safeKey = sanitizeFileNamePart(fs.referenceId);
      const existing = byRef.get(key);
      if (existing) {
        existing.firestoreId = fs.firestoreId;
        existing.source = 'both';
        existing.internalNotes = notesMap[safeKey] ?? existing.internalNotes ?? '';
        if (!existing.cityDistrict && fs.cityDistrict) existing.cityDistrict = fs.cityDistrict;
        if (!existing.preferredContact && fs.preferredContact) existing.preferredContact = fs.preferredContact;
        if (!existing.propertyType && fs.propertyType) existing.propertyType = fs.propertyType;
        if (!existing.plotOrSurveyNumber && fs.plotOrSurveyNumber) existing.plotOrSurveyNumber = fs.plotOrSurveyNumber;
        if (!existing.additionalRequirements && fs.additionalRequirements) {
          existing.additionalRequirements = fs.additionalRequirements;
        }
        if ((!existing.attachments || existing.attachments.length === 0) && fs.attachments) {
          existing.attachments = fs.attachments;
        }
        if (!existing.receiptJpgUrl && fs.receiptJpgUrl) existing.receiptJpgUrl = fs.receiptJpgUrl;
      } else {
        byRef.set(key, {
          ...fs,
          internalNotes: notesMap[safeKey] ?? '',
        });
      }
    }

    return Array.from(byRef.values());
  }, [requests, firestoreRecords, notesMap]);

  const serviceOptions = useMemo(() => {
    const set = new Set<string>();
    services.forEach((s) => {
      if (s.title) set.add(s.title);
    });
    mergedRecords.forEach((r) => {
      if (r.surveyService) set.add(r.surveyService);
    });
    return Array.from(set).sort();
  }, [services, mergedRecords]);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    const fromMs = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : null;
    const toMs = dateTo ? new Date(`${dateTo}T23:59:59`).getTime() : null;

    const list = mergedRecords.filter((rec) => {
      if (segmentTab === 'archived') {
        if (!rec.archived) return false;
      } else {
        if (rec.archived) return false;
        if (segmentTab === 'new_request' && rec.status !== 'new_request') return false;
        if (segmentTab === 'decision_accepted' && rec.decisionStatus !== 'accepted') return false;
        if (segmentTab === 'decision_rejected' && rec.decisionStatus !== 'rejected') return false;
        if (segmentTab === 'contacted' && rec.status !== 'contacted') return false;
        if (segmentTab === 'quotation_prepared' && rec.status !== 'quotation_prepared') return false;
        if (segmentTab === 'quotation_sent' && rec.status !== 'quotation_sent') return false;
        if (segmentTab === 'approved' && rec.status !== 'approved') return false;
        if (segmentTab === 'completed' && rec.status !== 'completed') return false;
      }

      if (serviceFilter !== 'all' && rec.surveyService !== serviceFilter) return false;

      const ts = new Date(rec.submittedAtIso).getTime();
      if (fromMs !== null && Number.isFinite(ts) && ts < fromMs) return false;
      if (toMs !== null && Number.isFinite(ts) && ts > toMs) return false;

      if (q) {
        const hay = [
          rec.referenceId,
          rec.fullName,
          rec.mobile,
          rec.email || '',
          rec.siteLocation,
          rec.cityDistrict || '',
          rec.surveyService,
          rec.plotOrSurveyNumber || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'oldest') {
        return new Date(a.submittedAtIso).getTime() - new Date(b.submittedAtIso).getTime();
      }
      if (sortBy === 'name') {
        return a.fullName.localeCompare(b.fullName);
      }
      if (sortBy === 'status') {
        return a.status.localeCompare(b.status);
      }
      return new Date(b.submittedAtIso).getTime() - new Date(a.submittedAtIso).getTime();
    });

    return list;
  }, [mergedRecords, search, segmentTab, serviceFilter, dateFrom, dateTo, sortBy]);

  const kpiStats = useMemo(() => {
    const active = mergedRecords.filter((r) => !r.archived);
    return {
      total: active.length,
      pendingDecision: active.filter((r) => (r.decisionStatus || 'pending') === 'pending').length,
      accepted: active.filter((r) => r.decisionStatus === 'accepted').length,
      rejected: active.filter((r) => r.decisionStatus === 'rejected').length,
      completed: active.filter((r) => r.status === 'completed').length,
    };
  }, [mergedRecords]);

  const handleDecision = async (
    rec: QuotationRequestRecord,
    decision: 'accepted' | 'rejected',
    reason = ''
  ) => {
    setBusyId(rec.referenceId);
    try {
      let nextStatus: QuotationRequestStatus =
        decision === 'accepted'
          ? rec.status === 'new_request'
            ? 'under_review'
            : rec.status
          : 'rejected';
      let decisionAtIso = new Date().toISOString();
      let decisionByName = 'Admin';

      if (rec.id !== undefined) {
        const res = await apiFetch<{
          request?: {
            status?: string;
            decisionAt?: string;
            decisionByName?: string;
          };
        }>(`/api/admin/requests/${encodeURIComponent(String(rec.id))}/decision`, {
          method: 'POST',
          body: JSON.stringify({ decision, reason: reason.trim() }),
        });
        if (res.request?.status) nextStatus = normalizeQuotationStatus(res.request.status);
        if (res.request?.decisionAt) decisionAtIso = res.request.decisionAt;
        if (res.request?.decisionByName) decisionByName = res.request.decisionByName;
      }

      if (rec.firestoreId) {
        await updateQuotationRequestInFirestore(rec.firestoreId, {
          decisionStatus: decision,
          decisionReason: reason.trim(),
          decisionAtIso,
          decisionByName,
          status: nextStatus,
        });
      }

      pushToast(
        decision === 'accepted'
          ? `${rec.referenceId} accepted — customer portal updated live.`
          : `${rec.referenceId} rejected — customer portal updated live.`,
        decision === 'accepted' ? 'success' : 'warning'
      );

      if (viewingRecord && viewingRecord.referenceId === rec.referenceId) {
        setViewingRecord({
          ...viewingRecord,
          decisionStatus: decision,
          decisionReason: reason.trim() || undefined,
          decisionAtIso,
          decisionByName,
          status: nextStatus,
        });
      }
      setRejectModalRecord(null);
      setRejectReasonInput('');
      await Promise.all([onReload(), loadFirestoreExtras()]);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Decision update failed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRetryWhatsApp = async (rec: QuotationRequestRecord) => {
    if (rec.id === undefined) {
      pushToast('WhatsApp dispatch retry is available for database-backed requests.', 'warning');
      return;
    }
    setWaRetryId(rec.referenceId);
    try {
      const pages = await renderReceiptToJpgPages(rec, businessOverride);
      if (!pages[0]) throw new Error('Could not render receipt JPEG.');

      const res = await apiFetch<{
        ok?: boolean;
        status?: WhatsAppReceiptStatus;
        error?: string | null;
        sentAt?: string | null;
      }>(`/api/admin/requests/${encodeURIComponent(String(rec.id))}/whatsapp-retry`, {
        method: 'POST',
        body: JSON.stringify({ receiptJpgBase64: pages[0] }),
      });

      if (rec.firestoreId) {
        await updateQuotationRequestInFirestore(rec.firestoreId, {
          whatsappStatus: res.status || (res.ok ? 'sent' : 'failed'),
          whatsappError: res.error || '',
          whatsappSentAtIso: res.sentAt || undefined,
        });
      }

      if (res.ok) {
        pushToast(`Receipt JPG sent to Admin WhatsApp for ${rec.referenceId}.`, 'success');
      } else {
        pushToast(res.error || 'WhatsApp Cloud API is not configured or rejected delivery.', 'warning');
      }

      if (viewingRecord && viewingRecord.referenceId === rec.referenceId) {
        setViewingRecord({
          ...viewingRecord,
          whatsappStatus: res.status || (res.ok ? 'sent' : 'failed'),
          whatsappError: res.error || undefined,
          whatsappSentAtIso: res.sentAt || undefined,
        });
      }
      await Promise.all([onReload(), loadFirestoreExtras()]);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'WhatsApp retry failed.', 'error');
    } finally {
      setWaRetryId(null);
    }
  };

  const handleUpdateStatus = async (rec: QuotationRequestRecord, nextStatus: QuotationRequestStatus) => {
    const key = rec.referenceId;
    setBusyId(key);
    try {
      if (rec.id !== undefined) {
        await apiFetch(`/api/survey-requests/${encodeURIComponent(String(rec.id))}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: nextStatus }),
        });
      }
      if (rec.firestoreId) {
        await updateQuotationRequestInFirestore(rec.firestoreId, { status: nextStatus });
      }
      pushToast(`${rec.referenceId} updated to ${getStatusLabel(nextStatus)}.`, 'success');
      if (viewingRecord && viewingRecord.referenceId === rec.referenceId) {
        setViewingRecord({ ...viewingRecord, status: nextStatus });
      }
      await Promise.all([onReload(), loadFirestoreExtras()]);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Status update failed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleArchive = async (rec: QuotationRequestRecord) => {
    const nextArchived = !rec.archived;
    setBusyId(rec.referenceId);
    try {
      if (rec.id !== undefined) {
        await apiFetch(`/api/survey-requests/${encodeURIComponent(String(rec.id))}`, {
          method: 'PATCH',
          body: JSON.stringify({ archived: nextArchived }),
        });
      }
      if (rec.firestoreId) {
        await updateQuotationRequestInFirestore(rec.firestoreId, { archived: nextArchived });
      }
      pushToast(
        nextArchived
          ? `${rec.referenceId} moved to archive.`
          : `${rec.referenceId} restored to active queue.`,
        'success'
      );
      if (viewingRecord && viewingRecord.referenceId === rec.referenceId) {
        setViewingRecord({ ...viewingRecord, archived: nextArchived });
      }
      await Promise.all([onReload(), loadFirestoreExtras()]);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not update archive state.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveInternalNotes = async () => {
    if (!viewingRecord) return;
    setSavingNote(true);
    try {
      const cleaned = noteDraft.trim();
      const safeId = sanitizeFileNamePart(viewingRecord.referenceId);
      if (viewingRecord.id !== undefined) {
        await apiFetch(`/api/survey-requests/${encodeURIComponent(String(viewingRecord.id))}`, {
          method: 'PATCH',
          body: JSON.stringify({ internalNotes: cleaned }),
        });
      }
      await saveAdminNoteInFirestore(viewingRecord.referenceId, cleaned);
      setNotesMap((prev) => ({ ...prev, [safeId]: cleaned }));
      setViewingRecord({ ...viewingRecord, internalNotes: cleaned });
      pushToast('Internal admin notes saved (hidden from customer receipt).', 'success');
      await onReload();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to save internal notes.', 'error');
    } finally {
      setSavingNote(false);
    }
  };

  const handleDownloadJpg = async (rec: QuotationRequestRecord) => {
    const key = `jpg-${rec.referenceId}`;
    setExportBusyKey(key);
    try {
      const res = await downloadReceiptJpg(rec, businessOverride);
      pushToast(
        res.pagesCount > 1
          ? `Downloaded ${res.pagesCount} receipt JPEG pages for ${rec.referenceId}.`
          : `Downloaded JPEG receipt for ${rec.referenceId}.`,
        'success'
      );
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'JPEG download failed.', 'error');
    } finally {
      setExportBusyKey(null);
    }
  };

  const handleDownloadPdf = async (rec: QuotationRequestRecord) => {
    const key = `pdf-${rec.referenceId}`;
    setExportBusyKey(key);
    try {
      await downloadReceiptPdf(rec, businessOverride);
      pushToast(`Downloaded PDF receipt for ${rec.referenceId}.`, 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'PDF download failed.', 'error');
    } finally {
      setExportBusyKey(null);
    }
  };

  const handleExportCsv = () => {
    if (filteredRecords.length === 0) {
      pushToast('No requests to export.', 'warning');
      return;
    }
    const headers = [
      'Reference Number',
      'Customer Name',
      'Mobile',
      'Email',
      'Survey Service',
      'Site Location',
      'City / District',
      'Property Type',
      'Plot / Survey No.',
      'Land Area',
      'Preferred Date',
      'Receipt Decision',
      'Decision Note',
      'Workflow Status',
      'WhatsApp Dispatch',
      'Archived',
      'Submitted At',
      'Internal Notes',
    ];
    const csvLines = [
      headers.join(','),
      ...filteredRecords.map((r) =>
        [
          r.referenceId,
          r.fullName,
          r.mobile,
          r.email || '',
          r.surveyService,
          r.siteLocation,
          r.cityDistrict || '',
          r.propertyType || '',
          r.plotOrSurveyNumber || '',
          r.landArea ? `${r.landArea} ${r.areaUnit || ''}`.trim() : '',
          r.preferredDate || '',
          getDecisionLabel(r.decisionStatus),
          r.decisionReason || '',
          getStatusLabel(r.status),
          formatWaLabel(r.whatsappStatus).text,
          r.archived ? 'Yes' : 'No',
          formatReceiptDateTime(r.submittedAtIso),
          r.internalNotes || '',
        ]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(',')
      ),
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SR-Associates-Upcoming-Requests-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast(`Exported ${filteredRecords.length} request(s) to CSV.`, 'success');
  };

  const openViewer = (rec: QuotationRequestRecord) => {
    setViewingRecord(rec);
    setNoteDraft(rec.internalNotes || '');
  };

  const openOfficialQuoteBuilder = (rec: QuotationRequestRecord) => {
    const year = new Date().getFullYear();
    const suffix = rec.referenceId.split('-').pop() || Math.floor(1000 + Math.random() * 9000);
    setQuoteModalRecord(rec);
    setQuoteNumber(`SR-Q-${year}-${suffix}`);
    setValidityDays(15);
    setCurrency('INR');
    setLineItems([
      {
        description: rec.surveyService || 'Land Surveying Service',
        quantity: 1,
        unit: 'job',
        unitPrice: 0,
      },
    ]);
    setTaxEnabled(false);
    setTaxPercent(18);
    setDiscountAmount(0);
    setAuthorizedBy(businessSettings?.companyName || BUSINESS_CONFIG.brandName);
  };

  const currentOfficialQuote: OfficialQuotationDocument | null = quoteModalRecord
    ? {
        quoteNumber: quoteNumber.trim() || `SR-Q-${Date.now()}`,
        requestReferenceId: quoteModalRecord.referenceId,
        issuedDateIso: new Date().toISOString(),
        validityDays: Math.max(1, Number(validityDays) || 15),
        customerName: quoteModalRecord.fullName,
        customerPhone: quoteModalRecord.mobile,
        customerEmail: quoteModalRecord.email,
        siteLocation: quoteModalRecord.siteLocation,
        surveyService: quoteModalRecord.surveyService,
        items: lineItems,
        taxEnabled,
        taxPercent: Math.max(0, Number(taxPercent) || 0),
        discountAmount: Math.max(0, Number(discountAmount) || 0),
        paymentTerms,
        additionalConditions,
        authorizedBy: authorizedBy.trim() || BUSINESS_CONFIG.brandName,
        currency,
      }
    : null;

  const officialTotals = currentOfficialQuote
    ? computeOfficialQuotationTotals(currentOfficialQuote)
    : { subtotal: 0, discount: 0, tax: 0, total: 0 };

  const handleExportOfficialQuote = async (format: 'pdf' | 'jpg') => {
    if (!currentOfficialQuote || !quoteModalRecord) return;
    if (currentOfficialQuote.items.length === 0) {
      pushToast('Add at least one line item.', 'warning');
      return;
    }
    setQuoteBusy(format);
    try {
      if (format === 'pdf') {
        await downloadOfficialQuotationPdf(currentOfficialQuote, businessOverride);
      } else {
        await downloadOfficialQuotationJpg(currentOfficialQuote, businessOverride);
      }
      if (markPreparedOnExport && quoteModalRecord.status !== 'quotation_prepared') {
        await handleUpdateStatus(quoteModalRecord, 'quotation_prepared');
      }
      pushToast(`Downloaded Official Quotation (${format.toUpperCase()}) ${currentOfficialQuote.quoteNumber}.`, 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Official quotation export failed.', 'error');
    } finally {
      setQuoteBusy(null);
    }
  };

  const findRawSqlRequest = (rec: QuotationRequestRecord): SurveyRequest | undefined => {
    if (rec.id === undefined) return undefined;
    return requests.find((r) => String(r.id) === String(rec.id));
  };

  return (
    <div className="space-y-4">
      {/* Section Header & KPI Bar */}
      <div className="rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-navy">
              Upcoming Requests &amp; Bookings
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Accept or reject incoming quotation receipts (syncing live to the customer portal), verify WhatsApp receipt delivery, and manage quotations &amp; project handovers.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-lg border border-gridline bg-paper p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 font-semibold transition-colors ${
                  viewMode === 'cards'
                    ? 'bg-paper-pure text-navy shadow-sm'
                    : 'text-ink-muted hover:text-navy'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" /> Cards
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 font-semibold transition-colors ${
                  viewMode === 'table'
                    ? 'bg-paper-pure text-navy shadow-sm'
                    : 'text-ink-muted hover:text-navy'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" /> Table
              </button>
            </div>
            <button
              type="button"
              onClick={() => void Promise.all([onReload(), loadFirestoreExtras()])}
              disabled={loadingCloud}
              className="inline-flex items-center gap-1.5 rounded-lg border border-gridline bg-paper px-3 py-2 text-xs font-semibold text-navy hover:border-peg"
            >
              {loadingCloud ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              Sync
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg bg-navy px-3.5 py-2 text-xs font-semibold text-paper hover:bg-navy-soft"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Export CSV ({filteredRecords.length})
            </button>
          </div>
        </div>

        {/* 5 KPI Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
          <div className="rounded-lg border border-gridline bg-paper px-3.5 py-2.5">
            <span className="text-ink-subtle block text-[11px] font-semibold">Total Active</span>
            <strong className="font-display text-xl text-navy tabular-nums">{kpiStats.total}</strong>
          </div>
          <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50/60 dark:bg-amber-950/30 px-3.5 py-2.5">
            <span className="text-amber-800 dark:text-amber-300 block text-[11px] font-semibold">Pending Decision</span>
            <strong className="font-display text-xl text-amber-900 dark:text-amber-200 tabular-nums">{kpiStats.pendingDecision}</strong>
          </div>
          <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/30 px-3.5 py-2.5">
            <span className="text-emerald-800 dark:text-emerald-300 block text-[11px] font-semibold">Accepted</span>
            <strong className="font-display text-xl text-emerald-900 dark:text-emerald-200 tabular-nums">{kpiStats.accepted}</strong>
          </div>
          <div className="rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50/60 dark:bg-rose-950/30 px-3.5 py-2.5">
            <span className="text-rose-800 dark:text-rose-300 block text-[11px] font-semibold">Rejected</span>
            <strong className="font-display text-xl text-rose-900 dark:text-rose-200 tabular-nums">{kpiStats.rejected}</strong>
          </div>
          <div className="rounded-lg border border-gridline bg-paper px-3.5 py-2.5">
            <span className="text-ink-subtle block text-[11px] font-semibold">Completed</span>
            <strong className="font-display text-xl text-navy tabular-nums">{kpiStats.completed}</strong>
          </div>
        </div>

        {/* Segmented Filter Bar */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1">
          {SEGMENT_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSegmentTab(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap border transition-colors ${
                segmentTab === tab.id
                  ? 'bg-navy text-paper border-navy'
                  : 'bg-paper text-ink-muted border-gridline hover:text-navy'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search, Service, Date & Sort Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
          <div className="relative lg:col-span-2">
            <Search className="w-3.5 h-3.5 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ref, customer, mobile, location..."
              className="w-full rounded-md border border-gridline bg-paper pl-8 pr-3 py-2 text-xs text-navy"
            />
          </div>

          <select
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value)}
            className="rounded-md border border-gridline bg-paper px-2.5 py-2 text-xs text-navy"
          >
            <option value="all">All Services</option>
            {serviceOptions.map((svc) => (
              <option key={svc} value={svc}>
                {svc}
              </option>
            ))}
          </select>

          <input
            type="date"
            aria-label="Filter from date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="rounded-md border border-gridline bg-paper px-2.5 py-2 text-xs text-navy"
          />

          <input
            type="date"
            aria-label="Filter to date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="rounded-md border border-gridline bg-paper px-2.5 py-2 text-xs text-navy"
          />

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'newest' | 'oldest' | 'name' | 'status')}
            className="rounded-md border border-gridline bg-paper px-2.5 py-2 text-xs text-navy"
          >
            <option value="newest">Sort: Newest First</option>
            <option value="oldest">Sort: Oldest First</option>
            <option value="name">Sort: Customer A–Z</option>
            <option value="status">Sort: Status</option>
          </select>
        </div>

        {(dateFrom || dateTo || search || segmentTab !== 'all' || serviceFilter !== 'all') && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSegmentTab('all');
                setServiceFilter('all');
                setDateFrom('');
                setDateTo('');
              }}
              className="text-xs text-peg font-semibold hover:underline"
            >
              Reset All Filters
            </button>
          </div>
        )}
      </div>

      {/* Empty State */}
      {filteredRecords.length === 0 ? (
        <div className="rounded-xl border border-gridline bg-paper-pure p-8 text-center text-xs text-ink-muted">
          No upcoming requests match the active filters.
        </div>
      ) : viewMode === 'cards' ? (
        /* Card View */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredRecords.map((rec) => {
            const waInfo = formatWaLabel(rec.whatsappStatus);
            const decision = rec.decisionStatus || 'pending';
            const isBusy = busyId === rec.referenceId;
            const isWaBusy = waRetryId === rec.referenceId;

            return (
              <article
                key={rec.referenceId}
                className={`rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet flex flex-col justify-between gap-4 ${
                  rec.archived ? 'opacity-70' : ''
                }`}
              >
                <div className="space-y-3">
                  {/* Top metadata row: clean typographic line + decision status */}
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                        <span className="font-mono font-bold text-[#1D4ED8] dark:text-[#38BDF8]">
                          {rec.referenceId}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{formatReceiptDateTime(rec.submittedAtIso)}</span>
                        <span aria-hidden="true">·</span>
                        <span className={`font-semibold ${waInfo.toneClass}`} title={rec.whatsappError || ''}>
                          {waInfo.text}
                        </span>
                      </div>
                      <h3 className="font-display text-base font-bold text-navy mt-1">
                        {rec.fullName} — {rec.surveyService}
                      </h3>
                    </div>

                    <span
                      className={`rounded-md border px-2.5 py-1 text-[11px] font-bold shrink-0 ${getDecisionBadgeClass(
                        decision
                      )}`}
                    >
                      {getDecisionLabel(decision)}
                    </span>
                  </div>

                  {/* Contact & Plot summary */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-ink-muted border-t border-gridline pt-3">
                    <div>
                      <span className="text-ink-subtle">Mobile: </span>
                      <a href={`tel:${rec.mobile.replace(/\s+/g, '')}`} className="font-semibold text-navy tabular-nums hover:text-peg">
                        {rec.mobile}
                      </a>
                    </div>
                    <div>
                      <span className="text-ink-subtle">Location: </span>
                      <span className="font-medium text-navy">
                        {rec.siteLocation}
                        {rec.cityDistrict ? `, ${rec.cityDistrict}` : ''}
                      </span>
                    </div>
                    {rec.landArea && (
                      <div>
                        <span className="text-ink-subtle">Area: </span>
                        <span className="font-medium text-navy tabular-nums">
                          {rec.landArea} {rec.areaUnit || ''}
                        </span>
                      </div>
                    )}
                    {rec.preferredDate && (
                      <div>
                        <span className="text-ink-subtle">Preferred Date: </span>
                        <span className="font-medium text-navy">{rec.preferredDate}</span>
                      </div>
                    )}
                  </div>

                  {rec.decisionReason && (
                    <p className="text-xs text-ink-muted border-t border-gridline pt-2">
                      <strong className="text-navy">Decision Note:</strong> {rec.decisionReason}
                    </p>
                  )}

                  {rec.whatsappStatus === 'failed' && rec.whatsappError && (
                    <p className="text-[11px] text-rose-600 dark:text-rose-400">
                      WhatsApp Error: {rec.whatsappError}
                    </p>
                  )}
                </div>

                {/* Primary Controls: Explicit Accept / Reject Receipt + Workflow + Exports */}
                <div className="space-y-2.5 border-t border-gridline pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isBusy || decision === 'accepted'}
                      onClick={() => void handleDecision(rec, 'accepted')}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                        decision === 'accepted'
                          ? 'bg-emerald-600 text-white opacity-90 cursor-default'
                          : 'bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {decision === 'accepted' ? 'Accepted' : 'Accept Receipt'}
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setRejectModalRecord(rec);
                        setRejectReasonInput(rec.decisionReason || '');
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold border transition-colors ${
                        decision === 'rejected'
                          ? 'border-rose-600 bg-rose-600 text-white'
                          : 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100'
                      }`}
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      {decision === 'rejected' ? 'Rejected' : 'Reject Receipt'}
                    </button>

                    <select
                      aria-label={`Workflow status for ${rec.referenceId}`}
                      disabled={isBusy}
                      value={rec.status}
                      onChange={(e) =>
                        void handleUpdateStatus(rec, e.target.value as QuotationRequestStatus)
                      }
                      className={`ml-auto rounded-md border px-2.5 py-2 text-[11px] font-bold ${getStatusBadgeClass(
                        rec.status
                      )}`}
                    >
                      {QUOTATION_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => openViewer(rec)}
                      className="inline-flex items-center gap-1 rounded border border-gridline bg-paper px-2.5 py-1.5 font-semibold text-navy hover:border-peg"
                    >
                      <Eye className="w-3.5 h-3.5" /> Preview
                    </button>
                    <button
                      type="button"
                      disabled={exportBusyKey === `jpg-${rec.referenceId}`}
                      onClick={() => void handleDownloadJpg(rec)}
                      className="rounded border border-gridline bg-paper px-2.5 py-1.5 font-semibold text-navy hover:border-[#1D4ED8]"
                    >
                      {exportBusyKey === `jpg-${rec.referenceId}` ? '…' : 'JPG'}
                    </button>
                    <button
                      type="button"
                      disabled={exportBusyKey === `pdf-${rec.referenceId}`}
                      onClick={() => void handleDownloadPdf(rec)}
                      className="rounded border border-gridline bg-paper px-2.5 py-1.5 font-semibold text-navy hover:border-[#0F172A]"
                    >
                      {exportBusyKey === `pdf-${rec.referenceId}` ? '…' : 'PDF'}
                    </button>
                    {rec.whatsappStatus !== 'sent' && rec.id !== undefined && (
                      <button
                        type="button"
                        disabled={isWaBusy}
                        onClick={() => void handleRetryWhatsApp(rec)}
                        className="inline-flex items-center gap-1 rounded border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1.5 font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100"
                      >
                        {isWaBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
                        Retry WhatsApp
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openOfficialQuoteBuilder(rec)}
                      className="inline-flex items-center gap-1 rounded bg-[#1D4ED8] px-2.5 py-1.5 font-semibold text-white hover:bg-[#1E40AF]"
                    >
                      <Receipt className="w-3.5 h-3.5" /> Quote
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleToggleArchive(rec)}
                      title={rec.archived ? 'Restore Request' : 'Archive Request'}
                      className="ml-auto rounded border border-gridline bg-paper p-1.5 text-ink-muted hover:text-navy"
                    >
                      {rec.archived ? (
                        <ArchiveRestore className="w-3.5 h-3.5" />
                      ) : (
                        <Archive className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* Table View */
        <div className="rounded-xl border border-gridline bg-paper-pure p-4 sm:p-5 shadow-sheet overflow-x-auto">
          <table className="w-full text-xs text-left min-w-[1040px]">
            <thead>
              <tr className="border-b border-gridline text-ink-subtle uppercase tracking-wider text-[10px]">
                <th className="py-2.5 pr-3">Reference</th>
                <th className="py-2.5 pr-3">Customer</th>
                <th className="py-2.5 pr-3">Mobile</th>
                <th className="py-2.5 pr-3">Service</th>
                <th className="py-2.5 pr-3">Decision</th>
                <th className="py-2.5 pr-3">WhatsApp</th>
                <th className="py-2.5 pr-3">Status</th>
                <th className="py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gridline">
              {filteredRecords.map((rec) => {
                const waInfo = formatWaLabel(rec.whatsappStatus);
                const decision = rec.decisionStatus || 'pending';
                return (
                  <tr key={rec.referenceId} className={rec.archived ? 'opacity-65 bg-paper/50' : ''}>
                    <td className="py-3 pr-3 font-mono font-bold text-navy whitespace-nowrap">
                      {rec.referenceId}
                      <span className="block text-[10px] font-sans font-normal text-ink-subtle">
                        {formatReceiptDateTime(rec.submittedAtIso)}
                      </span>
                    </td>
                    <td className="py-3 pr-3">
                      <p className="font-semibold text-navy">{rec.fullName}</p>
                      <p className="text-[11px] text-ink-subtle truncate max-w-[190px]">
                        {rec.siteLocation}
                        {rec.cityDistrict ? `, ${rec.cityDistrict}` : ''}
                      </p>
                    </td>
                    <td className="py-3 pr-3 tabular-nums whitespace-nowrap">
                      <a href={`tel:${rec.mobile.replace(/\s+/g, '')}`} className="font-semibold text-navy hover:text-peg">
                        {rec.mobile}
                      </a>
                    </td>
                    <td className="py-3 pr-3 max-w-[170px]">
                      <p className="truncate font-medium text-navy">{rec.surveyService}</p>
                    </td>
                    <td className="py-3 pr-3 whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={busyId === rec.referenceId || decision === 'accepted'}
                          onClick={() => void handleDecision(rec, 'accepted')}
                          className={`rounded px-2 py-1 text-[11px] font-bold ${
                            decision === 'accepted'
                              ? 'bg-emerald-600 text-white'
                              : 'border border-emerald-300 text-emerald-700 hover:bg-emerald-50'
                          }`}
                        >
                          {decision === 'accepted' ? 'Accepted' : 'Accept'}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === rec.referenceId}
                          onClick={() => {
                            setRejectModalRecord(rec);
                            setRejectReasonInput(rec.decisionReason || '');
                          }}
                          className={`rounded px-2 py-1 text-[11px] font-bold ${
                            decision === 'rejected'
                              ? 'bg-rose-600 text-white'
                              : 'border border-rose-300 text-rose-700 hover:bg-rose-50'
                          }`}
                        >
                          {decision === 'rejected' ? 'Rejected' : 'Reject'}
                        </button>
                      </div>
                    </td>
                    <td className="py-3 pr-3 whitespace-nowrap">
                      <span className={`font-semibold text-[11px] ${waInfo.toneClass}`}>
                        {waInfo.text}
                      </span>
                      {rec.whatsappStatus !== 'sent' && rec.id !== undefined && (
                        <button
                          type="button"
                          disabled={waRetryId === rec.referenceId}
                          onClick={() => void handleRetryWhatsApp(rec)}
                          className="ml-2 underline text-[10px] font-bold text-[#1D4ED8]"
                        >
                          {waRetryId === rec.referenceId ? 'Sending…' : 'Retry'}
                        </button>
                      )}
                    </td>
                    <td className="py-3 pr-3">
                      <select
                        aria-label={`Status for ${rec.referenceId}`}
                        disabled={busyId === rec.referenceId}
                        value={rec.status}
                        onChange={(e) =>
                          void handleUpdateStatus(rec, e.target.value as QuotationRequestStatus)
                        }
                        className={`rounded-md border px-2 py-1 text-[11px] font-bold ${getStatusBadgeClass(rec.status)}`}
                      >
                        {QUOTATION_STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openViewer(rec)}
                          className="rounded border border-gridline bg-paper px-2 py-1.5 text-[11px] font-semibold text-navy hover:border-peg inline-flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" /> View
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDownloadJpg(rec)}
                          className="rounded border border-gridline bg-paper px-2 py-1.5 text-[11px] font-semibold text-navy"
                        >
                          JPG
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDownloadPdf(rec)}
                          className="rounded border border-gridline bg-paper px-2 py-1.5 text-[11px] font-semibold text-navy"
                        >
                          PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => openOfficialQuoteBuilder(rec)}
                          className="rounded bg-[#1D4ED8] px-2 py-1.5 text-[11px] font-semibold text-white"
                        >
                          Quote
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleArchive(rec)}
                          className="rounded border border-gridline bg-paper p-1.5 text-ink-muted hover:text-navy"
                        >
                          {rec.archived ? <ArchiveRestore className="w-3.5 h-3.5" /> : <Archive className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Reject Receipt Modal (with optional customer-visible reason) */}
      {rejectModalRecord && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-gridline bg-paper-pure p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-xs font-bold text-rose-600">
                  {rejectModalRecord.referenceId}
                </p>
                <h3 className="font-display text-lg font-bold text-navy">
                  Reject Quotation Receipt
                </h3>
                <p className="text-xs text-ink-muted mt-0.5">
                  The customer&apos;s live receipt and portal screen will update immediately.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRejectModalRecord(null)}
                aria-label="Close reject dialog"
                className="rounded-lg border border-gridline p-1.5 text-navy hover:border-peg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                Reason / Note for Customer (Optional)
              </label>
              <textarea
                rows={3}
                value={rejectReasonInput}
                onChange={(e) => setRejectReasonInput(e.target.value)}
                placeholder="e.g. Outside current service district, or missing Gat/Survey number — please re-submit."
                className="w-full rounded-md border border-gridline bg-paper px-3 py-2 text-xs text-navy"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectModalRecord(null)}
                className="rounded-lg border border-gridline px-4 py-2 text-xs font-semibold text-navy"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === rejectModalRecord.referenceId}
                onClick={() => void handleDecision(rejectModalRecord, 'rejected', rejectReasonInput)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-60"
              >
                {busyId === rejectModalRecord.referenceId ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <XCircle className="w-3.5 h-3.5" />
                )}
                Confirm Reject Receipt
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 1: Full Request Details + Branded Receipt Preview + Admin-Only Internal Notes */}
      {viewingRecord && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
        >
          <div className="w-full max-w-5xl max-h-[92vh] overflow-y-auto rounded-2xl border border-gridline bg-paper shadow-2xl">
            <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-gridline bg-paper-pure px-5 py-3.5">
              <div>
                <p className="font-mono text-xs font-bold text-[#1D4ED8]">
                  {viewingRecord.referenceId}
                </p>
                <h3 className="font-display text-lg font-bold text-navy">
                  {viewingRecord.fullName} — Receipt Preview &amp; Management
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleDownloadJpg(viewingRecord)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 py-2 text-xs font-bold text-white"
                >
                  <Download className="w-3.5 h-3.5" /> JPG
                </button>
                <button
                  type="button"
                  onClick={() => void handleDownloadPdf(viewingRecord)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3 py-2 text-xs font-bold text-white"
                >
                  <FileDown className="w-3.5 h-3.5" /> PDF
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-gridline bg-paper px-3 py-2 text-xs font-semibold text-navy"
                >
                  <Printer className="w-3.5 h-3.5" /> Print
                </button>
                <button
                  type="button"
                  onClick={() => setViewingRecord(null)}
                  aria-label="Close modal"
                  className="rounded-lg border border-gridline p-2 text-navy hover:border-peg"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 p-5">
              {/* Left: Admin Controls & Strictly Admin-Only Internal Notes */}
              <div className="lg:col-span-4 space-y-4">
                <div className="rounded-xl border border-gridline bg-paper-pure p-4 space-y-3 text-xs">
                  <h4 className="font-display text-sm font-bold text-navy">Receipt Decision &amp; Dispatch</h4>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busyId === viewingRecord.referenceId || viewingRecord.decisionStatus === 'accepted'}
                      onClick={() => void handleDecision(viewingRecord, 'accepted')}
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-md bg-emerald-600 hover:bg-emerald-700 px-3 py-2 font-bold text-white disabled:opacity-55"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Accept Receipt
                    </button>
                    <button
                      type="button"
                      disabled={busyId === viewingRecord.referenceId}
                      onClick={() => {
                        setRejectModalRecord(viewingRecord);
                        setRejectReasonInput(viewingRecord.decisionReason || '');
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-md border border-rose-300 bg-rose-50 hover:bg-rose-100 px-3 py-2 font-bold text-rose-700"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </button>
                  </div>

                  <div className="rounded-lg border border-gridline bg-paper p-2.5 space-y-1">
                    <p className="text-[11px] font-semibold text-navy">
                      WhatsApp Auto-Dispatch:{' '}
                      <span className={formatWaLabel(viewingRecord.whatsappStatus).toneClass}>
                        {formatWaLabel(viewingRecord.whatsappStatus).text}
                      </span>
                    </p>
                    {viewingRecord.whatsappSentAtIso && (
                      <p className="text-[10px] text-ink-subtle">
                        Sent: {formatReceiptDateTime(viewingRecord.whatsappSentAtIso)}
                      </p>
                    )}
                    {viewingRecord.whatsappError && (
                      <p className="text-[10px] text-rose-600">{viewingRecord.whatsappError}</p>
                    )}
                    {viewingRecord.id !== undefined && (
                      <button
                        type="button"
                        disabled={waRetryId === viewingRecord.referenceId}
                        onClick={() => void handleRetryWhatsApp(viewingRecord)}
                        className="mt-1 inline-flex items-center gap-1 rounded bg-emerald-600 hover:bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white"
                      >
                        {waRetryId === viewingRecord.referenceId ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Send className="w-3 h-3" />
                        )}
                        {viewingRecord.whatsappStatus === 'sent' ? 'Resend to Admin WhatsApp' : 'Send / Retry WhatsApp'}
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <a
                      href={`tel:${viewingRecord.mobile.replace(/\s+/g, '')}`}
                      className="inline-flex items-center gap-1 rounded-md bg-peg px-3 py-1.5 font-semibold text-white"
                    >
                      <Phone className="w-3.5 h-3.5" /> Call
                    </a>
                    {viewingRecord.email && (
                      <a
                        href={`mailto:${viewingRecord.email}`}
                        className="inline-flex items-center gap-1 rounded-md border border-gridline bg-paper px-3 py-1.5 font-semibold text-navy"
                      >
                        <Mail className="w-3.5 h-3.5" /> Email
                      </a>
                    )}
                    <a
                      href={buildWhatsAppLink(
                        viewingRecord.mobile.replace(/\D/g, ''),
                        `Hello ${viewingRecord.fullName}, regarding your S.R. Associates quotation request ${viewingRecord.referenceId}: `
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-contour px-3 py-1.5 font-semibold text-contour"
                    >
                      <MessageCircle className="w-3.5 h-3.5" /> Client WhatsApp
                    </a>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase text-ink-subtle mb-1">
                      Update Workflow Status
                    </label>
                    <select
                      value={viewingRecord.status}
                      onChange={(e) =>
                        void handleUpdateStatus(
                          viewingRecord,
                          e.target.value as QuotationRequestStatus
                        )
                      }
                      className="w-full rounded-md border border-gridline bg-paper px-3 py-2 text-xs font-semibold text-navy"
                    >
                      {QUOTATION_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setViewingRecord(null);
                        openOfficialQuoteBuilder(viewingRecord);
                      }}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-md bg-[#1D4ED8] px-3 py-2 font-semibold text-white hover:bg-[#1E40AF]"
                    >
                      <Receipt className="w-3.5 h-3.5" /> Prepare Official Quotation
                    </button>
                    {findRawSqlRequest(viewingRecord) && (
                      <button
                        type="button"
                        onClick={async () => {
                          const raw = findRawSqlRequest(viewingRecord);
                          if (!raw) return;
                          setViewingRecord(null);
                          await onConvertRequest(raw);
                        }}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-md bg-contour px-3 py-2 font-semibold text-white"
                      >
                        <Briefcase className="w-3.5 h-3.5" /> Convert to 9-Step Project
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleToggleArchive(viewingRecord)}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-md border border-gridline bg-paper px-3 py-2 font-semibold text-navy"
                    >
                      {viewingRecord.archived ? (
                        <>
                          <ArchiveRestore className="w-3.5 h-3.5" /> Restore From Archive
                        </>
                      ) : (
                        <>
                          <Archive className="w-3.5 h-3.5" /> Archive Request
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Admin-Only Internal Notes (never printed on customer receipt!) */}
                <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-4 space-y-2.5 text-xs">
                  <div>
                    <h4 className="font-display text-sm font-bold text-amber-950">
                      Internal Admin Notes
                    </h4>
                    <p className="text-[11px] text-amber-900/80">
                      Private to administrators only. Never shown on customer receipts or downloads.
                    </p>
                  </div>
                  <textarea
                    rows={4}
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    placeholder="Site verification remarks, follow-up call summary, assigned surveyor notes..."
                    className="w-full rounded-md border border-amber-300 bg-white px-3 py-2 text-xs text-slate-900"
                  />
                  <button
                    type="button"
                    disabled={savingNote}
                    onClick={() => void handleSaveInternalNotes()}
                    className="inline-flex items-center gap-1.5 rounded-md bg-amber-700 hover:bg-amber-800 px-3 py-2 font-semibold text-white disabled:opacity-60"
                  >
                    {savingNote ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Save className="w-3.5 h-3.5" />
                    )}
                    Save Internal Note
                  </button>
                </div>
              </div>

              {/* Right: Customer Receipt Preview */}
              <div className="lg:col-span-8">
                <QuotationReceiptCard record={viewingRecord} businessOverride={businessOverride} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Optional Admin-Prepared Official Final Quotation Builder */}
      {quoteModalRecord && currentOfficialQuote && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
        >
          <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl border border-gridline bg-paper-pure shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-gridline bg-paper-pure px-5 py-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">
                  Admin Only · Final Pricing Document
                </p>
                <h3 className="font-display text-lg font-bold text-navy">
                  Prepare Official Quotation for {quoteModalRecord.fullName} ({quoteModalRecord.referenceId})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setQuoteModalRecord(null)}
                aria-label="Close quotation builder"
                className="rounded-lg border border-gridline p-2 text-navy hover:border-peg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-ink-subtle mb-1">
                    Quotation Number
                  </label>
                  <input
                    value={quoteNumber}
                    onChange={(e) => setQuoteNumber(e.target.value)}
                    className="w-full rounded border border-gridline bg-paper px-3 py-2 font-mono font-semibold text-navy"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-ink-subtle mb-1">
                    Validity (Days)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={validityDays}
                    onChange={(e) => setValidityDays(Number(e.target.value) || 15)}
                    className="w-full rounded border border-gridline bg-paper px-3 py-2 text-navy tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-ink-subtle mb-1">
                    Currency
                  </label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full rounded border border-gridline bg-paper px-3 py-2 text-navy"
                  >
                    <option value="INR">INR</option>
                    <option value="USD">USD</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-ink-subtle mb-1">
                    Authorized Signatory
                  </label>
                  <input
                    value={authorizedBy}
                    onChange={(e) => setAuthorizedBy(e.target.value)}
                    className="w-full rounded border border-gridline bg-paper px-3 py-2 text-navy"
                  />
                </div>
              </div>

              {/* Itemized Charges */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="font-display text-sm font-bold text-navy">
                    Itemized Charges (enter verified rates)
                  </h4>
                  <button
                    type="button"
                    onClick={() =>
                      setLineItems((prev) => [
                        ...prev,
                        { description: '', quantity: 1, unit: 'job', unitPrice: 0 },
                      ])
                    }
                    className="inline-flex items-center gap-1 rounded border border-[#1D4ED8] px-2.5 py-1 font-semibold text-[#1D4ED8] hover:bg-blue-50"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Item
                  </button>
                </div>

                <div className="space-y-2">
                  {lineItems.map((it, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-12 gap-2 items-center rounded-lg border border-gridline bg-paper p-2"
                    >
                      <input
                        value={it.description}
                        onChange={(e) =>
                          setLineItems((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, description: e.target.value } : row
                            )
                          )
                        }
                        placeholder="Service or deliverable description"
                        className="col-span-12 sm:col-span-5 rounded border border-gridline bg-paper-pure px-2.5 py-1.5 text-navy"
                      />
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={it.quantity}
                        onChange={(e) =>
                          setLineItems((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, quantity: Number(e.target.value) || 0 } : row
                            )
                          )
                        }
                        placeholder="Qty"
                        className="col-span-4 sm:col-span-2 rounded border border-gridline bg-paper-pure px-2 py-1.5 text-navy tabular-nums"
                      />
                      <input
                        value={it.unit}
                        onChange={(e) =>
                          setLineItems((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, unit: e.target.value } : row))
                          )
                        }
                        placeholder="Unit"
                        className="col-span-4 sm:col-span-2 rounded border border-gridline bg-paper-pure px-2 py-1.5 text-navy"
                      />
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={it.unitPrice}
                        onChange={(e) =>
                          setLineItems((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, unitPrice: Number(e.target.value) || 0 } : row
                            )
                          )
                        }
                        placeholder="Unit Price"
                        className="col-span-3 sm:col-span-2 rounded border border-gridline bg-paper-pure px-2 py-1.5 text-navy tabular-nums"
                      />
                      <button
                        type="button"
                        disabled={lineItems.length === 1}
                        onClick={() =>
                          setLineItems((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label="Remove item"
                        className="col-span-1 flex items-center justify-center text-ink-subtle hover:text-rose-600 disabled:opacity-30"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Tax, Discount & Live Totals */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start rounded-xl border border-gridline bg-paper p-4">
                <div className="sm:col-span-7 space-y-3">
                  <div className="flex flex-wrap items-center gap-4">
                    <label className="inline-flex items-center gap-2 font-semibold text-navy cursor-pointer">
                      <input
                        type="checkbox"
                        checked={taxEnabled}
                        onChange={(e) => setTaxEnabled(e.target.checked)}
                        className="h-4 w-4 accent-[#1D4ED8]"
                      />
                      <span>Include Tax (%)</span>
                    </label>
                    {taxEnabled && (
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="any"
                        value={taxPercent}
                        onChange={(e) => setTaxPercent(Number(e.target.value) || 0)}
                        className="w-24 rounded border border-gridline bg-paper-pure px-2.5 py-1.5 text-navy tabular-nums"
                      />
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="font-semibold text-navy w-32">Discount ({currency})</label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={discountAmount}
                      onChange={(e) => setDiscountAmount(Number(e.target.value) || 0)}
                      className="w-36 rounded border border-gridline bg-paper-pure px-2.5 py-1.5 text-navy tabular-nums"
                    />
                  </div>
                  <label className="inline-flex items-center gap-2 text-ink-muted cursor-pointer">
                    <input
                      type="checkbox"
                      checked={markPreparedOnExport}
                      onChange={(e) => setMarkPreparedOnExport(e.target.checked)}
                      className="h-4 w-4 accent-[#1D4ED8]"
                    />
                    <span>Automatically mark request status as &ldquo;Quotation Prepared&rdquo;</span>
                  </label>
                </div>

                <dl className="sm:col-span-5 space-y-1.5 text-right tabular-nums">
                  <div className="flex justify-between text-ink-muted">
                    <dt>Subtotal</dt>
                    <dd>{currency} {officialTotals.subtotal.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</dd>
                  </div>
                  {officialTotals.discount > 0 && (
                    <div className="flex justify-between text-ink-muted">
                      <dt>Discount</dt>
                      <dd>- {currency} {officialTotals.discount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</dd>
                    </div>
                  )}
                  {taxEnabled && (
                    <div className="flex justify-between text-ink-muted">
                      <dt>Tax ({taxPercent}%)</dt>
                      <dd>{currency} {officialTotals.tax.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</dd>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-gridline pt-2 text-sm font-extrabold text-[#1D4ED8]">
                    <dt>Final Payable</dt>
                    <dd>{currency} {officialTotals.total.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</dd>
                  </div>
                </dl>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-ink-subtle mb-1">
                    Payment Terms
                  </label>
                  <textarea
                    rows={2}
                    value={paymentTerms}
                    onChange={(e) => setPaymentTerms(e.target.value)}
                    className="w-full rounded border border-gridline bg-paper px-3 py-2 text-navy"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-ink-subtle mb-1">
                    Additional Conditions
                  </label>
                  <textarea
                    rows={2}
                    value={additionalConditions}
                    onChange={(e) => setAdditionalConditions(e.target.value)}
                    className="w-full rounded border border-gridline bg-paper px-3 py-2 text-navy"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-gridline pt-4">
                <button
                  type="button"
                  onClick={() => setQuoteModalRecord(null)}
                  className="rounded-lg border border-gridline px-4 py-2.5 font-semibold text-navy"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={quoteBusy !== null}
                  onClick={() => void handleExportOfficialQuote('jpg')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] px-4 py-2.5 font-bold text-white disabled:opacity-60"
                >
                  {quoteBusy === 'jpg' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  Download Official JPG
                </button>
                <button
                  type="button"
                  disabled={quoteBusy !== null}
                  onClick={() => void handleExportOfficialQuote('pdf')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] hover:bg-[#1E293B] px-4 py-2.5 font-bold text-white disabled:opacity-60"
                >
                  {quoteBusy === 'pdf' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <FileDown className="w-4 h-4" />
                  )}
                  Download Official PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
