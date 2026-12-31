import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  FileDown,
  Loader2,
  MessageCircle,
  Printer,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../../lib/firebase';
import {
  downloadReceiptJpg,
  downloadReceiptPdf,
  formatReceiptDateTime,
  getDecisionBadgeClass,
  getDecisionLabel,
  getStatusLabel,
  normalizeQuotationStatus,
  renderReceiptToJpgPages,
  sanitizeFileNamePart,
  saveLastReceiptToStorage,
  type QuotationBusinessInfo,
  type QuotationDecisionStatus,
  type QuotationRequestRecord,
  type WhatsAppReceiptStatus,
} from '../../lib/quotationReceipt';
import { QuotationReceiptCard } from './QuotationReceiptCard';
import { useApp } from '../../contexts/AppContext';
import {
  buildQuotationWhatsAppUrl,
  DEFAULT_CONTACT_CMS,
  fetchControlModule,
  getModuleSync,
  subscribeControlUpdates,
} from '../../lib/websiteControlCentre';
import type { ContactQuotationCmsConfig } from '../../types/cmsControl';
import { trackEvent } from '../../lib/analytics';

interface QuotationConfirmationViewProps {
  record: QuotationRequestRecord;
  businessOverride?: Partial<QuotationBusinessInfo>;
  onStartNewRequest?: () => void;
}

interface LiveStatusPayload {
  referenceId?: string;
  status?: string;
  decisionStatus?: QuotationDecisionStatus;
  decisionReason?: string | null;
  decisionAt?: string | null;
  decisionByName?: string | null;
  whatsappStatus?: WhatsAppReceiptStatus;
  whatsappSentAt?: string | null;
  whatsappError?: string | null;
}

export const QuotationConfirmationView: React.FC<QuotationConfirmationViewProps> = ({
  record,
  businessOverride,
  onStartNewRequest,
}) => {
  const { isAdmin, cmsPreviewMode } = useApp();
  const mode = isAdmin && cmsPreviewMode === 'draft' ? 'draft' : 'published';

  const [liveRecord, setLiveRecord] = useState<QuotationRequestRecord>(record);
  const [liveConnected, setLiveConnected] = useState(false);

  useEffect(() => {
    setLiveRecord(record);
  }, [record]);

  const [contactCms, setContactCms] = useState<ContactQuotationCmsConfig>(
    () => getModuleSync('contact_cms', mode) || DEFAULT_CONTACT_CMS
  );

  useEffect(() => {
    void fetchControlModule('contact_cms', { mode }).then((cfg) => {
      if (cfg) setContactCms(cfg);
    });
    return subscribeControlUpdates((k) => {
      if (k === 'contact_cms' || k === 'all') {
        void fetchControlModule('contact_cms', { mode, force: true }).then((cfg) => {
          if (cfg) setContactCms(cfg);
        });
      }
    });
  }, [mode]);

  const applyLivePatch = (patch: LiveStatusPayload) => {
    if (!patch) return;
    setLiveRecord((prev) => {
      if (patch.referenceId && patch.referenceId !== prev.referenceId) return prev;
      const next: QuotationRequestRecord = {
        ...prev,
        status: patch.status ? normalizeQuotationStatus(patch.status) : prev.status,
        decisionStatus: patch.decisionStatus || prev.decisionStatus,
        decisionReason:
          typeof patch.decisionReason === 'string'
            ? patch.decisionReason
            : patch.decisionReason === null
            ? undefined
            : prev.decisionReason,
        decisionAtIso:
          typeof patch.decisionAt === 'string'
            ? patch.decisionAt
            : patch.decisionAt === null
            ? undefined
            : prev.decisionAtIso,
        decisionByName:
          typeof patch.decisionByName === 'string'
            ? patch.decisionByName
            : patch.decisionByName === null
            ? undefined
            : prev.decisionByName,
        whatsappStatus: patch.whatsappStatus || prev.whatsappStatus,
        whatsappSentAtIso:
          typeof patch.whatsappSentAt === 'string'
            ? patch.whatsappSentAt
            : patch.whatsappSentAt === null
            ? undefined
            : prev.whatsappSentAtIso,
        whatsappError:
          typeof patch.whatsappError === 'string'
            ? patch.whatsappError
            : patch.whatsappError === null
            ? undefined
            : prev.whatsappError,
      };
      saveLastReceiptToStorage(next);
      return next;
    });
  };

  // Live simultaneous subscription: public SSE stream + sr:realtime + Firestore (if verified) + fallback poll
  useEffect(() => {
    const refId = liveRecord.referenceId;
    const token = liveRecord.statusToken;
    if (!refId) return;

    let es: EventSource | null = null;
    if (token && token.length >= 16) {
      try {
        es = new EventSource(
          `/api/public/quotation-stream/${encodeURIComponent(refId)}?token=${encodeURIComponent(token)}`
        );
        es.onopen = () => setLiveConnected(true);
        es.onerror = () => setLiveConnected(false);

        const handleEvent = (ev: MessageEvent) => {
          try {
            const payload = JSON.parse(String(ev.data || '{}')) as LiveStatusPayload;
            applyLivePatch(payload);
          } catch {
            // ignore malformed event payload
          }
        };
        es.addEventListener('snapshot', handleEvent as EventListener);
        es.addEventListener('request:decision', handleEvent as EventListener);
        es.addEventListener('request:whatsapp', handleEvent as EventListener);
        es.addEventListener('request:updated', handleEvent as EventListener);
      } catch {
        setLiveConnected(false);
      }
    }

    const onWindowRealtime = (ev: Event) => {
      const detail = (ev as CustomEvent<{ type?: string; payload?: LiveStatusPayload }>).detail;
      if (!detail?.payload) return;
      if (detail.payload.referenceId === refId) {
        applyLivePatch(detail.payload);
      }
    };
    window.addEventListener('sr:realtime', onWindowRealtime);

    let unsubFirestore: (() => void) | null = null;
    if (auth.currentUser?.emailVerified) {
      try {
        const safeId = sanitizeFileNamePart(refId);
        unsubFirestore = onSnapshot(
          doc(db, 'quotation_requests', safeId),
          (snap) => {
            if (!snap.exists()) return;
            const d = snap.data();
            applyLivePatch({
              referenceId: refId,
              status: typeof d.status === 'string' ? d.status : undefined,
              decisionStatus:
                d.decisionStatus === 'accepted' || d.decisionStatus === 'rejected'
                  ? d.decisionStatus
                  : 'pending',
              decisionReason: typeof d.decisionReason === 'string' ? d.decisionReason : undefined,
              decisionAt: typeof d.decisionAtIso === 'string' ? d.decisionAtIso : undefined,
              decisionByName: typeof d.decisionByName === 'string' ? d.decisionByName : undefined,
              whatsappStatus: d.whatsappStatus as WhatsAppReceiptStatus | undefined,
              whatsappSentAt: typeof d.whatsappSentAtIso === 'string' ? d.whatsappSentAtIso : undefined,
              whatsappError: typeof d.whatsappError === 'string' ? d.whatsappError : undefined,
            });
          },
          () => {
            // ignore permission errors cleanly for guests
          }
        );
      } catch {
        // ignore firestore snapshot errors
      }
    }

    let pollTimer: number | undefined;
    if (token && token.length >= 16) {
      pollTimer = window.setInterval(() => {
        void fetch(
          `/api/public/quotation-status/${encodeURIComponent(refId)}?token=${encodeURIComponent(token)}`
        )
          .then((r) => (r.ok ? r.json() : null))
          .then((data: LiveStatusPayload | null) => {
            if (data) applyLivePatch(data);
          })
          .catch(() => undefined);
      }, 12000);
    }

    return () => {
      if (es) es.close();
      window.removeEventListener('sr:realtime', onWindowRealtime);
      if (unsubFirestore) unsubFirestore();
      if (pollTimer) window.clearInterval(pollTimer);
    };
  }, [liveRecord.referenceId, liveRecord.statusToken]);

  const mergedBusinessOverride = useMemo<Partial<QuotationBusinessInfo>>(
    () => ({
      ...businessOverride,
      companyName: businessOverride?.companyName || contactCms.companyName,
      address: businessOverride?.address || contactCms.officeAddress,
      phone: businessOverride?.phone || contactCms.phone,
      email: businessOverride?.email || contactCms.email,
      workingHours: businessOverride?.workingHours || contactCms.workingHours,
      primaryNotice: businessOverride?.primaryNotice || contactCms.receiptPrimaryNotice,
      disclaimer: businessOverride?.disclaimer || contactCms.receiptDisclaimer,
      footerText: businessOverride?.footerText || contactCms.receiptFooterText,
    }),
    [businessOverride, contactCms]
  );

  const [generatingJpg, setGeneratingJpg] = useState(true);
  const [jpgPages, setJpgPages] = useState<string[]>([]);
  const [jpgError, setJpgError] = useState<string | null>(null);
  const [downloadingJpg, setDownloadingJpg] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [downloadFeedback, setDownloadFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const generatePreview = async () => {
    setGeneratingJpg(true);
    setJpgError(null);
    try {
      const pages = await renderReceiptToJpgPages(liveRecord, mergedBusinessOverride);
      setJpgPages(pages);
    } catch (err) {
      setJpgError(
        err instanceof Error
          ? err.message
          : 'Could not generate the receipt image automatically. Your request is safely saved — click Retry below.'
      );
    } finally {
      setGeneratingJpg(false);
    }
  };

  useEffect(() => {
    void generatePreview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    liveRecord.referenceId,
    liveRecord.status,
    liveRecord.decisionStatus,
    mergedBusinessOverride.primaryNotice,
    mergedBusinessOverride.disclaimer,
    mergedBusinessOverride.footerText,
  ]);

  const handleDownloadJpg = async () => {
    setDownloadingJpg(true);
    setDownloadFeedback(null);
    try {
      const res = await downloadReceiptJpg(liveRecord, mergedBusinessOverride, jpgPages);
      setDownloadFeedback({
        kind: 'ok',
        text:
          res.pagesCount > 1
            ? `Downloaded ${res.pagesCount} receipt JPEG pages (${sanitizeFileNamePart(liveRecord.referenceId)}).`
            : `Downloaded SR-Associates-Receipt-${sanitizeFileNamePart(liveRecord.referenceId)}.jpg`,
      });
    } catch (err) {
      setDownloadFeedback({
        kind: 'err',
        text: `JPEG download failed (${err instanceof Error ? err.message : 'unknown error'}). Try PDF or Print Receipt.`,
      });
    } finally {
      setDownloadingJpg(false);
    }
  };

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    setDownloadFeedback(null);
    try {
      await downloadReceiptPdf(liveRecord, mergedBusinessOverride);
      setDownloadFeedback({
        kind: 'ok',
        text: `Downloaded SR-Associates-Receipt-${sanitizeFileNamePart(liveRecord.referenceId)}.pdf`,
      });
    } catch (err) {
      setDownloadFeedback({
        kind: 'err',
        text: `PDF download failed (${err instanceof Error ? err.message : 'unknown error'}). Try JPG or Print Receipt.`,
      });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const whatsAppReceiptUrl = buildQuotationWhatsAppUrl(
    liveRecord,
    contactCms.whatsappDigits || '919975765600'
  );

  const decision = liveRecord.decisionStatus || 'pending';
  const waStatus = liveRecord.whatsappStatus || 'pending';

  const timelineSteps = useMemo(() => {
    const norm = liveRecord.status;
    const pastReview = [
      'under_review',
      'contacted',
      'quotation_prepared',
      'quotation_sent',
      'approved',
      'completed',
    ].includes(norm);
    const quoteReady = ['quotation_prepared', 'quotation_sent', 'approved', 'completed'].includes(norm);
    const isCompleted = norm === 'completed';

    return [
      { label: 'Request Submitted', done: true, active: false },
      { label: 'Receipt Ready', done: true, active: false },
      {
        label:
          decision === 'accepted'
            ? 'Receipt Accepted'
            : decision === 'rejected'
            ? 'Receipt Rejected'
            : 'Admin Decision',
        done: decision === 'accepted',
        rejected: decision === 'rejected',
        active: decision === 'pending',
      },
      {
        label: 'Review & Quotation',
        done: quoteReady,
        active: decision === 'accepted' && !quoteReady && pastReview,
      },
      { label: 'Completed', done: isCompleted, active: quoteReady && !isCompleted },
    ];
  }, [liveRecord.status, decision]);

  const portalHref = `/portal?ref=${encodeURIComponent(liveRecord.referenceId)}${
    liveRecord.statusToken ? `&token=${encodeURIComponent(liveRecord.statusToken)}` : ''
  }`;

  return (
    <div className="space-y-6">
      {/* Confirmation Summary Card */}
      <div
        role="status"
        className="rounded-2xl border border-emerald-200 dark:border-emerald-800/60 bg-white dark:bg-[#0A0A0A] p-6 sm:p-8 shadow-sm space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            <div className="h-12 w-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="space-y-1 min-w-0">
              <h3 className="font-display text-xl sm:text-2xl font-bold text-[#181411] dark:text-white">
                {contactCms.confirmationHeading || 'Your Quotation Request Has Been Submitted!'}
              </h3>
              <p className="text-sm text-[#5B4B3D] dark:text-[#A1A1AA]">
                {contactCms.confirmationSubtext ||
                  'Your request receipt is ready and logged in our office dashboard. Download your JPG or PDF copy below.'}
              </p>
            </div>
          </div>
          {liveConnected && (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              Live status connected
            </span>
          )}
        </div>

        {/* Live Request Decision Banner (Updates simultaneously when Admin accepts or rejects) */}
        <div
          className={`rounded-xl border px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${getDecisionBadgeClass(
            decision
          )}`}
        >
          <div className="flex items-start gap-3">
            {decision === 'accepted' ? (
              <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" />
            ) : decision === 'rejected' ? (
              <XCircle className="w-5 h-5 shrink-0 mt-0.5" />
            ) : (
              <Clock className="w-5 h-5 shrink-0 mt-0.5" />
            )}
            <div className="text-xs space-y-0.5">
              <p className="font-bold text-sm">{getDecisionLabel(decision)}</p>
              {decision === 'accepted' && (
                <p>
                  Your quotation receipt has been verified and accepted by{' '}
                  <strong>{liveRecord.decisionByName || 'S.R. Associates'}</strong>
                  {liveRecord.decisionAtIso ? ` on ${formatReceiptDateTime(liveRecord.decisionAtIso)}` : ''}.
                  {liveRecord.decisionReason ? ` Note: ${liveRecord.decisionReason}` : ''}
                </p>
              )}
              {decision === 'rejected' && (
                <p>
                  This receipt could not be processed as submitted
                  {liveRecord.decisionReason ? `: ${liveRecord.decisionReason}` : '.'} Please call{' '}
                  {mergedBusinessOverride.phone || '+91 99757 65600'} for clarification.
                </p>
              )}
              {decision === 'pending' && (
                <p>
                  Waiting for S.R. Associates admin verification. Leave this tab open or track later via the Client Portal — status updates appear here automatically.
                </p>
              )}
            </div>
          </div>
          <span className="text-[11px] font-bold uppercase tracking-wider shrink-0">
            {getStatusLabel(liveRecord.status)}
          </span>
        </div>

        {/* 5-Step Live Customer Progress Timeline */}
        <ol className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
          {timelineSteps.map((st, idx) => (
            <li
              key={st.label}
              className={`rounded-lg border px-2.5 py-2 flex items-center gap-2 ${
                st.rejected
                  ? 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300'
                  : st.done
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : st.active
                  ? 'border-blue-300 bg-blue-50 text-blue-800 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-300'
                  : 'border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] text-[#8E7763] dark:text-slate-400'
              }`}
            >
              <span className="font-mono font-bold">{idx + 1}.</span>
              <span className="font-semibold leading-tight">{st.label}</span>
            </li>
          ))}
        </ol>

        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3.5 py-2.5">
            <dt className="text-[10px] font-bold uppercase tracking-wider text-[#8E7763] dark:text-slate-400">
              Reference Number
            </dt>
            <dd className="font-mono text-sm font-bold text-[#1D4ED8] dark:text-[#38BDF8] mt-0.5 tabular-nums">
              {liveRecord.referenceId}
            </dd>
          </div>
          <div className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3.5 py-2.5">
            <dt className="text-[10px] font-bold uppercase tracking-wider text-[#8E7763] dark:text-slate-400">
              Submission Date
            </dt>
            <dd className="text-xs font-semibold text-[#181411] dark:text-white mt-1">
              {formatReceiptDateTime(liveRecord.submittedAtIso)}
            </dd>
          </div>
          <div className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3.5 py-2.5">
            <dt className="text-[10px] font-bold uppercase tracking-wider text-[#8E7763] dark:text-slate-400">
              Request Status
            </dt>
            <dd className="text-xs font-bold text-blue-700 dark:text-sky-400 mt-1">
              {getStatusLabel(liveRecord.status)}
            </dd>
          </div>
          <div className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3.5 py-2.5">
            <dt className="text-[10px] font-bold uppercase tracking-wider text-[#8E7763] dark:text-slate-400">
              Admin WhatsApp Dispatch
            </dt>
            <dd className="text-xs font-semibold text-[#181411] dark:text-white mt-1">
              {waStatus === 'sent' && (
                <span className="text-emerald-700 dark:text-emerald-400">
                  Sent automatically
                  {liveRecord.whatsappSentAtIso ? ` · ${formatReceiptDateTime(liveRecord.whatsappSentAtIso)}` : ''}
                </span>
              )}
              {waStatus === 'not_configured' && (
                <span className="text-amber-700 dark:text-amber-400">
                  Saved in Admin Dashboard (Cloud API pending)
                </span>
              )}
              {waStatus === 'skipped' && (
                <span className="text-[#6E5A49] dark:text-slate-400">Saved in Admin Dashboard</span>
              )}
              {waStatus === 'failed' && (
                <span className="text-rose-600 dark:text-rose-400">
                  Auto-send unavailable — saved in Admin Dashboard
                </span>
              )}
              {waStatus === 'pending' && (
                <span className="text-blue-700 dark:text-sky-400">Queued for office dispatch</span>
              )}
            </dd>
          </div>
        </dl>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            disabled={downloadingJpg || generatingJpg}
            onClick={() => void handleDownloadJpg()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-5 py-3 text-sm font-bold text-white shadow-sm disabled:opacity-60 transition-colors"
          >
            {downloadingJpg || generatingJpg ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            <span>Download JPG</span>
          </button>

          <button
            type="button"
            disabled={downloadingPdf}
            onClick={() => void handleDownloadPdf()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] dark:bg-[#168BFF] dark:hover:bg-[#0E74E0] px-5 py-3 text-sm font-bold text-white shadow-sm disabled:opacity-60 transition-colors"
          >
            {downloadingPdf ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileDown className="w-4 h-4" />
            )}
            <span>Download PDF</span>
          </button>

          {contactCms.enableWhatsAppReceiptDispatch !== false && (
            <a
              href={whatsAppReceiptUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackEvent('whatsapp_tap', `receipt_${liveRecord.referenceId}`)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 px-4 py-3 text-xs font-bold text-emerald-800 dark:text-emerald-300 transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Chat on WhatsApp (Optional)</span>
            </a>
          )}

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#111111] px-4 py-3 text-sm font-semibold text-[#181411] dark:text-white hover:border-[#1D4ED8] transition-colors"
          >
            <Printer className="w-4 h-4" />
            <span>Print Receipt</span>
          </button>

          <Link
            to={portalHref}
            className="inline-flex items-center justify-center rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] px-4 py-3 text-xs font-semibold text-[#5B4B3D] dark:text-[#A1A1AA] hover:text-[#181411] dark:hover:text-white"
          >
            Track in Client Portal
          </Link>

          {onStartNewRequest && (
            <button
              type="button"
              onClick={onStartNewRequest}
              className="inline-flex items-center gap-1.5 ml-auto text-xs font-semibold text-[#6E5A49] dark:text-[#A1A1AA] hover:text-[#181411] dark:hover:text-white"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Submit Another Request
            </button>
          )}
        </div>

        {jpgError && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-800 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
            <span className="inline-flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {jpgError}
            </span>
            <button
              type="button"
              onClick={() => void generatePreview()}
              className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1 font-bold text-white"
            >
              <RefreshCw className="w-3 h-3" /> Retry JPEG
            </button>
          </div>
        )}

        {downloadFeedback && (
          <p
            className={`text-xs font-semibold ${
              downloadFeedback.kind === 'ok'
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {downloadFeedback.text}
          </p>
        )}
      </div>

      {/* Live Branded A4 Receipt Preview */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-[#6E5A49] dark:text-[#A1A1AA] px-1">
          <span className="font-bold uppercase tracking-wider">Receipt Preview (A4 Corporate Format)</span>
          {jpgPages.length > 1 && <span>{jpgPages.length} pages (all pages included in PDF &amp; JPG download)</span>}
        </div>
        <QuotationReceiptCard record={liveRecord} businessOverride={mergedBusinessOverride} />
      </div>
    </div>
  );
};
