import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
  Phone,
  Mail,
  MapPin,
  Clock,
  MessageCircle,
  AlertCircle,
  Send,
  ExternalLink,
  Paperclip,
  X,
  FileText,
  Loader2,
} from 'lucide-react';
import { SectionHeader } from '../ui/SectionHeader';
import { DatePickerDDMMYYYY, isValidFutureOrTodayDDMMYYYY } from '../ui/DatePickerDDMMYYYY';
import { CopyButton } from '../ui/CopyButton';
import { QuotationConfirmationView } from '../quotation/QuotationConfirmationView';
import { AREA_UNITS, type AreaUnit } from '../../lib/units';
import { downloadEnquiriesCsv, submitBookingEnquiry } from '../../lib/formSubmit';
import {
  clearLastReceiptFromStorage,
  deliverReceiptToBackend,
  loadLastReceiptFromStorage,
  renderReceiptToJpgPages,
  sanitizeFileNamePart,
  saveLastReceiptToStorage,
  saveQuotationRequestToFirestore,
  type QuotationBusinessInfo,
  type QuotationRequestRecord,
  type ReceiptAttachmentMeta,
} from '../../lib/quotationReceipt';
import { uploadMediaToFirebaseStorage, isFirebaseStorageConfigured } from '../../lib/firebaseStorage';
import { auth } from '../../lib/firebase';
import { BUSINESS_CONFIG, buildGmailLink, buildMailtoLink, buildWhatsAppLink } from '../../config/business';
import { useApp } from '../../contexts/AppContext';
import {
  DEFAULT_CONTACT_CMS,
  fetchControlModule,
  getModuleSync,
  subscribeControlUpdates,
} from '../../lib/websiteControlCentre';
import type { ContactQuotationCmsConfig } from '../../types/cmsControl';
import { trackEvent } from '../../lib/analytics';
import type { LocaleBundle } from '../../content';

interface ContactSectionProps {
  content: LocaleBundle;
  preselectedService: string;
}

const ALLOWED_ATTACHMENT_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
]);
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `sr-${crypto.randomUUID()}`;
  }
  return `sr-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export const ContactSection: React.FC<ContactSectionProps> = ({
  content,
  preselectedService,
}) => {
  const { businessSettings, isAdmin, cmsPreviewMode, locale } = useApp();
  const { pathname } = useLocation();
  const mode = isAdmin && cmsPreviewMode === 'draft' ? 'draft' : 'published';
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

  const formLoadedAt = useRef(Date.now());
  const idempotencyKeyRef = useRef<string>(generateIdempotencyKey());
  const inFlightSubmitRef = useRef<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [surveyType, setSurveyType] = useState(preselectedService);
  const [location, setLocation] = useState('');
  const [cityDistrict, setCityDistrict] = useState('');
  const [preferredContact, setPreferredContact] = useState('Phone Call');
  const [propertyType, setPropertyType] = useState('');
  const [plotOrSurveyNumber, setPlotOrSurveyNumber] = useState('');
  const [areaValue, setAreaValue] = useState('');
  const [areaUnit, setAreaUnit] = useState<AreaUnit>('guntha');
  const [preferredDate, setPreferredDate] = useState('');
  const [notes, setNotes] = useState('');
  const [additionalRequirements, setAdditionalRequirements] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [consent, setConsent] = useState(false);

  const [searchParams] = useSearchParams();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedReceipt, setSubmittedReceipt] = useState<QuotationRequestRecord | null>(() =>
    loadLastReceiptFromStorage()
  );

  const resolvedCompanyName =
    contactCms.companyName !== DEFAULT_CONTACT_CMS.companyName
      ? contactCms.companyName
      : businessSettings?.companyName || contactCms.companyName || BUSINESS_CONFIG.brandName;
  const resolvedAddress =
    contactCms.officeAddress !== DEFAULT_CONTACT_CMS.officeAddress
      ? contactCms.officeAddress
      : businessSettings?.address || contactCms.officeAddress || BUSINESS_CONFIG.officeAddress;
  const resolvedPhone =
    contactCms.phone !== DEFAULT_CONTACT_CMS.phone
      ? contactCms.phone
      : businessSettings?.phone || contactCms.phone || BUSINESS_CONFIG.owner.phoneDisplay;
  const resolvedEmail =
    contactCms.email !== DEFAULT_CONTACT_CMS.email
      ? contactCms.email
      : businessSettings?.email || contactCms.email || BUSINESS_CONFIG.businessEmail;
  const resolvedHours =
    contactCms.workingHours !== DEFAULT_CONTACT_CMS.workingHours
      ? contactCms.workingHours
      : businessSettings?.workingHours || contactCms.workingHours || BUSINESS_CONFIG.workingHours;
  const resolvedWhatsAppDigits = contactCms.whatsappDigits || BUSINESS_CONFIG.owner.whatsappDigits;

  const businessOverride = useMemo<Partial<QuotationBusinessInfo>>(
    () => ({
      companyName: resolvedCompanyName,
      tagline: businessSettings?.tagline || BUSINESS_CONFIG.tagline,
      address: resolvedAddress,
      phone: resolvedPhone,
      email: resolvedEmail,
      workingHours: resolvedHours,
      logoSrc: BUSINESS_CONFIG.logoSrc,
      primaryNotice: contactCms.receiptPrimaryNotice,
      disclaimer: contactCms.receiptDisclaimer,
      footerText: contactCms.receiptFooterText,
    }),
    [
      resolvedCompanyName,
      businessSettings?.tagline,
      resolvedAddress,
      resolvedPhone,
      resolvedEmail,
      resolvedHours,
      contactCms.receiptPrimaryNotice,
      contactCms.receiptDisclaimer,
      contactCms.receiptFooterText,
    ]
  );

  useEffect(() => {
    setSurveyType(preselectedService);
  }, [preselectedService]);

  useEffect(() => {
    const locParam = searchParams.get('loc');
    const latParam = searchParams.get('lat');
    const lngParam = searchParams.get('lng');
    if (locParam || (latParam && lngParam)) {
      const coords = latParam && lngParam ? `(${latParam}, ${lngParam})` : '';
      const combined = [locParam, coords].filter(Boolean).join(' ');
      if (combined) {
        setLocation((prev) => prev || combined);
      }
    }
  }, [searchParams]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError('');
    const list = Array.from(e.target.files || []);
    if (list.length === 0) return;

    const accepted: File[] = [];
    const rejected: string[] = [];
    for (const file of list) {
      const mime = (file.type || '').toLowerCase();
      const validExt = /\.(jpe?g|png|webp|pdf)$/i.test(file.name);
      if ((!ALLOWED_ATTACHMENT_MIMES.has(mime) && !validExt) || file.size <= 0) {
        rejected.push(`${file.name} (only JPG, PNG, WEBP, PDF allowed)`);
        continue;
      }
      if (file.size > MAX_ATTACHMENT_BYTES) {
        rejected.push(`${file.name} (max 10 MB)`);
        continue;
      }
      accepted.push(file);
    }

    if (rejected.length > 0) {
      setFileError(`Skipped: ${rejected.join(', ')}`);
    }
    setSelectedFiles((prev) => {
      const merged = [...prev, ...accepted];
      return merged.slice(0, 4);
    });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeSelectedFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, idx) => idx !== index));
  };

  const validate = () => {
    const next: Record<string, string> = {};
    if (name.trim().length < 2) next.name = 'Please enter your full name.';
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 13) {
      next.phone = 'Enter a valid 10-digit mobile number.';
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = 'Enter a valid email address or leave it blank.';
    }
    if (location.trim().length < 3) {
      next.location = 'Enter the village, area, or city of the plot.';
    }
    if (preferredDate.trim() && !isValidFutureOrTodayDDMMYYYY(preferredDate)) {
      next.preferredDate = 'Enter a valid today/future date in dd/mm/yyyy format.';
    }
    if (!consent) {
      next.consent = 'Please confirm S.R. Associates may contact you regarding this quotation request.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (inFlightSubmitRef.current) return;
    setSubmitError(null);
    if (!validate()) return;

    inFlightSubmitRef.current = true;
    setSubmitting(true);
    try {
      // Upload optional attachments to Firebase Storage only when signed in & verified;
      // otherwise record safe metadata (filename, size, type) without embedding base64 blobs.
      const attachmentsMeta: ReceiptAttachmentMeta[] = [];
      const currentUser = auth.currentUser;
      const canUploadPrivate =
        Boolean(currentUser && currentUser.emailVerified) && isFirebaseStorageConfigured();

      for (const file of selectedFiles) {
        if (canUploadPrivate && currentUser) {
          try {
            const uploaded = await uploadMediaToFirebaseStorage({
              category: 'private_docs',
              file,
              fileName: file.name,
              ownerUid: currentUser.uid,
              customMetadata: { source: 'quotation_request' },
              maxRetries: 1,
            });
            attachmentsMeta.push({
              name: file.name,
              sizeBytes: file.size,
              mimeType: uploaded.contentType,
              storagePath: uploaded.storagePath,
            });
            continue;
          } catch {
            // Fall through to metadata-only record if Storage bucket/rules reject
          }
        }
        attachmentsMeta.push({
          name: file.name,
          sizeBytes: file.size,
          mimeType: file.type || 'application/octet-stream',
        });
      }

      const payload = {
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
        surveyType,
        location: location.trim(),
        cityDistrict: cityDistrict.trim() || undefined,
        preferredContact: preferredContact || undefined,
        propertyType: propertyType.trim() || undefined,
        plotOrSurveyNumber: plotOrSurveyNumber.trim() || undefined,
        areaValue: areaValue.trim(),
        areaUnit,
        preferredDate: preferredDate.trim(),
        notes: notes.trim(),
        additionalRequirements: additionalRequirements.trim() || undefined,
        attachments: attachmentsMeta.length > 0 ? attachmentsMeta : undefined,
        idempotencyKey: idempotencyKeyRef.current,
        sourcePage: window.location.pathname || '/contact',
        honeypot,
        elapsedMs: Date.now() - formLoadedAt.current,
      };

      const res = await submitBookingEnquiry(payload);
      if (!res.ok || !res.enquiryId) {
        setSubmitError(res.message || 'Could not save your quotation request. Please try again.');
        return;
      }

      const record: QuotationRequestRecord = {
        id: res.id,
        referenceId: res.enquiryId,
        statusToken: res.statusToken,
        source: 'sql',
        submittedAtIso: res.submittedAt || new Date().toISOString(),
        status: 'new_request',
        decisionStatus: res.decisionStatus || 'pending',
        whatsappStatus:
          res.whatsappStatus || (res.whatsappConfigured ? 'pending' : 'not_configured'),
        archived: false,
        fullName: payload.name,
        mobile: payload.phone,
        email: payload.email || undefined,
        siteLocation: payload.location,
        cityDistrict: payload.cityDistrict,
        preferredContact: payload.preferredContact,
        surveyService: payload.surveyType,
        propertyType: payload.propertyType,
        plotOrSurveyNumber: payload.plotOrSurveyNumber,
        landArea: payload.areaValue || undefined,
        areaUnit: payload.areaValue ? payload.areaUnit : undefined,
        preferredDate: payload.preferredDate || undefined,
        projectDescription: payload.notes || undefined,
        additionalRequirements: payload.additionalRequirements,
        attachments: attachmentsMeta.length > 0 ? attachmentsMeta : undefined,
      };

      // Automatically render A4 JPEG receipt & deliver via backend Meta WhatsApp Cloud API
      try {
        const renderedPages = await renderReceiptToJpgPages(record, businessOverride);
        if (renderedPages.length > 0) {
          let receiptJpgUrl: string | undefined;
          let receiptJpgPath: string | undefined;

          if (canUploadPrivate && currentUser) {
            try {
              const blob = await fetch(renderedPages[0]).then((r) => r.blob());
              const safeRef = sanitizeFileNamePart(record.referenceId);
              const jpgFile = new File([blob], `SR-Receipt-${safeRef}.jpg`, {
                type: 'image/jpeg',
              });
              const uploadedReceipt = await uploadMediaToFirebaseStorage({
                category: 'private_docs',
                file: jpgFile,
                fileName: jpgFile.name,
                ownerUid: currentUser.uid,
                customMetadata: {
                  source: 'quotation_receipt',
                  referenceId: record.referenceId,
                },
                maxRetries: 1,
              });
              receiptJpgUrl = uploadedReceipt.downloadUrl;
              receiptJpgPath = uploadedReceipt.storagePath;
              record.receiptJpgUrl = receiptJpgUrl;
              record.receiptJpgPath = receiptJpgPath;
            } catch {
              // Storage archive is optional; backend WhatsApp dispatch still runs
            }
          }

          const waRes = await deliverReceiptToBackend({
            referenceId: record.referenceId,
            statusToken: record.statusToken,
            receiptJpgBase64: renderedPages[0],
            receiptJpgUrl,
            receiptJpgPath,
          });
          record.whatsappStatus = waRes.status;
          record.whatsappMessageId = waRes.messageId || undefined;
          record.whatsappError = waRes.error || undefined;
          record.whatsappSentAtIso = waRes.sentAt || undefined;
        }
      } catch {
        // Keep customer receipt confirmation intact even if auto-dispatch fails
      }

      // Sync to Firestore when the customer is signed in with a verified email (owner-isolated rule).
      const fsResult = await saveQuotationRequestToFirestore(record);
      if (fsResult.saved && fsResult.firestoreId) {
        record.firestoreId = fsResult.firestoreId;
        record.source = 'both';
      }

      saveLastReceiptToStorage(record);
      try {
        localStorage.setItem(
          'sr_guest_last_lookup',
          JSON.stringify({
            ref: record.referenceId,
            contact: payload.phone,
            token: record.statusToken || '',
          })
        );
      } catch {
        // ignore storage quota errors
      }
      setSubmittedReceipt(record);
      trackEvent('quotation_submitted', 'contact_form');
    } catch (err) {
      setSubmitError(
        `Could not submit your request right now (${
          err instanceof Error ? err.message : 'network error'
        }). Please try again or call ${BUSINESS_CONFIG.owner.phoneDisplay}.`
      );
    } finally {
      inFlightSubmitRef.current = false;
      setSubmitting(false);
    }
  };

  const handleStartNewRequest = () => {
    clearLastReceiptFromStorage();
    setSubmittedReceipt(null);
    setSubmitError(null);
    setErrors({});
    setName('');
    setPhone('');
    setEmail('');
    setLocation('');
    setCityDistrict('');
    setPropertyType('');
    setPlotOrSurveyNumber('');
    setAreaValue('');
    setPreferredDate('');
    setNotes('');
    setAdditionalRequirements('');
    setSelectedFiles([]);
    setFileError('');
    setConsent(false);
    formLoadedAt.current = Date.now();
    idempotencyKeyRef.current = generateIdempotencyKey();
  };

  if (contactCms.visible === false && pathname !== '/contact') {
    return null;
  }

  const toggles = contactCms.fieldToggles || DEFAULT_CONTACT_CMS.fieldToggles;
  const resolvedPhoneHref = `tel:${resolvedPhone.replace(/[^+\d]/g, '') || '+919975765600'}`;
  const optionalWhatsAppUrl = buildWhatsAppLink(
    resolvedWhatsAppDigits,
    BUSINESS_CONFIG.whatsappPrefill
  );

  const sectionEyebrow =
    locale !== 'en' && contactCms.eyebrow === DEFAULT_CONTACT_CMS.eyebrow
      ? content.contact.eyebrow
      : contactCms.eyebrow;
  const sectionTitle =
    locale !== 'en' && contactCms.title === DEFAULT_CONTACT_CMS.title
      ? content.contact.title
      : contactCms.title;
  const sectionSubtitle =
    locale !== 'en' && contactCms.subtitle === DEFAULT_CONTACT_CMS.subtitle
      ? content.contact.subtitle
      : contactCms.subtitle;

  return (
    <section id="contact" className="bg-paper-pure py-14 lg:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader
          eyebrow={sectionEyebrow}
          title={sectionTitle}
          subtitle={sectionSubtitle}
        />

        <div className="mb-6 rounded-xl border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#0A0A0A] px-4 py-3 text-xs text-[#2E2218] dark:text-white flex flex-wrap items-center justify-between gap-2 shadow-sm dark:shadow-none">
          <span className="text-[#614F3D] dark:text-[#A1A1AA]">
            Every quotation request generates an official acknowledgement receipt with a unique reference number (JPG, PDF &amp; Print ready).
          </span>
          <span className="inline-flex items-center gap-3 font-semibold">
            <Link
              to="/portal"
              className="text-[#8C5828] dark:text-[#00C8FF] underline underline-offset-2 hover:text-[#6E431C] dark:hover:text-white"
            >
              Open Client Portal
            </Link>
            <Link
              to="/survey-gpt"
              className="text-[#8C5828] dark:text-[#168BFF] underline underline-offset-2 hover:text-[#6E431C] dark:hover:text-white"
            >
              Ask SurveyX AI
            </Link>
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Direct Contact + Office Map */}
          <div className="lg:col-span-4 space-y-6">
            <div className="rounded-xl bg-navy text-paper p-6 space-y-5">
              <div>
                <p className="text-[11px] font-display font-semibold uppercase tracking-[0.18em] text-peg">
                  Direct Contact
                </p>
                <p className="font-display text-2xl font-bold mt-1">{BUSINESS_CONFIG.owner.name}</p>
                <p className="text-xs text-paper/70">
                  {BUSINESS_CONFIG.owner.role} · {resolvedCompanyName}
                </p>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <a
                    href={resolvedPhoneHref}
                    onClick={() => trackEvent('call_tap', 'contact_card')}
                    className="flex-1 flex items-center justify-center gap-2 rounded-md bg-peg px-4 py-3 text-sm font-semibold text-white hover:bg-peg-hover transition-colors tabular-nums"
                  >
                    <Phone className="w-4 h-4" />
                    Call {resolvedPhone}
                  </a>
                  <CopyButton text={resolvedPhone} dark />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={buildMailtoLink(resolvedEmail)}
                    className="flex-1 flex items-center justify-center gap-2 rounded-md border border-paper/25 px-3 py-2.5 text-xs font-semibold text-paper hover:border-peg hover:text-peg transition-colors"
                  >
                    <Mail className="w-4 h-4" />
                    {resolvedEmail}
                  </a>
                  <a
                    href={buildGmailLink(resolvedEmail)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded border border-paper/25 px-2.5 py-2 text-[11px] font-semibold text-paper hover:border-peg hover:text-peg"
                  >
                    Gmail <ExternalLink className="w-3 h-3" />
                  </a>
                  <CopyButton text={resolvedEmail} dark />
                </div>
                <a
                  href={optionalWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackEvent('whatsapp_tap', 'contact_card')}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-md border border-paper/20 px-3 py-2 text-xs font-semibold text-paper/85 hover:border-contour hover:text-contour transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  General Enquiry via WhatsApp (Optional)
                </a>
              </div>

              <dl className="border-t border-paper/15 pt-4 space-y-3 text-xs">
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-peg shrink-0 mt-0.5" />
                  <div>
                    <dt className="text-paper/55">Office</dt>
                    <dd className="text-paper/90 mt-0.5">{resolvedAddress}</dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-contour shrink-0 mt-0.5" />
                  <div>
                    <dt className="text-paper/55">Service Area</dt>
                    <dd className="text-paper/90 mt-0.5">{BUSINESS_CONFIG.serviceArea}</dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-peg shrink-0 mt-0.5" />
                  <div>
                    <dt className="text-paper/55">Working Hours</dt>
                    <dd className="text-paper/90 mt-0.5">{resolvedHours}</dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Mail className="w-4 h-4 text-contour shrink-0 mt-0.5" />
                  <div>
                    <dt className="text-paper/55">Direct Email</dt>
                    <dd className="mt-0.5">
                      <a href={`mailto:${BUSINESS_CONFIG.directEmail}`} className="text-paper/90 hover:text-peg">
                        {BUSINESS_CONFIG.directEmail}
                      </a>
                    </dd>
                  </div>
                </div>
              </dl>
            </div>

            {/* Office Map */}
            <div className="rounded-xl border border-gridline overflow-hidden bg-paper-warm">
              <iframe
                title={`S.R. Associates Office Map — ${resolvedAddress}`}
                src={contactCms.mapEmbedUrl || BUSINESS_CONFIG.mapEmbedUrl}
                className="w-full h-56 border-0"
                loading="lazy"
              />
              <div className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs bg-paper border-t border-gridline">
                <span className="text-ink-muted truncate">{resolvedAddress}</span>
                <a
                  href={contactCms.mapQueryUrl || BUSINESS_CONFIG.directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-peg hover:underline shrink-0"
                >
                  Get Directions <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>

          {/* Quotation Form OR Confirmed Receipt Screen */}
          <div className="lg:col-span-8">
            {submittedReceipt ? (
              <QuotationConfirmationView
                record={submittedReceipt}
                businessOverride={businessOverride}
                onStartNewRequest={handleStartNewRequest}
              />
            ) : (
              <form
                onSubmit={handleSubmit}
                noValidate
                className="rounded-xl border border-gridline bg-paper p-6 sm:p-8 shadow-sheet space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gridline pb-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-peg">
                      Online Quotation Request
                    </p>
                    <h3 className="font-display text-xl font-bold text-navy mt-0.5">
                      Submit Your Survey Requirements
                    </h3>
                  </div>
                  <span className="text-[11px] font-semibold text-ink-muted">
                    Instant JPG &amp; PDF Acknowledgement Receipt
                  </span>
                </div>

                <div className="hidden" aria-hidden="true">
                  <label>
                    Website
                    <input
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={honeypot}
                      onChange={(e) => setHoneypot(e.target.value)}
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="bk-name" className="block text-xs font-semibold uppercase tracking-wider text-navy mb-1.5">
                      {content.contact.nameLabel}
                    </label>
                    <input
                      id="bk-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your full name"
                      className="w-full rounded-md border border-gridline bg-paper-pure px-3.5 py-2.5 text-sm text-navy"
                    />
                    {errors.name && <p className="mt-1 text-xs text-peg font-medium">{errors.name}</p>}
                  </div>

                  <div>
                    <label htmlFor="bk-phone" className="block text-xs font-semibold uppercase tracking-wider text-navy mb-1.5">
                      {content.contact.mobileLabel}
                    </label>
                    <input
                      id="bk-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="e.g. 98765 43210"
                      className="w-full rounded-md border border-gridline bg-paper-pure px-3.5 py-2.5 text-sm text-navy tabular-nums"
                    />
                    {errors.phone && <p className="mt-1 text-xs text-peg font-medium">{errors.phone}</p>}
                  </div>
                </div>

                {(toggles.showEmail || toggles.showPreferredContact) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {toggles.showEmail && (
                      <div>
                        <label htmlFor="bk-email" className="block text-xs font-semibold uppercase tracking-wider text-navy mb-1.5">
                          Email Address (Optional)
                        </label>
                        <input
                          id="bk-email"
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@example.com"
                          className="w-full rounded-md border border-gridline bg-paper-pure px-3.5 py-2.5 text-sm text-navy"
                        />
                        {errors.email && <p className="mt-1 text-xs text-peg font-medium">{errors.email}</p>}
                      </div>
                    )}

                    {toggles.showPreferredContact && (
                      <div>
                        <label htmlFor="bk-pref-contact" className="block text-xs font-semibold uppercase tracking-wider text-navy mb-1.5">
                          Preferred Contact Method
                        </label>
                        <select
                          id="bk-pref-contact"
                          value={preferredContact}
                          onChange={(e) => setPreferredContact(e.target.value)}
                          className="w-full rounded-md border border-gridline bg-paper-pure px-3.5 py-2.5 text-sm text-navy"
                        >
                          <option value="Phone Call">Phone Call</option>
                          <option value="Email">Email</option>
                          <option value="Office Visit">Office Visit</option>
                          <option value="WhatsApp">WhatsApp</option>
                        </select>
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="bk-service" className="block text-xs font-semibold uppercase tracking-wider text-navy mb-1.5">
                      Survey Service Requested *
                    </label>
                    <select
                      id="bk-service"
                      value={surveyType}
                      onChange={(e) => setSurveyType(e.target.value)}
                      className="w-full rounded-md border border-gridline bg-paper-pure px-3.5 py-2.5 text-sm text-navy"
                    >
                      {content.services.items.map((s) => (
                        <option key={s.id} value={s.title}>
                          {s.title}
                        </option>
                      ))}
                      <option value="Other / Not sure">Other / Not sure yet</option>
                    </select>
                  </div>

                  {toggles.showPropertyType && (
                    <div>
                      <label htmlFor="bk-prop-type" className="block text-xs font-semibold uppercase tracking-wider text-navy mb-1.5">
                        Property / Land Type (Optional)
                      </label>
                      <select
                        id="bk-prop-type"
                        value={propertyType}
                        onChange={(e) => setPropertyType(e.target.value)}
                        className="w-full rounded-md border border-gridline bg-paper-pure px-3.5 py-2.5 text-sm text-navy"
                      >
                        <option value="">Select if applicable</option>
                        <option value="Agricultural Land">Agricultural Land</option>
                        <option value="Residential Plot / NA Layout">Residential Plot / NA Layout</option>
                        <option value="Commercial / Industrial Site">Commercial / Industrial Site</option>
                        <option value="Road / Canal / Infrastructure">Road / Canal / Infrastructure</option>
                        <option value="Construction Site">Construction Site</option>
                      </select>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="bk-location" className="block text-xs font-semibold uppercase tracking-wider text-navy mb-1.5">
                      Site / Property Location *
                    </label>
                    <input
                      id="bk-location"
                      type="text"
                      required
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="e.g. Lingali, Daund"
                      className="w-full rounded-md border border-gridline bg-paper-pure px-3.5 py-2.5 text-sm text-navy"
                    />
                    {errors.location && <p className="mt-1 text-xs text-peg font-medium">{errors.location}</p>}
                  </div>

                  {toggles.showCityDistrict && (
                    <div>
                      <label htmlFor="bk-city" className="block text-xs font-semibold uppercase tracking-wider text-navy mb-1.5">
                        City / District (Optional)
                      </label>
                      <input
                        id="bk-city"
                        type="text"
                        value={cityDistrict}
                        onChange={(e) => setCityDistrict(e.target.value)}
                        placeholder="e.g. Pune District"
                        className="w-full rounded-md border border-gridline bg-paper-pure px-3.5 py-2.5 text-sm text-navy"
                      />
                    </div>
                  )}
                </div>

                {(toggles.showPlotNumber || toggles.showLandArea || toggles.showPreferredDate) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {toggles.showPlotNumber && (
                      <div>
                        <label htmlFor="bk-plot" className="block text-xs font-semibold uppercase tracking-wider text-navy mb-1.5">
                          Plot / Gat / Survey No.
                        </label>
                        <input
                          id="bk-plot"
                          type="text"
                          value={plotOrSurveyNumber}
                          onChange={(e) => setPlotOrSurveyNumber(e.target.value)}
                          placeholder="e.g. Gat No. 124"
                          className="w-full rounded-md border border-gridline bg-paper-pure px-3.5 py-2.5 text-sm text-navy"
                        />
                      </div>
                    )}

                    {toggles.showLandArea && (
                      <>
                        <div>
                          <label htmlFor="bk-area" className="block text-xs font-semibold uppercase tracking-wider text-navy mb-1.5">
                            Approx. Area
                          </label>
                          <input
                            id="bk-area"
                            type="number"
                            min="0"
                            step="any"
                            value={areaValue}
                            onChange={(e) => setAreaValue(e.target.value)}
                            placeholder="e.g. 12"
                            className="w-full rounded-md border border-gridline bg-paper-pure px-3.5 py-2.5 text-sm text-navy tabular-nums"
                          />
                        </div>

                        <div>
                          <label htmlFor="bk-unit" className="block text-xs font-semibold uppercase tracking-wider text-navy mb-1.5">
                            Area Unit
                          </label>
                          <select
                            id="bk-unit"
                            value={areaUnit}
                            onChange={(e) => setAreaUnit(e.target.value as AreaUnit)}
                            className="w-full rounded-md border border-gridline bg-paper-pure px-3.5 py-2.5 text-sm text-navy"
                          >
                            {AREA_UNITS.map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </>
                    )}

                    {toggles.showPreferredDate && (
                      <div>
                        <label htmlFor="bk-date" className="block text-xs font-semibold uppercase tracking-wider text-navy mb-1.5">
                          Preferred Date
                        </label>
                        <DatePickerDDMMYYYY
                          id="bk-date"
                          value={preferredDate}
                          onChange={setPreferredDate}
                        />
                        {errors.preferredDate && (
                          <p className="mt-1 text-xs text-peg font-medium">{errors.preferredDate}</p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <label htmlFor="bk-notes" className="block text-xs font-semibold uppercase tracking-wider text-navy mb-1.5">
                    Project Description &amp; Site Notes
                  </label>
                  <textarea
                    id="bk-notes"
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Describe your surveying requirement, terrain, site access, or purpose..."
                    className="w-full rounded-md border border-gridline bg-paper-pure px-3.5 py-2.5 text-sm text-navy"
                  />
                </div>

                {(toggles.showAdditionalRequirements || toggles.showAttachments) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {toggles.showAdditionalRequirements && (
                      <div>
                        <label htmlFor="bk-extra" className="block text-xs font-semibold uppercase tracking-wider text-navy mb-1.5">
                          Additional Requirements (Optional)
                        </label>
                        <input
                          id="bk-extra"
                          type="text"
                          value={additionalRequirements}
                          onChange={(e) => setAdditionalRequirements(e.target.value)}
                          placeholder="e.g. AutoCAD drawing, contour interval, urgent timeline"
                          className="w-full rounded-md border border-gridline bg-paper-pure px-3.5 py-2.5 text-sm text-navy"
                        />
                      </div>
                    )}

                    {toggles.showAttachments && (
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-navy mb-1.5">
                          Reference Document (Optional)
                        </label>
                        <div className="flex items-center gap-2">
                          <label className="inline-flex items-center gap-1.5 rounded-md border border-gridline bg-paper-pure px-3 py-2 text-xs font-semibold text-navy hover:border-peg cursor-pointer">
                            <Paperclip className="w-3.5 h-3.5 text-peg" />
                            <span>Attach File (JPG/PNG/WEBP/PDF)</span>
                            <input
                              ref={fileInputRef}
                              type="file"
                              multiple
                              accept=".jpg,.jpeg,.png,.webp,.pdf"
                              onChange={handleFileChange}
                              className="hidden"
                            />
                          </label>
                        </div>
                        {fileError && <p className="mt-1 text-[11px] text-peg font-medium">{fileError}</p>}
                        {selectedFiles.length > 0 && (
                          <ul className="mt-2 space-y-1">
                            {selectedFiles.map((f, idx) => (
                              <li
                                key={`${f.name}-${idx}`}
                                className="flex items-center justify-between gap-2 rounded border border-gridline bg-paper-pure px-2.5 py-1 text-[11px] text-navy"
                              >
                                <span className="inline-flex items-center gap-1.5 truncate">
                                  <FileText className="w-3.5 h-3.5 text-peg shrink-0" />
                                  <span className="truncate">{f.name}</span>
                                  <span className="text-ink-subtle shrink-0">
                                    ({(f.size / 1024).toFixed(0)} KB)
                                  </span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => removeSelectedFile(idx)}
                                  aria-label={`Remove ${f.name}`}
                                  className="text-ink-subtle hover:text-peg"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <label className="flex items-start gap-2.5 text-xs text-ink-muted cursor-pointer">
                    <input
                      type="checkbox"
                      checked={consent}
                      onChange={(e) => setConsent(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-peg"
                    />
                    <span>
                      I agree to be contacted by {resolvedCompanyName} regarding this quotation request.
                      I understand the receipt issued is an acknowledgement only and that a private survey does not replace an official government measurement.
                    </span>
                  </label>
                  {errors.consent && <p className="mt-1 text-xs text-peg font-medium">{errors.consent}</p>}
                </div>

                {submitError && (
                  <div
                    role="alert"
                    className="rounded-md border border-peg bg-peg-pale p-4 flex items-start gap-3 text-sm text-navy"
                  >
                    <AlertCircle className="w-5 h-5 text-peg shrink-0 mt-0.5" />
                    <p>{submitError}</p>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center justify-center gap-2 rounded-md bg-peg px-6 py-3.5 text-sm font-semibold text-white hover:bg-peg-hover disabled:opacity-60 transition-colors"
                  >
                    {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    {submitting
                      ? 'Saving Request & Generating Receipt…'
                      : contactCms.submitButtonLabel || 'Submit Quotation Request & Get Receipt'}
                  </button>

                  <button
                    type="button"
                    onClick={() => downloadEnquiriesCsv()}
                    className="inline-flex items-center justify-center gap-2 rounded-md border border-gridline bg-paper-pure px-4 py-3.5 text-xs font-semibold text-navy hover:border-navy transition-colors"
                  >
                    {content.contact.csvBtn}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

