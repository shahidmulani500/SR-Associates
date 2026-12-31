import React from 'react';
import {
  buildCleanReceiptFields,
  formatReceiptDateTime,
  getStatusLabel,
  getVerifiedBusinessInfo,
  RECEIPT_FOOTER_TEXT,
  RECEIPT_NOTICE_DISCLAIMER,
  RECEIPT_NOTICE_PRIMARY,
  type QuotationBusinessInfo,
  type QuotationRequestRecord,
} from '../../lib/quotationReceipt';

interface QuotationReceiptCardProps {
  record: QuotationRequestRecord;
  businessOverride?: Partial<QuotationBusinessInfo>;
  className?: string;
}

/**
 * Print-ready corporate A4 document preview.
 * Always renders on crisp white paper with dark navy typography & blue accents,
 * completely immune to website dark/light mode changes.
 */
export const QuotationReceiptCard: React.FC<QuotationReceiptCardProps> = ({
  record,
  businessOverride,
  className = '',
}) => {
  const biz = getVerifiedBusinessInfo(businessOverride);
  const { customerFields, requirementFields } = buildCleanReceiptFields(record);

  return (
    <article
      className={`sr-printable-receipt bg-white text-[#0F172A] border border-slate-200 rounded-xl shadow-md overflow-hidden mx-auto max-w-[794px] print:shadow-none print:border-0 print:rounded-none print:max-w-none ${className}`}
    >
      {/* Top Corporate Bar */}
      <div className="h-2.5 w-full bg-[#0F172A]" />
      <div className="h-1 w-full bg-[#1D4ED8]" />

      <div className="p-6 sm:p-10 space-y-6">
        {/* Letterhead */}
        <header className="flex flex-col sm:flex-row sm:items-start justify-between gap-5 pb-6 border-b-2 border-[#0F172A]">
          <div className="flex items-start gap-4 min-w-0">
            <img
              src={biz.logoSrc}
              alt={`${biz.companyName} logo`}
              className="h-14 w-14 sm:h-16 sm:w-16 object-contain rounded-md border border-slate-200 bg-white p-1 shrink-0"
            />
            <div className="min-w-0 space-y-0.5">
              <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#0F172A]">
                {biz.companyName}
              </h2>
              <p className="text-xs font-semibold text-[#1D4ED8] uppercase tracking-wider">
                {biz.tagline}
              </p>
              <p className="text-[11px] text-slate-600 pt-0.5 leading-snug">{biz.address}</p>
              <p className="text-[11px] text-slate-600 leading-snug">
                {biz.phone} <span className="mx-1 text-slate-300">|</span> {biz.email}
              </p>
            </div>
          </div>

          <div className="sm:text-right shrink-0 space-y-1">
            <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#0F172A]">
              Quotation Request Receipt
            </p>
            <p className="font-mono text-base sm:text-lg font-bold text-[#1D4ED8] tabular-nums">
              {record.referenceId}
            </p>
            <p className="text-[11px] text-slate-500">
              {formatReceiptDateTime(record.submittedAtIso)}
            </p>
          </div>
        </header>

        {/* Prominent Status Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50/90 px-4 py-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-blue-900">
              Status: Request Received
            </p>
            <p className="text-[11px] text-slate-700 mt-0.5">
              Acknowledgement copy &middot; Reference {record.referenceId} &middot; Pending team review
            </p>
          </div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">
            {getStatusLabel(record.status)}
          </span>
        </div>

        {/* Customer Information */}
        <section className="space-y-2.5">
          <div className="flex items-center gap-2 bg-slate-100 px-3 py-2 border-l-4 border-[#1D4ED8]">
            <h3 className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#0F172A]">
              Customer Information
            </h3>
          </div>
          <dl className="divide-y divide-slate-200 border border-slate-200 rounded-md overflow-hidden text-xs">
            {customerFields.map(([label, val], i) => (
              <div
                key={label}
                className={`grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4 px-3.5 py-2.5 ${
                  i % 2 === 1 ? 'bg-slate-50/80' : 'bg-white'
                }`}
              >
                <dt className="sm:col-span-4 font-bold text-slate-600">{label}</dt>
                <dd className="sm:col-span-8 text-[#0F172A] break-words whitespace-pre-wrap">{val}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Survey Requirement Details */}
        <section className="space-y-2.5">
          <div className="flex items-center gap-2 bg-slate-100 px-3 py-2 border-l-4 border-[#1D4ED8]">
            <h3 className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#0F172A]">
              Survey Requirement Details
            </h3>
          </div>
          <dl className="divide-y divide-slate-200 border border-slate-200 rounded-md overflow-hidden text-xs">
            {requirementFields.map(([label, val], i) => (
              <div
                key={label}
                className={`grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4 px-3.5 py-2.5 ${
                  i % 2 === 1 ? 'bg-slate-50/80' : 'bg-white'
                }`}
              >
                <dt className="sm:col-span-4 font-bold text-slate-600">{label}</dt>
                <dd className="sm:col-span-8 text-[#0F172A] break-words whitespace-pre-wrap leading-relaxed">
                  {val}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Important Notice */}
        <section className="rounded-lg border border-slate-300 bg-slate-50 p-4 space-y-2">
          <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-[#0F172A]">
            Important Acknowledgement Notice
          </h4>
          <p className="text-xs text-slate-800 leading-relaxed">
            {biz.primaryNotice || RECEIPT_NOTICE_PRIMARY}
          </p>
          <p className="text-[11px] italic text-slate-600 leading-relaxed">
            {biz.disclaimer || RECEIPT_NOTICE_DISCLAIMER}
          </p>
        </section>

        {/* Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-slate-300 text-[11px]">
          <div>
            <p className="font-bold text-[#0F172A]">{biz.footerText || RECEIPT_FOOTER_TEXT}</p>
            <p className="text-slate-500">
              {biz.companyName} &middot; {biz.phone} &middot; {biz.email}
            </p>
          </div>
          <div className="sm:text-right text-slate-500">
            <p className="font-mono font-semibold text-slate-700">Ref: {record.referenceId}</p>
            <p>Acknowledgement Only &mdash; Not a Final Quotation</p>
          </div>
        </footer>
      </div>
    </article>
  );
};
