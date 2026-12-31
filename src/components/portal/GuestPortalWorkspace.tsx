import React, { useCallback, useEffect, useState } from 'react';
import {
  Search,
  ClipboardList,
  MapPin,
  Settings,
  Sparkles,
  LogIn,
  CheckCircle2,
  Loader2,
  Upload,
  Download,
  Image as ImageIcon,
  Receipt,
  Calendar,
  FileText,
  MessageSquarePlus,
  XCircle,
  Save,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useApp } from '../../contexts/AppContext';
import { GisMapExplorer } from '../gis/GisMapExplorer';
import { AREA_UNITS, type AreaUnit } from '../../lib/units';
import {
  exportProjectReportJpg,
  exportProjectReportPdf,
  exportQuotationJpg,
  exportQuotationPdf,
} from '../../lib/pdfReport';
import {
  deliverReceiptToBackend,
  downloadReceiptJpg,
  downloadReceiptPdf,
  formatReceiptDateTime,
  getDecisionBadgeClass,
  getDecisionLabel,
  getStatusLabel,
  loadLastReceiptFromStorage,
  normalizeQuotationStatus,
  renderReceiptToJpgPages,
  saveLastReceiptToStorage,
  type QuotationDecisionStatus,
  type QuotationRequestRecord,
  type WhatsAppReceiptStatus,
} from '../../lib/quotationReceipt';
import { GUEST_VERIFIED_CTX_KEY } from '../../pages/SurveyGptPage';
import type {
  DocFolder,
  GisLayer,
  MapStylePreference,
  Project,
  ProjectUpdate,
  Quotation,
  ThemePreference,
} from '../../types/platform';
import type { LocaleCode } from '../../content';

type GuestTab = 'track' | 'request' | 'maps' | 'settings';

const ACCENT_PRESETS = [
  { name: 'Survey Peg Orange', hex: '#E85D04' },
  { name: 'Contour Green', hex: '#2E6F4E' },
  { name: 'Blueprint Blue', hex: '#2563EB' },
  { name: 'Survey Teal', hex: '#0F766E' },
  { name: 'Cadet Indigo', hex: '#6D28D9' },
];

interface LookupBundle {
  request: {
    id: number;
    referenceId: string;
    clientName: string;
    surveyType: string;
    location: string;
    lat?: number | null;
    lng?: number | null;
    areaValue?: string | null;
    areaUnit?: string | null;
    preferredDate?: string | null;
    urgency: string;
    status: string;
    decisionStatus?: QuotationDecisionStatus | null;
    decisionReason?: string | null;
    decisionAt?: string | null;
    decisionByName?: string | null;
    whatsappStatus?: WhatsAppReceiptStatus | null;
    whatsappSentAt?: string | null;
    convertedProjectCode?: string | null;
    createdAt?: string | null;
  } | null;
  project: {
    id: number;
    code: string;
    title: string;
    surveyType: string;
    location: string;
    lat?: number | null;
    lng?: number | null;
    areaText?: string | null;
    status: string;
    progressPct: number;
    assignedSurveyorName?: string | null;
    assignedEquipment?: string | null;
    scheduledDate?: string | null;
    summary?: string | null;
  } | null;
  milestones: Array<{ id: number; stepOrder: number; slug: string; title: string; status: string }>;
  updates: Array<{ id: number; authorName: string; stage: string; note: string; coordinatesNote?: string | null }>;
  gisLayers: Array<Record<string, unknown>>;
  documents: Array<{
    id: number;
    fileName: string;
    folder: string;
    mimeType: string;
    sizeBytes: number;
    version: number;
    verified: boolean;
  }>;
  schedules: Array<{
    id: number;
    title: string;
    visitDate: string;
    timeSlot: string;
    location: string;
    surveyorName?: string | null;
    equipmentName?: string | null;
    status: string;
  }>;
  quotations: Array<Record<string, unknown>>;
}

interface LocalStoredRequest {
  id: string;
  timestamp: string;
  name: string;
  mobile: string;
  surveyType: string;
  location: string;
}

const LAST_LOOKUP_KEY = 'sr_guest_last_lookup';

export const GuestPortalWorkspace: React.FC = () => {
  const { userSettings, settingsSaving, openAuthModal, saveUserSettings, pushToast } = useApp();
  const [searchParams] = useSearchParams();
  const urlRef = searchParams.get('ref') || '';
  const urlToken = searchParams.get('token') || '';

  const [tab, setTab] = useState<GuestTab>(urlRef ? 'track' : 'track');

  // Lookup state
  const [refInput, setRefInput] = useState(() => {
    if (urlRef) return urlRef.toUpperCase();
    try {
      const saved = JSON.parse(localStorage.getItem(LAST_LOOKUP_KEY) || '{}') as { ref?: string };
      return saved.ref || '';
    } catch {
      return '';
    }
  });
  const [contactInput, setContactInput] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(LAST_LOOKUP_KEY) || '{}') as { contact?: string };
      return saved.contact || '';
    } catch {
      return '';
    }
  });
  const [statusToken, setStatusToken] = useState(() => {
    if (urlToken) return urlToken;
    try {
      const saved = JSON.parse(localStorage.getItem(LAST_LOOKUP_KEY) || '{}') as {
        ref?: string;
        token?: string;
      };
      if (saved.token && (!urlRef || saved.ref === urlRef.toUpperCase())) return saved.token;
    } catch {
      // ignore
    }
    const lastReceipt = loadLastReceiptFromStorage();
    if (lastReceipt && (!urlRef || lastReceipt.referenceId === urlRef.toUpperCase())) {
      return lastReceipt.statusToken || '';
    }
    return '';
  });
  const [liveStatus, setLiveStatus] = useState<{
    referenceId: string;
    status: string;
    decisionStatus: QuotationDecisionStatus;
    decisionReason?: string | null;
    decisionAt?: string | null;
    decisionByName?: string | null;
    whatsappStatus?: WhatsAppReceiptStatus | null;
    whatsappSentAt?: string | null;
  } | null>(null);
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [bundle, setBundle] = useState<LookupBundle | null>(null);
  const [revisionQuoteNumber, setRevisionQuoteNumber] = useState<string | null>(null);
  const [revisionComment, setRevisionComment] = useState('');
  const [uploadFolder, setUploadFolder] = useState<DocFolder>('land_records');

  const [localRequests, setLocalRequests] = useState<LocalStoredRequest[]>(() => {
    try {
      const raw = localStorage.getItem('sr_associates_enquiries');
      return raw ? (JSON.parse(raw) as LocalStoredRequest[]) : [];
    } catch {
      return [];
    }
  });

  // Guest Request Form
  const [reqName, setReqName] = useState('');
  const [reqPhone, setReqPhone] = useState('');
  const [reqEmail, setReqEmail] = useState('');
  const [reqType, setReqType] = useState('Boundary & Land Measurement');
  const [reqUrgency, setReqUrgency] = useState<'normal' | 'priority' | 'urgent'>('normal');
  const [reqDate, setReqDate] = useState('');
  const [reqLocation, setReqLocation] = useState('');
  const [reqArea, setReqArea] = useState('');
  const [reqUnit, setReqUnit] = useState<AreaUnit>(userSettings?.defaultAreaUnit || 'guntha');
  const [reqPropertyDesc, setReqPropertyDesc] = useState('');
  const [reqRequiredWork, setReqRequiredWork] = useState('');
  const [reqNotes, setReqNotes] = useState('');
  const [reqLat, setReqLat] = useState<number | undefined>();
  const [reqLng, setReqLng] = useState<number | undefined>();
  const [submittingReq, setSubmittingReq] = useState(false);
  const [createdRef, setCreatedRef] = useState('');

  // Guest Preferences State
  const [prefLang, setPrefLang] = useState<LocaleCode>(userSettings?.language || 'en');
  const [prefTheme, setPrefTheme] = useState<ThemePreference>(userSettings?.theme || 'light');
  const [prefAccent, setPrefAccent] = useState(userSettings?.accentColor || '#E85D04');
  const [prefUnit, setPrefUnit] = useState<AreaUnit>(userSettings?.defaultAreaUnit || 'guntha');
  const [prefMapStyle, setPrefMapStyle] = useState<MapStylePreference>(userSettings?.mapStyle || 'street');
  const [prefSwipe, setPrefSwipe] = useState(userSettings?.swipeEnabled !== false);

  useEffect(() => {
    if (urlRef) setRefInput(urlRef.toUpperCase());
    if (urlToken) setStatusToken(urlToken);
  }, [urlRef, urlToken]);

  const performLookup = useCallback(
    async (refVal: string, contactVal: string, silent = false) => {
      const ref = refVal.trim().toUpperCase();
      const contact = contactVal.trim();
      if (!ref || !contact) {
        if (!silent) setLookupError('Enter both Request Reference ID and registered mobile number or email.');
        return;
      }
      setLookupBusy(true);
      setLookupError('');
      try {
        const res = await fetch('/api/public/lookup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ referenceId: ref, contact }),
        });
        const data = (await res.json()) as LookupBundle & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || 'Could not locate matching record.');
        }
        setBundle(data);
        if (data.request) {
          setLiveStatus((prev) => ({
            referenceId: data.request!.referenceId,
            status: data.request!.status,
            decisionStatus: (data.request!.decisionStatus ||
              prev?.decisionStatus ||
              'pending') as QuotationDecisionStatus,
            decisionReason: data.request!.decisionReason ?? prev?.decisionReason,
            decisionAt: data.request!.decisionAt ?? prev?.decisionAt,
            decisionByName: data.request!.decisionByName ?? prev?.decisionByName,
            whatsappStatus: data.request!.whatsappStatus ?? prev?.whatsappStatus,
            whatsappSentAt: data.request!.whatsappSentAt ?? prev?.whatsappSentAt,
          }));
        }
        try {
          const prevSaved = JSON.parse(localStorage.getItem(LAST_LOOKUP_KEY) || '{}') as {
            token?: string;
          };
          localStorage.setItem(
            LAST_LOOKUP_KEY,
            JSON.stringify({ ref, contact, token: statusToken || prevSaved.token || '' })
          );
          const ctxParts: string[] = [];
          if (data.request) {
            ctxParts.push(
              `Request ${data.request.referenceId}: ${data.request.surveyType} at ${data.request.location} (Status: ${data.request.status})`
            );
          }
          if (data.project) {
            ctxParts.push(
              `Project ${data.project.code}: ${data.project.title} | Status: ${data.project.status} (${data.project.progressPct}%) | Surveyor: ${data.project.assignedSurveyorName || 'TBD'} | Equipment: ${data.project.assignedEquipment || 'TBD'}`
            );
          }
          sessionStorage.setItem(GUEST_VERIFIED_CTX_KEY, ctxParts.join('\n'));
        } catch {
          // ignore storage errors
        }
      } catch (err) {
        setBundle(null);
        const msg = err instanceof Error ? err.message : 'Lookup failed.';
        if (!silent) setLookupError(msg);
      } finally {
        setLookupBusy(false);
      }
    },
    [statusToken]
  );

  // Auto-load previous verified lookup or token-authenticated live stream
  useEffect(() => {
    if (refInput && contactInput && !bundle) {
      void performLookup(refInput, contactInput, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const activeRef = (bundle?.request?.referenceId || refInput || '').trim().toUpperCase();
    const activeToken = statusToken.trim();
    if (!activeRef || activeToken.length < 16) return;

    let cancelled = false;
    void fetch(
      `/api/public/quotation-status/${encodeURIComponent(activeRef)}?token=${encodeURIComponent(activeToken)}`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data && data.referenceId) {
          setLiveStatus({
            referenceId: String(data.referenceId),
            status: String(data.status || 'new_request'),
            decisionStatus: (data.decisionStatus || 'pending') as QuotationDecisionStatus,
            decisionReason: data.decisionReason || null,
            decisionAt: data.decisionAt || null,
            decisionByName: data.decisionByName || null,
            whatsappStatus: data.whatsappStatus || null,
            whatsappSentAt: data.whatsappSentAt || null,
          });
        }
      })
      .catch(() => undefined);

    let es: EventSource | null = null;
    try {
      es = new EventSource(
        `/api/public/quotation-stream/${encodeURIComponent(activeRef)}?token=${encodeURIComponent(activeToken)}`
      );
      const onEvent = (ev: MessageEvent) => {
        try {
          const d = JSON.parse(String(ev.data || '{}')) as {
            referenceId?: string;
            status?: string;
            decisionStatus?: QuotationDecisionStatus;
            decisionReason?: string | null;
            decisionAt?: string | null;
            decisionByName?: string | null;
            whatsappStatus?: WhatsAppReceiptStatus | null;
            whatsappSentAt?: string | null;
          };
          if (!d || (d.referenceId && d.referenceId !== activeRef)) return;
          setLiveStatus((prev) => ({
            referenceId: activeRef,
            status: d.status || prev?.status || 'new_request',
            decisionStatus: d.decisionStatus || prev?.decisionStatus || 'pending',
            decisionReason: d.decisionReason !== undefined ? d.decisionReason : prev?.decisionReason,
            decisionAt: d.decisionAt !== undefined ? d.decisionAt : prev?.decisionAt,
            decisionByName: d.decisionByName !== undefined ? d.decisionByName : prev?.decisionByName,
            whatsappStatus: d.whatsappStatus !== undefined ? d.whatsappStatus : prev?.whatsappStatus,
            whatsappSentAt: d.whatsappSentAt !== undefined ? d.whatsappSentAt : prev?.whatsappSentAt,
          }));
        } catch {
          // ignore malformed event
        }
      };
      es.addEventListener('snapshot', onEvent as EventListener);
      es.addEventListener('request:decision', onEvent as EventListener);
      es.addEventListener('request:whatsapp', onEvent as EventListener);
      es.addEventListener('request:updated', onEvent as EventListener);
    } catch {
      // EventSource not supported or failed
    }

    return () => {
      cancelled = true;
      if (es) es.close();
    };
  }, [bundle?.request?.referenceId, refInput, statusToken]);

  const handleGuestSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqName.trim() || !reqPhone.trim() || !reqLocation.trim()) {
      pushToast('Please enter your name, mobile number, and site location.', 'error');
      return;
    }
    setSubmittingReq(true);
    try {
      const res = await fetch('/api/public/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: reqName.trim(),
          phone: reqPhone.trim(),
          email: reqEmail.trim(),
          surveyType: reqType,
          location: reqLocation.trim(),
          lat: reqLat,
          lng: reqLng,
          areaValue: reqArea.trim(),
          areaUnit: reqUnit,
          preferredDate: reqDate.trim(),
          urgency: reqUrgency,
          propertyDesc: reqPropertyDesc.trim(),
          requiredWork: reqRequiredWork.trim(),
          notes: reqNotes.trim(),
          sourcePage: '/portal',
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        id?: number;
        referenceId?: string;
        statusToken?: string;
        submittedAt?: string;
        decisionStatus?: QuotationDecisionStatus;
        whatsappStatus?: WhatsAppReceiptStatus;
        whatsappConfigured?: boolean;
        error?: string;
      };
      if (!res.ok || !data.referenceId) {
        throw new Error(data.error || 'Could not submit survey request.');
      }
      const refId = data.referenceId;
      const newToken = data.statusToken || '';
      setCreatedRef(refId);
      setRefInput(refId);
      setContactInput(reqPhone.trim());
      if (newToken) setStatusToken(newToken);

      const receiptRecord: QuotationRequestRecord = {
        id: data.id,
        referenceId: refId,
        statusToken: newToken || undefined,
        source: 'sql',
        submittedAtIso: data.submittedAt || new Date().toISOString(),
        status: 'new_request',
        decisionStatus: data.decisionStatus || 'pending',
        whatsappStatus:
          data.whatsappStatus || (data.whatsappConfigured ? 'pending' : 'not_configured'),
        fullName: reqName.trim(),
        mobile: reqPhone.trim(),
        email: reqEmail.trim() || undefined,
        siteLocation: reqLocation.trim(),
        surveyService: reqType,
        landArea: reqArea.trim() || undefined,
        areaUnit: reqArea.trim() ? reqUnit : undefined,
        preferredDate: reqDate.trim() || undefined,
        projectDescription: [reqPropertyDesc.trim(), reqRequiredWork.trim(), reqNotes.trim()]
          .filter(Boolean)
          .join(' | ') || undefined,
      };

      try {
        const jpgPages = await renderReceiptToJpgPages(receiptRecord);
        if (jpgPages.length > 0 && newToken) {
          const waRes = await deliverReceiptToBackend({
            referenceId: refId,
            statusToken: newToken,
            receiptJpgBase64: jpgPages[0],
          });
          receiptRecord.whatsappStatus = waRes.status;
          receiptRecord.whatsappError = waRes.error || undefined;
          receiptRecord.whatsappSentAtIso = waRes.sentAt || undefined;
        }
      } catch {
        // non-fatal
      }

      saveLastReceiptToStorage(receiptRecord);
      setLiveStatus({
        referenceId: refId,
        status: 'new_request',
        decisionStatus: receiptRecord.decisionStatus || 'pending',
        whatsappStatus: receiptRecord.whatsappStatus || null,
        whatsappSentAt: receiptRecord.whatsappSentAtIso || null,
      });

      const entry: LocalStoredRequest = {
        id: refId,
        timestamp: new Date().toLocaleString('en-IN'),
        name: reqName.trim(),
        mobile: reqPhone.trim(),
        surveyType: reqType,
        location: reqLocation.trim(),
      };
      const updatedLocal = [entry, ...localRequests.filter((r) => r.id !== refId)].slice(0, 15);
      setLocalRequests(updatedLocal);
      try {
        localStorage.setItem('sr_associates_enquiries', JSON.stringify(updatedLocal));
        localStorage.setItem(
          LAST_LOOKUP_KEY,
          JSON.stringify({ ref: refId, contact: reqPhone.trim(), token: newToken })
        );
      } catch {
        // ignore
      }

      pushToast(`Survey request ${refId} submitted! Live receipt & tracker updated.`, 'success');
      await performLookup(refId, reqPhone.trim(), true);
      setReqLocation('');
      setReqArea('');
      setReqPropertyDesc('');
      setReqRequiredWork('');
      setReqNotes('');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to submit request.', 'error');
    } finally {
      setSubmittingReq(false);
    }
  };

  const handleGuestQuoteAction = async (
    quoteNumber: string,
    action: 'approved' | 'rejected' | 'revision_requested',
    comment?: string
  ) => {
    try {
      const res = await fetch(`/api/public/quotations/${encodeURIComponent(quoteNumber)}/respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contact: contactInput.trim(),
          action,
          comment: comment || '',
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) throw new Error(data.error || 'Could not update quotation.');
      pushToast(
        action === 'approved'
          ? 'Quotation approved! S.R. Associates has been notified.'
          : action === 'rejected'
          ? 'Quotation declined.'
          : 'Revision request sent to S.R. Associates.',
        'success'
      );
      setRevisionQuoteNumber(null);
      setRevisionComment('');
      await performLookup(refInput, contactInput, true);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Action failed.', 'error');
    }
  };

  const handleGuestDocUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !bundle?.request) return;
    if (file.size > 1_200_000) {
      pushToast('Please upload files under 1.2 MB.', 'error');
      e.target.value = '';
      return;
    }
    try {
      const contentData = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('File read error'));
        if (file.type.startsWith('text/') || /\.(csv|geojson|kml)$/i.test(file.name)) {
          reader.readAsText(file);
        } else {
          reader.readAsDataURL(file);
        }
      });

      const res = await fetch('/api/public/documents/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          referenceId: bundle.request.referenceId,
          contact: contactInput.trim(),
          fileName: file.name,
          folder: uploadFolder,
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
          contentData,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Upload failed.');
      pushToast(`Attached "${file.name}" to request ${bundle.request.referenceId}.`, 'success');
      await performLookup(refInput, contactInput, true);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Document upload failed.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const mappedQuotations: Quotation[] = (bundle?.quotations || []).map((q) => ({
    id: String(q.id),
    quoteNumber: String(q.quoteNumber || ''),
    clientUid: String(q.clientUserId || 'guest'),
    clientName: String(q.clientName || ''),
    surveyType: String(q.surveyType || ''),
    location: String(q.location || ''),
    areaText: q.areaText ? String(q.areaText) : undefined,
    subtotal: Number(q.subtotal) || 0,
    taxAmount: Number(q.taxAmount) || 0,
    totalAmount: Number(q.totalAmount) || 0,
    currency: String(q.currency || 'INR'),
    lineItemsSummary: q.workDescription ? String(q.workDescription) : undefined,
    notes: q.notes ? String(q.notes) : undefined,
    status: (q.status as Quotation['status']) || 'sent',
    humanVerified: Boolean(q.humanVerified),
    verifiedBy: q.verifiedBy ? String(q.verifiedBy) : undefined,
    aiAssisted: false,
    isDemo: false,
  }));

  const mappedGisLayers: GisLayer[] = (bundle?.gisLayers || []).map((g) => ({
    id: String(g.id),
    projectId: g.projectId ? String(g.projectId) : undefined,
    name: String(g.name || ''),
    sourceFormat: (g.sourceFormat as GisLayer['sourceFormat']) || 'geojson',
    verified: Boolean(g.verified),
    centerLat: Number(g.centerLat) || 18.46,
    centerLng: Number(g.centerLng) || 74.58,
    featureCount: Number(g.featureCount) || 0,
    geojsonData: g.geojsonData ? String(g.geojsonData) : undefined,
    equipmentUsed: g.equipmentUsed ? String(g.equipmentUsed) : undefined,
  }));

  const projectForExport: Project | null = bundle?.project
    ? {
        id: String(bundle.project.id),
        code: bundle.project.code,
        title: bundle.project.title,
        clientUid: 'guest',
        clientName: bundle.request?.clientName || 'Client',
        surveyType: bundle.project.surveyType,
        location: bundle.project.location,
        lat: bundle.project.lat ?? undefined,
        lng: bundle.project.lng ?? undefined,
        areaText: bundle.project.areaText ?? undefined,
        status: bundle.project.status as Project['status'],
        progressPct: bundle.project.progressPct,
        assignedSurveyorName: bundle.project.assignedSurveyorName ?? undefined,
        assignedEquipment: bundle.project.assignedEquipment ?? undefined,
        scheduledDate: bundle.project.scheduledDate ?? undefined,
        summary: bundle.project.summary ?? undefined,
        isDemo: false,
      }
    : null;

  const updatesForExport: ProjectUpdate[] = (bundle?.updates || []).map((u) => ({
    id: String(u.id),
    authorUid: '',
    authorName: u.authorName,
    stage: u.stage,
    note: u.note,
    coordinatesNote: u.coordinatesNote || undefined,
    clientVisible: true,
  }));

  return (
    <section className="bg-paper min-h-[calc(100vh-4.5rem)] py-6 lg:py-8 overflow-x-hidden">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-5">
        {/* Header */}
        <div className="rounded-xl bg-navy text-paper p-5 sm:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <p className="text-[11px] font-display font-semibold uppercase tracking-[0.2em] text-peg">
              Public Client Portal · No Login Required
            </p>
            <h1 className="font-display text-2xl font-bold mt-0.5">
              Self-Service Survey Portal &amp; Request Tracker
            </h1>
            <p className="text-xs text-paper/75 mt-1 max-w-2xl">
              Submit a survey or quotation request, track your project progress with your Reference ID, inspect maps, and customize preferences directly.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/survey-gpt"
              className="inline-flex items-center gap-1.5 rounded-md bg-peg px-4 py-2 text-xs font-semibold text-white hover:bg-peg-hover"
            >
              <Sparkles className="w-3.5 h-3.5" /> Ask SurveyX AI
            </Link>
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="inline-flex items-center gap-1.5 rounded-md border border-paper/30 px-3.5 py-2 text-xs font-semibold text-paper hover:border-peg"
            >
              <LogIn className="w-3.5 h-3.5 text-peg" /> Sign In (Optional)
            </button>
          </div>
        </div>

        {/* Guest Navigation Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(
            [
              { id: 'track', label: 'Track Request / Project', icon: <Search className="w-4 h-4" /> },
              { id: 'request', label: 'Request Survey / Quote', icon: <ClipboardList className="w-4 h-4" /> },
              { id: 'maps', label: 'GIS & Maps', icon: <MapPin className="w-4 h-4" /> },
              { id: 'settings', label: 'Device Preferences', icon: <Settings className="w-4 h-4" /> },
            ] as Array<{ id: GuestTab; label: string; icon: React.ReactNode }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold whitespace-nowrap border transition-colors ${
                tab === t.id
                  ? 'bg-navy text-paper border-navy'
                  : 'bg-paper-pure text-ink-muted border-gridline hover:border-navy/30 hover:text-navy'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {/* TAB 1: VERIFIED REQUEST & PROJECT TRACKER */}
        {tab === 'track' && (
          <div className="space-y-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void performLookup(refInput, contactInput);
              }}
              className="rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-navy">
                    Look Up Your Request, Quotation, or Project Milestones
                  </h2>
                  <p className="text-xs text-ink-muted">
                    Enter your Reference ID (e.g. <span className="font-mono font-semibold">SR-...</span> or <span className="font-mono font-semibold">SRA-...</span>) plus your registered mobile number or email for private verification.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('request')}
                  className="text-xs font-semibold text-peg hover:underline"
                >
                  + Submit New Request
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                <input
                  value={refInput}
                  onChange={(e) => setRefInput(e.target.value.toUpperCase())}
                  placeholder="Reference ID (e.g. SR-XXXXX-XX)"
                  required
                  className="md:col-span-5 rounded-md border border-gridline bg-paper px-3.5 py-2.5 text-sm text-navy font-mono uppercase"
                />
                <input
                  value={contactInput}
                  onChange={(e) => setContactInput(e.target.value)}
                  placeholder="Registered Mobile (6+ digits) or Email"
                  required
                  className="md:col-span-5 rounded-md border border-gridline bg-paper px-3.5 py-2.5 text-sm text-navy"
                />
                <button
                  type="submit"
                  disabled={lookupBusy}
                  className="md:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-md bg-peg px-4 py-2.5 text-xs font-semibold text-white hover:bg-peg-hover disabled:opacity-60"
                >
                  {lookupBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                  Track
                </button>
              </div>

              {lookupError && (
                <p className="mt-3 rounded-md border border-peg bg-peg-pale px-3 py-2 text-xs text-navy">
                  {lookupError}
                </p>
              )}

              {localRequests.length > 0 && (
                <div className="mt-4 pt-3 border-t border-gridline">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle mb-2">
                    Recent Requests Submitted From This Device
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {localRequests.slice(0, 6).map((lr) => (
                      <button
                        key={lr.id}
                        type="button"
                        onClick={() => {
                          setRefInput(lr.id);
                          setContactInput(lr.mobile);
                          void performLookup(lr.id, lr.mobile);
                        }}
                        className="rounded-md border border-gridline bg-paper px-3 py-1.5 text-left text-xs hover:border-peg transition-colors"
                      >
                        <span className="font-mono font-bold text-navy">{lr.id}</span>
                        <span className="text-ink-muted ml-2">{lr.location}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </form>

            {liveStatus && !bundle && (
              <div className={`rounded-xl border p-4 shadow-sheet space-y-2 ${getDecisionBadgeClass(liveStatus.decisionStatus)}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-mono font-bold">{liveStatus.referenceId}</p>
                    <h3 className="font-display text-base font-bold">
                      {getDecisionLabel(liveStatus.decisionStatus)} · {getStatusLabel(liveStatus.status)}
                    </h3>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold">
                    <span className="h-2 w-2 rounded-full bg-current animate-pulse" />
                    Live updates active
                  </span>
                </div>
                {liveStatus.decisionReason && (
                  <p className="text-xs">Admin note: {liveStatus.decisionReason}</p>
                )}
                {liveStatus.decisionAt && (
                  <p className="text-[11px] opacity-85">
                    Updated {formatReceiptDateTime(liveStatus.decisionAt)}
                    {liveStatus.decisionByName ? ` by ${liveStatus.decisionByName}` : ''}
                  </p>
                )}
              </div>
            )}

            {bundle && (
              <div className="space-y-4">
                {bundle.request && (() => {
                  const effStatus = liveStatus?.referenceId === bundle.request.referenceId
                    ? liveStatus.status
                    : bundle.request.status;
                  const effDecision = (liveStatus?.referenceId === bundle.request.referenceId
                    ? liveStatus.decisionStatus
                    : bundle.request.decisionStatus) || 'pending';
                  const effReason = liveStatus?.referenceId === bundle.request.referenceId
                    ? liveStatus.decisionReason
                    : bundle.request.decisionReason;
                  const effDecisionAt = liveStatus?.referenceId === bundle.request.referenceId
                    ? liveStatus.decisionAt
                    : bundle.request.decisionAt;
                  const effDecisionBy = liveStatus?.referenceId === bundle.request.referenceId
                    ? liveStatus.decisionByName
                    : bundle.request.decisionByName;
                  const effWaStatus = liveStatus?.referenceId === bundle.request.referenceId
                    ? liveStatus.whatsappStatus
                    : bundle.request.whatsappStatus;

                  const reqRec: QuotationRequestRecord = {
                    referenceId: bundle.request.referenceId,
                    submittedAtIso: bundle.request.createdAt || new Date().toISOString(),
                    status: normalizeQuotationStatus(effStatus),
                    decisionStatus: effDecision,
                    fullName: bundle.request.clientName,
                    mobile: contactInput.trim(),
                    siteLocation: bundle.request.location,
                    surveyService: bundle.request.surveyType,
                    landArea: bundle.request.areaValue || undefined,
                    areaUnit: bundle.request.areaUnit || undefined,
                    preferredDate: bundle.request.preferredDate || undefined,
                  };
                  return (
                    <div className="rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="text-[11px] font-bold uppercase text-peg font-mono">
                            {bundle.request.referenceId}
                          </p>
                          <h3 className="font-display text-lg font-bold text-navy">
                            {bundle.request.surveyType} — {bundle.request.location}
                          </h3>
                          <p className="text-xs text-ink-muted mt-0.5">
                            Client: {bundle.request.clientName}
                            {bundle.request.areaValue ? ` · Area: ${bundle.request.areaValue} ${bundle.request.areaUnit || ''}` : ''}
                            {bundle.request.preferredDate ? ` · Preferred Date: ${bundle.request.preferredDate}` : ''}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`rounded border px-2.5 py-1 text-xs font-bold ${getDecisionBadgeClass(effDecision)}`}>
                            {getDecisionLabel(effDecision)}
                          </span>
                          <span className="rounded bg-contour-pale px-2.5 py-1 text-xs font-bold uppercase text-contour">
                            {getStatusLabel(effStatus)}
                          </span>
                          <button
                            type="button"
                            onClick={() => void downloadReceiptJpg(reqRec)}
                            className="inline-flex items-center gap-1 rounded-md border border-gridline bg-paper px-2.5 py-1 text-[11px] font-semibold text-navy hover:border-[#1D4ED8]"
                          >
                            <ImageIcon className="w-3.5 h-3.5 text-[#1D4ED8]" /> Receipt JPG
                          </button>
                          <button
                            type="button"
                            onClick={() => void downloadReceiptPdf(reqRec)}
                            className="inline-flex items-center gap-1 rounded-md bg-[#0F172A] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#1E293B]"
                          >
                            <Download className="w-3.5 h-3.5" /> Receipt PDF
                          </button>
                        </div>
                      </div>

                      <div className={`rounded-lg border px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 ${getDecisionBadgeClass(effDecision)}`}>
                        <div>
                          <strong>{getDecisionLabel(effDecision)}</strong>
                          {effDecision === 'accepted' && (
                            <span>
                              {' '}— Verified by {effDecisionBy || 'S.R. Associates'}
                              {effDecisionAt ? ` on ${formatReceiptDateTime(effDecisionAt)}` : ''}.
                            </span>
                          )}
                          {effDecision === 'rejected' && (
                            <span>{effReason ? ` — Reason: ${effReason}` : ' — Please contact our office.'}</span>
                          )}
                          {effDecision === 'pending' && (
                            <span> — Waiting for Admin review. Status updates appear here live.</span>
                          )}
                        </div>
                        {effWaStatus && (
                          <span className="text-[11px] font-semibold opacity-90">
                            Admin WhatsApp:{' '}
                            {effWaStatus === 'sent'
                              ? 'Delivered'
                              : effWaStatus === 'not_configured'
                              ? 'Cloud API Pending'
                              : effWaStatus}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {projectForExport && (
                  <div className="rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-bold uppercase text-peg font-mono">{projectForExport.code}</p>
                        <h3 className="font-display text-xl font-bold text-navy">{projectForExport.title}</h3>
                        <p className="text-xs text-ink-muted">{projectForExport.location}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => exportProjectReportPdf(projectForExport, updatesForExport)}
                          className="inline-flex items-center gap-1.5 rounded-md bg-navy px-3 py-2 text-xs font-semibold text-paper hover:bg-navy-soft"
                        >
                          <Download className="w-3.5 h-3.5" /> PDF Report
                        </button>
                        <button
                          type="button"
                          onClick={() => exportProjectReportJpg(projectForExport, updatesForExport)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-gridline bg-paper px-3 py-2 text-xs font-semibold text-navy hover:border-peg"
                        >
                          <ImageIcon className="w-3.5 h-3.5 text-peg" /> JPG Image
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs border-t border-gridline pt-3">
                      <div>
                        <span className="text-ink-subtle block">Surveyor</span>
                        <strong className="text-navy">{projectForExport.assignedSurveyorName || 'Assigned by office'}</strong>
                      </div>
                      <div>
                        <span className="text-ink-subtle block">Equipment</span>
                        <strong className="text-navy">{projectForExport.assignedEquipment || 'Trimble R12i / Leica TS16'}</strong>
                      </div>
                      <div>
                        <span className="text-ink-subtle block">Schedule</span>
                        <strong className="text-navy">{projectForExport.scheduledDate || 'Confirmed soon'}</strong>
                      </div>
                      <div>
                        <span className="text-ink-subtle block">Progress</span>
                        <strong className="text-contour tabular-nums">{projectForExport.progressPct}%</strong>
                      </div>
                    </div>

                    {bundle.milestones.length > 0 && (
                      <div className="border-t border-gridline pt-4">
                        <h4 className="font-display text-sm font-bold text-navy mb-2.5">
                          Workflow Milestones ({bundle.milestones.filter((m) => m.status === 'completed').length}/
                          {bundle.milestones.length})
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                          {bundle.milestones.map((ms) => (
                            <div
                              key={ms.id}
                              className={`rounded-lg border p-2.5 ${
                                ms.status === 'completed'
                                  ? 'border-contour bg-contour-pale/50'
                                  : ms.status === 'in_progress'
                                  ? 'border-peg bg-peg-pale/50'
                                  : 'border-gridline bg-paper'
                              }`}
                            >
                              <p className="font-semibold text-navy">{ms.title}</p>
                              <span className="text-[10px] font-bold uppercase text-ink-muted">
                                {ms.status.replace('_', ' ')}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Linked Verified Quotations */}
                {mappedQuotations.length > 0 && (
                  <div className="rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-3">
                    <h4 className="font-display text-base font-bold text-navy flex items-center gap-2">
                      <Receipt className="w-4 h-4 text-peg" /> Verified Quotations
                    </h4>
                    {mappedQuotations.map((q) => (
                      <div
                        key={q.id}
                        className="rounded-lg border border-gridline bg-paper p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-display font-bold text-navy tabular-nums">{q.quoteNumber}</span>
                            <span className="rounded bg-paper-warm px-2 py-0.5 text-[10px] font-bold uppercase text-navy">
                              {q.status}
                            </span>
                            {q.humanVerified && (
                              <span className="rounded bg-contour-pale px-2 py-0.5 text-[10px] font-bold text-contour">
                                Human Verified
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-navy font-medium">
                            {q.surveyType} — {q.location}
                          </p>
                          <p className="text-sm font-bold text-navy tabular-nums">
                            {q.currency} {q.totalAmount.toLocaleString('en-IN')}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => exportQuotationPdf(q)}
                            className="inline-flex items-center gap-1 rounded-md border border-gridline bg-paper-pure px-3 py-1.5 text-xs font-semibold text-navy"
                          >
                            <Download className="w-3.5 h-3.5" /> PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => exportQuotationJpg(q)}
                            className="inline-flex items-center gap-1 rounded-md border border-gridline bg-paper-pure px-3 py-1.5 text-xs font-semibold text-navy"
                          >
                            <ImageIcon className="w-3.5 h-3.5 text-peg" /> JPG
                          </button>
                          {q.status === 'sent' && q.humanVerified && (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleGuestQuoteAction(q.quoteNumber, 'approved')}
                                className="inline-flex items-center gap-1 rounded-md bg-contour px-3 py-1.5 text-xs font-semibold text-white"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => setRevisionQuoteNumber(q.quoteNumber)}
                                className="inline-flex items-center gap-1 rounded-md border border-navy/30 px-3 py-1.5 text-xs font-semibold text-navy"
                              >
                                <MessageSquarePlus className="w-3.5 h-3.5" /> Revision
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleGuestQuoteAction(q.quoteNumber, 'rejected')}
                                className="inline-flex items-center gap-1 rounded-md border border-peg px-3 py-1.5 text-xs font-semibold text-peg"
                              >
                                <XCircle className="w-3.5 h-3.5" /> Decline
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                    {revisionQuoteNumber && (
                      <div className="rounded-lg border border-peg bg-peg-pale/40 p-4 space-y-2">
                        <p className="text-xs font-bold text-navy">
                          Request Revision for {revisionQuoteNumber}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <input
                            value={revisionComment}
                            onChange={(e) => setRevisionComment(e.target.value)}
                            placeholder="Reason or updated area details..."
                            className="flex-1 min-w-[200px] rounded border border-gridline bg-paper-pure px-3 py-1.5 text-xs text-navy"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              void handleGuestQuoteAction(
                                revisionQuoteNumber,
                                'revision_requested',
                                revisionComment
                              )
                            }
                            className="rounded bg-peg px-3 py-1.5 text-xs font-semibold text-white"
                          >
                            Submit Revision Request
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Schedules & Supporting Documents */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-3">
                    <h4 className="font-display text-sm font-bold text-navy flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-peg" /> Site Visit Schedule
                    </h4>
                    {bundle.schedules.length === 0 ? (
                      <p className="text-xs text-ink-muted">No site visit scheduled yet.</p>
                    ) : (
                      bundle.schedules.map((s) => (
                        <div key={s.id} className="rounded-lg border border-gridline bg-paper p-3 text-xs space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-navy">{s.title}</span>
                            <span className="rounded bg-contour-pale px-2 py-0.5 text-[10px] font-bold uppercase text-contour">
                              {s.status}
                            </span>
                          </div>
                          <p className="font-semibold text-navy">
                            {s.visitDate} · {s.timeSlot}
                          </p>
                          <p className="text-ink-muted">{s.location}</p>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-display text-sm font-bold text-navy flex items-center gap-2">
                        <FileText className="w-4 h-4 text-peg" /> Attach Supporting Records
                      </h4>
                      <div className="flex items-center gap-2">
                        <select
                          value={uploadFolder}
                          onChange={(e) => setUploadFolder(e.target.value as DocFolder)}
                          className="rounded border border-gridline bg-paper px-2 py-1 text-xs text-navy"
                        >
                          <option value="land_records">7/12 Extract / Land Record</option>
                          <option value="drawings">Layout / CAD / PDF</option>
                          <option value="field_photos">Site Photo</option>
                        </select>
                        <label className="inline-flex items-center gap-1 rounded-md bg-peg px-2.5 py-1.5 text-xs font-semibold text-white cursor-pointer">
                          <Upload className="w-3.5 h-3.5" /> Attach
                          <input
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png,.webp,.csv,.kml,.geojson,.txt"
                            onChange={handleGuestDocUpload}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>
                    {bundle.documents.length === 0 ? (
                      <p className="text-xs text-ink-muted">
                        Attach your 7/12 extract, site photo, or layout PDF directly to your request.
                      </p>
                    ) : (
                      <ul className="divide-y divide-gridline text-xs">
                        {bundle.documents.map((d) => (
                          <li key={d.id} className="py-2 flex items-center justify-between gap-2">
                            <span className="font-semibold text-navy truncate">{d.fileName}</span>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                d.verified ? 'bg-contour-pale text-contour' : 'bg-paper-warm text-ink-muted'
                              }`}
                            >
                              {d.verified ? 'Verified' : 'Uploaded'}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {mappedGisLayers.length > 0 && (
                  <GisMapExplorer layers={mappedGisLayers} heightClass="h-[340px]" />
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: GUEST REQUEST SUBMISSION */}
        {tab === 'request' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <form
              onSubmit={handleGuestSubmitRequest}
              className="lg:col-span-6 rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-3.5"
            >
              <h2 className="font-display text-lg font-bold text-navy">
                Submit Survey or Quotation Request
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-navy mb-1">Full Name *</label>
                  <input
                    required
                    value={reqName}
                    onChange={(e) => setReqName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full rounded-md border border-gridline px-3 py-2 text-xs text-navy bg-paper"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-navy mb-1">Mobile Number *</label>
                  <input
                    required
                    value={reqPhone}
                    onChange={(e) => setReqPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-md border border-gridline px-3 py-2 text-xs text-navy bg-paper"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-navy mb-1">Email (Optional)</label>
                  <input
                    type="email"
                    value={reqEmail}
                    onChange={(e) => setReqEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-md border border-gridline px-3 py-2 text-xs text-navy bg-paper"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-navy mb-1">Survey Type</label>
                  <select
                    value={reqType}
                    onChange={(e) => setReqType(e.target.value)}
                    className="w-full rounded-md border border-gridline px-3 py-2 text-xs text-navy bg-paper"
                  >
                    <option>Boundary &amp; Land Measurement</option>
                    <option>Topographic &amp; Contour Survey</option>
                    <option>Layout Marking</option>
                    <option>Road &amp; Canal Levelling</option>
                    <option>Subdivision Plans</option>
                    <option>Construction Stakeout</option>
                    <option>GPS / DGPS Survey</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-navy mb-1">Urgency</label>
                  <select
                    value={reqUrgency}
                    onChange={(e) => setReqUrgency(e.target.value as 'normal' | 'priority' | 'urgent')}
                    className="w-full rounded-md border border-gridline px-3 py-2 text-xs text-navy bg-paper"
                  >
                    <option value="normal">Normal</option>
                    <option value="priority">Priority (This Week)</option>
                    <option value="urgent">Urgent (48 Hours)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-navy mb-1">Preferred Date</label>
                  <input
                    type="date"
                    value={reqDate}
                    onChange={(e) => setReqDate(e.target.value)}
                    className="w-full rounded-md border border-gridline px-3 py-2 text-xs text-navy bg-paper"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-navy mb-1">Site Location *</label>
                <input
                  required
                  value={reqLocation}
                  onChange={(e) => setReqLocation(e.target.value)}
                  placeholder="Village / Gat No. / Taluka"
                  className="w-full rounded-md border border-gridline px-3 py-2 text-xs text-navy bg-paper"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-navy mb-1">Approx. Area</label>
                  <input
                    value={reqArea}
                    onChange={(e) => setReqArea(e.target.value)}
                    placeholder="e.g. 15"
                    className="w-full rounded-md border border-gridline px-3 py-2 text-xs text-navy bg-paper"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-navy mb-1">Unit</label>
                  <select
                    value={reqUnit}
                    onChange={(e) => setReqUnit(e.target.value as AreaUnit)}
                    className="w-full rounded-md border border-gridline px-3 py-2 text-xs text-navy bg-paper"
                  >
                    {AREA_UNITS.map((u) => (
                      <option key={u.id} value={u.id}>{u.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  value={reqPropertyDesc}
                  onChange={(e) => setReqPropertyDesc(e.target.value)}
                  placeholder="Property type (agricultural, NA layout, etc.)"
                  className="w-full rounded-md border border-gridline px-3 py-2 text-xs text-navy bg-paper"
                />
                <input
                  value={reqRequiredWork}
                  onChange={(e) => setReqRequiredWork(e.target.value)}
                  placeholder="Deliverables needed (contour, CAD, pegs)"
                  className="w-full rounded-md border border-gridline px-3 py-2 text-xs text-navy bg-paper"
                />
              </div>
              <textarea
                rows={2}
                value={reqNotes}
                onChange={(e) => setReqNotes(e.target.value)}
                placeholder="Site access notes, vegetation, landmark..."
                className="w-full rounded-md border border-gridline px-3 py-2 text-xs text-navy bg-paper"
              />
              {reqLat && reqLng && (
                <p className="text-[11px] text-contour font-semibold tabular-nums">
                  Pinned GPS: {reqLat.toFixed(6)}, {reqLng.toFixed(6)}
                </p>
              )}
              {createdRef && (
                <div className="rounded-lg border border-contour bg-contour-pale p-3 text-xs text-navy flex items-center justify-between gap-2">
                  <span>
                    Saved Reference ID: <strong className="font-mono">{createdRef}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setTab('track')}
                    className="rounded bg-navy px-2.5 py-1 text-[11px] font-semibold text-paper"
                  >
                    Open Tracker →
                  </button>
                </div>
              )}
              <button
                type="submit"
                disabled={submittingReq}
                className="w-full rounded-md bg-peg px-4 py-2.5 text-xs font-semibold text-white hover:bg-peg-hover disabled:opacity-60"
              >
                {submittingReq ? 'Submitting…' : 'Submit Request & Get Reference ID'}
              </button>
            </form>

            <div className="lg:col-span-6 space-y-4">
              <div className="rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet">
                <h3 className="font-display text-sm font-bold text-navy mb-2">
                  Optional: Tap Site Location on Map
                </h3>
                <GisMapExplorer
                  heightClass="h-[360px]"
                  onSelectCoordinate={(lat, lng) => {
                    setReqLat(lat);
                    setReqLng(lng);
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: GIS & MAPS */}
        {tab === 'maps' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-navy">
                  Interactive GIS Coordinate &amp; File Preview
                </h2>
                <p className="text-xs text-ink-muted">
                  Inspect GeoJSON, KML, KMZ, CSV, or XLSX boundary files right in your browser — no login required.
                </p>
              </div>
              <Link
                to="/gis"
                className="rounded-md bg-navy px-4 py-2 text-xs font-semibold text-paper hover:bg-navy-soft"
              >
                Open Full GIS Explorer
              </Link>
            </div>
            <GisMapExplorer layers={mappedGisLayers} heightClass="h-[460px]" />
          </div>
        )}

        {/* TAB 4: LOCAL DEVICE PREFERENCES */}
        {tab === 'settings' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await saveUserSettings({
                  language: prefLang,
                  theme: prefTheme,
                  accentColor: prefAccent,
                  defaultAreaUnit: prefUnit,
                  mapStyle: prefMapStyle,
                  swipeEnabled: prefSwipe,
                });
              }}
              className="lg:col-span-8 rounded-xl border border-gridline bg-paper-pure p-6 shadow-sheet space-y-5"
            >
              <div>
                <h2 className="font-display text-lg font-bold text-navy">Device Preferences</h2>
                <p className="text-xs text-ink-muted">
                  Saved automatically on this browser. Sign in optionally anytime if you want preferences synced across devices.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-navy mb-1">Language</label>
                  <select
                    value={prefLang}
                    onChange={(e) => setPrefLang(e.target.value as LocaleCode)}
                    className="w-full rounded-md border border-gridline bg-paper px-3 py-2 text-sm text-navy"
                  >
                    <option value="en">English</option>
                    <option value="mr">मराठी (Marathi)</option>
                    <option value="hi">हिन्दी (Hindi)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-navy mb-1">Theme Mode</label>
                  <select
                    value={prefTheme}
                    onChange={(e) => setPrefTheme(e.target.value as ThemePreference)}
                    className="w-full rounded-md border border-gridline bg-paper px-3 py-2 text-sm text-navy"
                  >
                    <option value="light">Light Paper</option>
                    <option value="dark">Dark Blueprint</option>
                    <option value="system">System Default</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-navy mb-1">Default Area Unit</label>
                  <select
                    value={prefUnit}
                    onChange={(e) => setPrefUnit(e.target.value as AreaUnit)}
                    className="w-full rounded-md border border-gridline bg-paper px-3 py-2 text-sm text-navy"
                  >
                    {AREA_UNITS.map((u) => (
                      <option key={u.id} value={u.id}>{u.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-gridline pt-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-navy mb-2">Accent Color</label>
                  <div className="flex flex-wrap items-center gap-2">
                    {ACCENT_PRESETS.map((preset) => (
                      <button
                        key={preset.hex}
                        type="button"
                        title={preset.name}
                        onClick={() => setPrefAccent(preset.hex)}
                        className={`h-7 w-7 rounded-full border-2 transition-transform ${
                          prefAccent.toLowerCase() === preset.hex.toLowerCase()
                            ? 'border-navy scale-110'
                            : 'border-paper-pure'
                        }`}
                        style={{ backgroundColor: preset.hex }}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-navy mb-1">Default Map Layer</label>
                  <select
                    value={prefMapStyle}
                    onChange={(e) => setPrefMapStyle(e.target.value as MapStylePreference)}
                    className="w-full rounded-md border border-gridline bg-paper px-3 py-2 text-xs text-navy"
                  >
                    <option value="street">Street</option>
                    <option value="satellite">Satellite</option>
                    <option value="topo">Topographic</option>
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs text-navy cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefSwipe}
                  onChange={(e) => setPrefSwipe(e.target.checked)}
                  className="h-4 w-4 accent-peg"
                />
                <span>Enable touch swipe navigation</span>
              </label>

              <button
                type="submit"
                disabled={settingsSaving}
                className="inline-flex items-center gap-2 rounded-md bg-peg px-5 py-2.5 text-sm font-semibold text-white hover:bg-peg-hover disabled:opacity-60"
              >
                <Save className="w-4 h-4" /> Save Preferences
              </button>
            </form>

            <div className="lg:col-span-4 rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-3">
              <h3 className="font-display text-sm font-bold text-navy">Optional Cloud Sync</h3>
              <p className="text-xs text-ink-muted leading-relaxed">
                Signing in is completely optional. Create an account only if you want your projects, notifications, and preferences backed up across multiple devices.
              </p>
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-navy px-4 py-2 text-xs font-semibold text-paper hover:bg-navy-soft"
              >
                <LogIn className="w-3.5 h-3.5 text-peg" /> Sign In / Register
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
