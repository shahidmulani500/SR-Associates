import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Phone, Mail, AlertTriangle, ExternalLink } from 'lucide-react';
import { Logo } from '../ui/Logo';
import { LegalModal } from '../ui/LegalModal';
import { CopyButton } from '../ui/CopyButton';
import { BUSINESS_CONFIG, buildGmailLink, buildMailtoLink } from '../../config/business';
import { trackEvent } from '../../lib/analytics';
import type { LocaleBundle } from '../../content';

interface FooterProps {
  content: LocaleBundle;
}

export const Footer: React.FC<FooterProps> = ({ content }) => {
  const [modal, setModal] = useState<'privacy' | 'terms' | null>(null);
  const year = new Date().getFullYear();

  return (
    <footer className="bg-navy text-paper border-t-4 border-peg">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <Logo dark />
            <p className="mt-4 max-w-md text-sm leading-relaxed text-paper/75">
              {BUSINESS_CONFIG.tagline}. Practical land surveying using Total Station, GNSS/RTK, and
              Auto Level — clear drawings you can trust for planning and construction.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <a
                href={BUSINESS_CONFIG.owner.phoneHref}
                onClick={() => trackEvent('call_tap', 'footer')}
                className="inline-flex items-center gap-2 rounded-md border border-paper/20 px-3 py-2 text-xs font-semibold text-paper hover:border-peg hover:text-peg transition-colors tabular-nums"
              >
                <Phone className="w-3.5 h-3.5" />
                {BUSINESS_CONFIG.owner.phoneDisplay}
              </a>
              <CopyButton text={BUSINESS_CONFIG.owner.phoneDisplay} dark />
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <a
                href={buildMailtoLink(BUSINESS_CONFIG.businessEmail)}
                className="inline-flex items-center gap-2 rounded-md border border-paper/20 px-3 py-2 text-xs font-semibold text-paper hover:border-peg hover:text-peg transition-colors"
              >
                <Mail className="w-3.5 h-3.5" />
                {BUSINESS_CONFIG.businessEmail}
              </a>
              <a
                href={buildGmailLink(BUSINESS_CONFIG.businessEmail)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded border border-paper/25 px-2.5 py-1.5 text-[11px] font-semibold text-paper/85 hover:border-peg hover:text-peg transition-colors"
              >
                Open in Gmail <ExternalLink className="w-3 h-3" />
              </a>
              <CopyButton text={BUSINESS_CONFIG.businessEmail} dark />
            </div>
          </div>

          <div className="md:col-span-3">
            <h3 className="font-display text-xs font-semibold uppercase tracking-[0.18em] text-paper/55 mb-4">
              Pages
            </h3>
            <ul className="space-y-2.5 text-sm text-paper/80">
              {content.site.nav.map((item) => (
                <li key={item.to}>
                  <Link to={item.to} className="hover:text-peg transition-colors">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-4">
            <h3 className="font-display text-xs font-semibold uppercase tracking-[0.18em] text-paper/55 mb-4">
              Office &amp; Hours
            </h3>
            <dl className="space-y-2.5 text-sm">
              <div>
                <dt className="text-paper/55 text-xs">Office</dt>
                <dd className="text-paper/90">{BUSINESS_CONFIG.officeAddress}</dd>
              </div>
              <div>
                <dt className="text-paper/55 text-xs">Service Area</dt>
                <dd className="text-paper/90">{BUSINESS_CONFIG.serviceArea}</dd>
              </div>
              <div>
                <dt className="text-paper/55 text-xs">Working Hours</dt>
                <dd className="text-paper/90">{BUSINESS_CONFIG.workingHours}</dd>
              </div>
              <div>
                <dt className="text-paper/55 text-xs">Direct Email</dt>
                <dd>
                  <a href={`mailto:${BUSINESS_CONFIG.directEmail}`} className="text-paper/90 hover:text-peg">
                    {BUSINESS_CONFIG.directEmail}
                  </a>
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="mt-10 rounded-md border border-peg/40 bg-navy-soft/70 p-4 sm:p-5 flex gap-3.5 items-start">
          <AlertTriangle className="w-5 h-5 text-peg shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-xs sm:text-sm leading-relaxed text-paper/85">
            {content.site.footer.govDisclaimer}
          </p>
        </div>

        <div className="mt-8 pt-6 border-t border-paper/15 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-paper/65">
          <p>{content.site.footer.copyrightNote.replace('{year}', String(year))}</p>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => setModal('privacy')}
              className="hover:text-paper underline underline-offset-4 transition-colors"
            >
              {content.site.footer.privacyLabel}
            </button>
            <button
              type="button"
              onClick={() => setModal('terms')}
              className="hover:text-paper underline underline-offset-4 transition-colors"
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
