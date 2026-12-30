import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Phone, Mail, MapPin, Clock, MessageCircle, CheckCircle2, AlertCircle, Send, ExternalLink } from 'lucide-react';
import { SectionHeader } from '../ui/SectionHeader';
import { DatePickerDDMMYYYY, isValidFutureOrTodayDDMMYYYY } from '../ui/DatePickerDDMMYYYY';
import { CopyButton } from '../ui/CopyButton';
import { AREA_UNITS, type AreaUnit } from '../../lib/units';
import { buildFormWhatsAppUrl, downloadEnquiriesCsv, submitBookingEnquiry } from '../../lib/formSubmit';
import { BUSINESS_CONFIG, buildGmailLink, buildMailtoLink } from '../../config/business';
import { trackEvent } from '../../lib/analytics';
import type { LocaleBundle } from '../../content';

interface ContactSectionProps {
  content: LocaleBundle;
  preselectedService: string;
}

export const ContactSection: React.FC<ContactSectionProps> = ({
  content,
  preselectedService,
}) => {
  const formLoadedAt = useRef(Date.now());
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [surveyType, setSurveyType] = useState(preselectedService);
  const [location, setLocation] = useState('');
  const [areaValue, setAreaValue] = useState('');
  const [areaUnit, setAreaUnit] = useState<AreaUnit>('guntha');
  const [preferredDate, setPreferredDate] = useState('');
  const [notes, setNotes] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [consent, setConsent] = useState(false);

  const [searchParams] = useSearchParams();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{
    ok: boolean;
    mode: 'live' | 'unconfigured';
    enquiryId?: string;
    message: string;
  } | null>(null);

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

  const validate = () => {
    const next: Record<string, string> = {};
    if (name.trim().length < 2) next.name = 'Please enter your name.';
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 13) {
      next.phone = 'Enter a valid 10-digit mobile number.';
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = 'Enter a valid email address or leave it blank.';
    }
    if (location.trim().length < 3) next.location = 'Enter the village, area, or city of the plot.';
    if (preferredDate.trim() && !isValidFutureOrTodayDDMMYYYY(preferredDate)) {
      next.preferredDate = 'Enter a valid today/future date in dd/mm/yyyy format.';
    }
    if (!consent) next.consent = 'Please confirm S.R. Associates may contact you regarding this enquiry.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResult(null);
    if (!validate()) return;

    setSubmitting(true);
    try {
      const res = await submitBookingEnquiry({
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
        surveyType,
        location: location.trim(),
        areaValue: areaValue.trim(),
        areaUnit,
        preferredDate: preferredDate.trim(),
        notes: notes.trim(),
        sourcePage: window.location.pathname || '/contact',
        honeypot,
        elapsedMs: Date.now() - formLoadedAt.current,
      });
      setResult(res);
    } catch (err) {
      setResult({
        ok: false,
        mode: 'live',
        message: `Could not send online right now (${
          err instanceof Error ? err.message : 'network error'
        }). Please tap "Send on WhatsApp" or call ${BUSINESS_CONFIG.owner.phoneDisplay}.`,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const waUrl = buildFormWhatsAppUrl({
    name,
    phone,
    email,
    surveyType,
    location,
    areaValue,
    areaUnit,
    preferredDate,
    notes,
  });

  return (
    <section id="contact" className="bg-paper-pure py-14 lg:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader
          eyebrow={content.contact.eyebrow}
          title={content.contact.title}
          subtitle={content.contact.subtitle}
        />

        <div className="mb-6 rounded-xl border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#0A0A0A] px-4 py-3 text-xs text-[#2E2218] dark:text-white flex flex-wrap items-center justify-between gap-2 shadow-sm dark:shadow-none">
          <span className="text-[#614F3D] dark:text-[#A1A1AA]">
            Want to track project milestones, upload 7/12 extracts or GIS files, and receive verified quotations online?
          </span>
          <span className="inline-flex items-center gap-3 font-semibold">
            <Link to="/portal" className="text-[#8C5828] dark:text-[#00C8FF] underline underline-offset-2 hover:text-[#6E431C] dark:hover:text-white">Open Client Portal</Link>
            <Link to="/survey-gpt" className="text-[#8C5828] dark:text-[#168BFF] underline underline-offset-2 hover:text-[#6E431C] dark:hover:text-white">Ask SurveyX AI</Link>
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Direct Contact + Office Map */}
          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-lg bg-navy text-paper p-6 space-y-5">
              <div>
                <p className="text-[11px] font-display font-semibold uppercase tracking-[0.18em] text-peg">
                  Direct Contact
                </p>
                <p className="font-display text-2xl font-bold mt-1">{BUSINESS_CONFIG.owner.name}</p>
                <p className="text-xs text-paper/70">{BUSINESS_CONFIG.owner.role} · {BUSINESS_CONFIG.brandName}</p>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <a
                    href={BUSINESS_CONFIG.owner.phoneHref}
                    onClick={() => trackEvent('call_tap', 'contact_card')}
                    className="flex-1 flex items-center justify-center gap-2 rounded-md bg-peg px-4 py-3 text-sm font-semibold text-white hover:bg-peg-hover transition-colors tabular-nums"
                  >
                    <Phone className="w-4 h-4" />
                    Call {BUSINESS_CONFIG.owner.phoneDisplay}
                  </a>
                  <CopyButton text={BUSINESS_CONFIG.owner.phoneDisplay} dark />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={buildMailtoLink(BUSINESS_CONFIG.businessEmail)}
                    className="flex-1 flex items-center justify-center gap-2 rounded-md border border-paper/25 px-3 py-2.5 text-xs font-semibold text-paper hover:border-peg hover:text-peg transition-colors"
                  >
                    <Mail className="w-4 h-4" />
                    {BUSINESS_CONFIG.businessEmail}
                  </a>
                  <a
                    href={buildGmailLink(BUSINESS_CONFIG.businessEmail)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded border border-paper/25 px-2.5 py-2 text-[11px] font-semibold text-paper hover:border-peg hover:text-peg"
                  >
                    Gmail <ExternalLink className="w-3 h-3" />
                  </a>
                  <CopyButton text={BUSINESS_CONFIG.businessEmail} dark />
                </div>
              </div>

              <dl className="border-t border-paper/15 pt-4 space-y-3 text-xs">
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-peg shrink-0 mt-0.5" />
                  <div>
                    <dt className="text-paper/55">Office</dt>
                    <dd className="text-paper/90 mt-0.5">{BUSINESS_CONFIG.officeAddress}</dd>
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
                    <dd className="text-paper/90 mt-0.5">{BUSINESS_CONFIG.workingHours}</dd>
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
            <div className="rounded-lg border border-gridline overflow-hidden bg-paper-warm">
              <iframe
                title="S.R. Associates Office Map — Daund, Pune"
                src={BUSINESS_CONFIG.mapEmbedUrl}
                className="w-full h-56 border-0"
                loading="lazy"
              />
              <div className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs bg-paper border-t border-gridline">
                <span className="text-ink-muted truncate">Daund, Pune 413801</span>
                <a
                  href={BUSINESS_CONFIG.directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-peg hover:underline shrink-0"
                >
                  Get Directions <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>

          {/* Enquiry Form */}
          <form
            onSubmit={handleSubmit}
            noValidate
            className="lg:col-span-7 rounded-lg border border-gridline bg-paper p-6 sm:p-8 shadow-sheet space-y-5"
          >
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="bk-email" className="block text-xs font-semibold uppercase tracking-wider text-navy mb-1.5">
                  Email (Optional)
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

              <div>
                <label htmlFor="bk-service" className="block text-xs font-semibold uppercase tracking-wider text-navy mb-1.5">
                  Survey Type *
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
            </div>

            <div>
              <label htmlFor="bk-location" className="block text-xs font-semibold uppercase tracking-wider text-navy mb-1.5">
                Location (Village / Area / City) *
              </label>
              <input
                id="bk-location"
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Lingali, Daund, Pune"
                className="w-full rounded-md border border-gridline bg-paper-pure px-3.5 py-2.5 text-sm text-navy"
              />
              {errors.location && <p className="mt-1 text-xs text-peg font-medium">{errors.location}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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

              <div>
                <label htmlFor="bk-date" className="block text-xs font-semibold uppercase tracking-wider text-navy mb-1.5">
                  Preferred Date (dd/mm/yyyy)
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
            </div>

            <div>
              <label htmlFor="bk-notes" className="block text-xs font-semibold uppercase tracking-wider text-navy mb-1.5">
                Message
              </label>
              <textarea
                id="bk-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any helpful site details (access, trees, slope, purpose)..."
                className="w-full rounded-md border border-gridline bg-paper-pure px-3.5 py-2.5 text-sm text-navy"
              />
            </div>

            <div>
              <label className="flex items-start gap-2.5 text-xs text-ink-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-peg"
                />
                <span>
                  I agree to be contacted by S.R. Associates regarding this land survey enquiry.
                  I understand a private survey does not replace an official government measurement.
                </span>
              </label>
              {errors.consent && <p className="mt-1 text-xs text-peg font-medium">{errors.consent}</p>}
            </div>

            {result && result.ok && (
              <div
                role="status"
                className="rounded-md border border-contour bg-contour-pale p-5 space-y-2 text-navy"
              >
                <div className="flex items-center gap-2 font-display text-lg font-bold">
                  <CheckCircle2 className="w-5 h-5 text-contour shrink-0" />
                  <span>Thank you! Your enquiry is saved.</span>
                </div>
                {result.enquiryId && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold tabular-nums">
                      Enquiry Reference ID: <span className="text-peg">{result.enquiryId}</span>
                    </p>
                    <Link
                      to={`/portal?ref=${encodeURIComponent(result.enquiryId)}`}
                      className="inline-flex items-center gap-1 rounded bg-navy px-3 py-1.5 text-xs font-semibold text-paper hover:bg-navy-soft"
                    >
                      Track Status in Portal →
                    </Link>
                  </div>
                )}
                <p className="text-xs text-ink-muted">{result.message}</p>
              </div>
            )}

            {result && !result.ok && (
              <div
                role="status"
                className="rounded-md border border-peg bg-peg-pale p-4 flex items-start gap-3 text-sm text-navy"
              >
                <AlertCircle className="w-5 h-5 text-peg shrink-0 mt-0.5" />
                <p>{result.message}</p>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 rounded-md bg-peg px-6 py-3.5 text-sm font-semibold text-white hover:bg-peg-hover disabled:opacity-60 transition-colors"
              >
                <Send className="w-4 h-4" />
                {submitting ? 'Sending…' : content.contact.submitBtn}
              </button>

              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackEvent('whatsapp_tap', 'contact_form')}
                className="inline-flex items-center justify-center gap-2 rounded-md border border-contour px-5 py-3.5 text-sm font-semibold text-contour hover:bg-contour hover:text-white transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                {content.contact.waBtn}
              </a>

              <button
                type="button"
                onClick={() => downloadEnquiriesCsv()}
                className="inline-flex items-center justify-center gap-2 rounded-md border border-gridline bg-paper-pure px-4 py-3.5 text-xs font-semibold text-navy hover:border-navy transition-colors"
              >
                {content.contact.csvBtn}
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
};
