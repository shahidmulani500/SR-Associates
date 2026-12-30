import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Phone, Mail, AlertTriangle, ExternalLink } from 'lucide-react';
import { Logo } from '../ui/Logo';
import { LegalModal } from '../ui/LegalModal';
import { CopyButton } from '../ui/CopyButton';
import { BUSINESS_CONFIG, buildGmailLink, buildMailtoLink } from '../../config/business';
import { trackEvent } from '../../lib/analytics';
import { useApp } from '../../contexts/AppContext';
import type { LocaleBundle } from '../../content';

interface FooterProps {
  content: LocaleBundle;
}

export const Footer: React.FC<FooterProps> = ({ content }) => {
  const { businessSettings } = useApp();
  const [modal, setModal] = useState<'privacy' | 'terms' | null>(null);
  const year = new Date().getFullYear();

  const phoneDisplay = businessSettings.phone || BUSINESS_CONFIG.owner.phoneDisplay;
  const emailDisplay = businessSettings.email || BUSINESS_CONFIG.businessEmail;
  const addressDisplay = businessSettings.address || BUSINESS_CONFIG.officeAddress;
  const hoursDisplay = businessSettings.workingHours || BUSINESS_CONFIG.workingHours;

  return (
    <footer className="bg-[#FDF1E6] dark:bg-[#050505] text-[#1C1612] dark:text-white border-t border-[#EAD8C5] dark:border-[#168BFF]/40 transition-colors duration-200">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <Logo />
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[#6E5A49] dark:text-[#A1A1AA]">
              {businessSettings.tagline || BUSINESS_CONFIG.tagline}. Practical land surveying using Total Station, GNSS/RTK, and
              Auto Level — clear drawings you can trust for planning and construction.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <a
                href={`tel:${phoneDisplay.replace(/\s+/g, '')}`}
                onClick={() => trackEvent('call_tap', 'footer')}
                className="inline-flex items-center gap-2 rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-[#FFFFFF] dark:bg-[#0A0A0A] px-3 py-2 text-xs font-semibold text-[#181411] dark:text-white hover:border-[#B47B1B] dark:hover:border-[#168BFF] hover:text-[#B47B1B] dark:hover:text-[#00C8FF] transition-colors tabular-nums"
              >
                <Phone className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#168BFF]" />
                {phoneDisplay}
              </a>
              <CopyButton text={phoneDisplay} />
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <a
                href={buildMailtoLink(emailDisplay)}
                className="inline-flex items-center gap-2 rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-[#FFFFFF] dark:bg-[#0A0A0A] px-3 py-2 text-xs font-semibold text-[#181411] dark:text-white hover:border-[#B47B1B] dark:hover:border-[#168BFF] hover:text-[#B47B1B] dark:hover:text-[#00C8FF] transition-colors"
              >
                <Mail className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#168BFF]" />
                {emailDisplay}
              </a>
              <a
                href={buildGmailLink(emailDisplay)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-[#FFFFFF] dark:bg-[#0A0A0A] px-2.5 py-1.5 text-[11px] font-semibold text-[#6E5A49] dark:text-[#A1A1AA] hover:border-[#B47B1B] dark:hover:border-[#168BFF] hover:text-[#181411] dark:hover:text-white transition-colors"
              >
                Open in Gmail <ExternalLink className="w-3 h-3" />
              </a>
              <CopyButton text={emailDisplay} />
            </div>
          </div>

          <div className="md:col-span-3">
            <h3 className="font-display text-xs font-semibold uppercase tracking-[0.18em] text-[#85705B] dark:text-[#71717A] mb-4">
              Pages
            </h3>
            <ul className="space-y-2.5 text-sm text-[#6E5A49] dark:text-[#A1A1AA]">
              {content.site.nav.map((item) => (
                <li key={item.to}>
                  <Link to={item.to} className="hover:text-[#B47B1B] dark:hover:text-[#00C8FF] transition-colors">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-4">
            <h3 className="font-display text-xs font-semibold uppercase tracking-[0.18em] text-[#85705B] dark:text-[#71717A] mb-4">
              Office &amp; Hours
            </h3>
            <dl className="space-y-2.5 text-sm">
              <div>
                <dt className="text-[#85705B] dark:text-[#71717A] text-xs">Office</dt>
                <dd className="text-[#181411] dark:text-white/90">{addressDisplay}</dd>
              </div>
              <div>
                <dt className="text-[#85705B] dark:text-[#71717A] text-xs">Service Area</dt>
                <dd className="text-[#181411] dark:text-white/90">{BUSINESS_CONFIG.serviceArea}</dd>
              </div>
              <div>
                <dt className="text-[#85705B] dark:text-[#71717A] text-xs">Working Hours</dt>
                <dd className="text-[#181411] dark:text-white/90">{hoursDisplay}</dd>
              </div>
              <div>
                <dt className="text-[#85705B] dark:text-[#71717A] text-xs">Direct Email</dt>
                <dd>
                  <a
                    href={`mailto:${BUSINESS_CONFIG.directEmail}`}
                    className="text-[#181411] dark:text-white/90 hover:text-[#B47B1B] dark:hover:text-[#00C8FF]"
                  >
                    {BUSINESS_CONFIG.directEmail}
                  </a>
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="mt-10 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFFFFF] dark:bg-[#0A0A0A] p-4 sm:p-5 flex gap-3.5 items-start">
          <AlertTriangle className="w-5 h-5 text-[#B47B1B] dark:text-[#168BFF] shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-xs sm:text-sm leading-relaxed text-[#6E5A49] dark:text-[#A1A1AA]">
            {businessSettings.disclaimer || content.site.footer.govDisclaimer}
          </p>
        </div>

        <div className="mt-8 pt-6 border-t border-[#EAD8C5] dark:border-[#242424] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#85705B] dark:text-[#71717A]">
          <p>{content.site.footer.copyrightNote.replace('{year}', String(year))}</p>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => setModal('privacy')}
              className="hover:text-[#181411] dark:hover:text-white underline underline-offset-4 transition-colors"
            >
              {content.site.footer.privacyLabel}
            </button>
            <button
              type="button"
              onClick={() => setModal('terms')}
              className="hover:text-[#181411] dark:hover:text-white underline underline-offset-4 transition-colors"
            >
              {content.site.footer.termsLabel}
            </button>
          </div>
        </div>
      </div>

      <LegalModal
        open={modal === 'privacy'}
        title={content.legal.privacy.title}
        updated={content.legal.privacy.updated}
        sections={content.legal.privacy.sections}
        onClose={() => setModal(null)}
      />
      <LegalModal
        open={modal === 'terms'}
        title={content.legal.terms.title}
        updated={content.legal.terms.updated}
        sections={content.legal.terms.sections}
        onClose={() => setModal(null)}
      />
    </footer>
  );
};
