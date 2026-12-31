import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
} from 'lucide-react';
import { Logo } from '../ui/Logo';
import { LegalModal } from '../ui/LegalModal';
import { CopyButton } from '../ui/CopyButton';
import {
  BUSINESS_CONFIG,
  buildGmailLink,
  buildMailtoLink,
  buildWhatsAppLink,
} from '../../config/business';
import { trackEvent } from '../../lib/analytics';
import { useApp } from '../../contexts/AppContext';
import {
  DEFAULT_HEADER_FOOTER_CMS,
  fetchControlModule,
  getModuleSync,
  subscribeControlUpdates,
} from '../../lib/websiteControlCentre';
import type { FooterCmsConfig } from '../../types/cmsControl';
import type { LocaleBundle } from '../../content';

interface FooterProps {
  content: LocaleBundle;
}

export const Footer: React.FC<FooterProps> = ({ content }) => {
  const { businessSettings, isAdmin, cmsPreviewMode } = useApp();
  const mode = isAdmin && cmsPreviewMode === 'draft' ? 'draft' : 'published';
  const [footer, setFooter] = useState<FooterCmsConfig>(
    () => getModuleSync('header_footer', mode).footer || DEFAULT_HEADER_FOOTER_CMS.footer
  );
  const [modal, setModal] = useState<'privacy' | 'terms' | null>(null);
  const year = new Date().getFullYear();

  const loadFooter = useCallback(async () => {
    const cfg = await fetchControlModule('header_footer', { mode });
    if (cfg?.footer) setFooter(cfg.footer);
  }, [mode]);

  useEffect(() => {
    void loadFooter();
    return subscribeControlUpdates((k) => {
      if (k === 'header_footer' || k === 'all') {
        void fetchControlModule('header_footer', { mode, force: true }).then((cfg) => {
          if (cfg?.footer) setFooter(cfg.footer);
        });
      }
    });
  }, [loadFooter, mode]);

  if (footer.visible === false) {
    return null;
  }

  const phoneDisplay = footer.phone || businessSettings.phone || BUSINESS_CONFIG.owner.phoneDisplay;
  const emailDisplay = footer.email || businessSettings.email || BUSINESS_CONFIG.businessEmail;
  const addressDisplay =
    footer.address || businessSettings.address || BUSINESS_CONFIG.officeAddress;
  const hoursDisplay =
    footer.workingHours || businessSettings.workingHours || BUSINESS_CONFIG.workingHours;
  const mapUrl = footer.mapUrl || BUSINESS_CONFIG.mapQueryUrl;
  const waDigits = (footer.whatsappDigits || BUSINESS_CONFIG.owner.whatsappDigits).replace(/\D/g, '');

  const quickLinks = [...(footer.quickLinks || [])]
    .filter((l) => l.visible !== false)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((l) => ({ ...l, to: l.to === '/people' ? '/team' : l.to }));

  const serviceLinks = [...(footer.serviceLinks || [])]
    .filter((l) => l.visible !== false)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const socialLinks = (footer.socialLinks || []).filter((s) => s.visible !== false && s.url);

  const c = footer.colors || DEFAULT_HEADER_FOOTER_CMS.footer.colors;
  const logoBadgeClass =
    footer.logoContainerTheme === 'dark-badge'
      ? 'inline-flex rounded-xl bg-[#111A2B] border border-slate-700/80 px-3 py-2'
      : footer.logoContainerTheme === 'transparent'
      ? 'inline-flex px-1 py-1'
      : 'inline-flex rounded-xl bg-white/95 border border-slate-200/60 px-3 py-2 shadow-xs';
  const logoDarkText =
    footer.logoContainerTheme === 'dark-badge' || footer.logoContainerTheme === 'transparent';

  return (
    <footer
      className="border-t"
      style={{
        backgroundColor: c.background,
        color: c.text,
        borderColor: c.borderColor,
      }}
    >
      {/* Subtle Top CTA Strip */}
      {footer.showTopCta !== false && (
        <div
          className="border-b"
          style={{
            backgroundColor: c.ctaStripBg,
            borderColor: c.borderColor,
          }}
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-7 flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="space-y-1">
              <p
                className="font-display text-xs font-bold uppercase tracking-[0.2em]"
                style={{ color: c.accentColor }}
              >
                {footer.ctaEyebrow}
              </p>
              <h2
                className="font-display text-xl sm:text-2xl font-bold"
                style={{ color: c.headingColor }}
              >
                {footer.ctaHeading}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                to={footer.ctaPrimaryLink || '/contact'}
                data-sr-accent-btn="true"
                className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs sm:text-sm font-bold text-slate-950 transition-opacity hover:opacity-90"
                style={{ backgroundColor: c.accentColor }}
              >
                <span>{footer.ctaPrimaryLabel || 'Request a Quotation'}</span>
                <ArrowRight className="w-4 h-4" data-keep-color="true" />
              </Link>
              <a
                href={buildWhatsAppLink(waDigits, BUSINESS_CONFIG.whatsappPrefill)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/45 bg-emerald-500/15 hover:bg-emerald-500/25 px-4 py-2.5 text-xs sm:text-sm font-bold text-emerald-300 transition-colors"
              >
                <MessageCircle className="w-4 h-4" data-keep-color="true" />
                <span>{footer.ctaWhatsAppLabel || 'WhatsApp'}</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Main 4-Column Corporate Footer */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-12">
          {/* Company */}
          <div className="lg:col-span-4 space-y-4">
            <div className={logoBadgeClass}>
              <Logo
                dark={logoDarkText}
                logoUrl={footer.logoUrl}
                widthPx={footer.logoWidthPx}
                heightPx={footer.logoHeightPx}
              />
            </div>
            <p className="text-sm leading-relaxed max-w-sm" style={{ color: c.text }}>
              {footer.description ||
                `${businessSettings.tagline || BUSINESS_CONFIG.tagline}. Practical land surveying and geospatial mapping powered by Leica Total Station, Trimble GNSS/RTK, and SOKKIA Auto Level systems for clear CAD and GIS deliverables.`}
            </p>
            <div className="flex items-center gap-2 text-xs" style={{ color: c.mutedText }}>
              <Clock className="w-4 h-4 shrink-0" style={{ color: c.iconColor }} data-keep-color="true" />
              <span>{hoursDisplay}</span>
            </div>
            {socialLinks.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {socialLinks.map((soc) => (
                  <a
                    key={soc.id}
                    href={soc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold hover:opacity-90 transition-opacity"
                    style={{
                      borderColor: c.borderColor,
                      backgroundColor: c.surfaceBg,
                      color: c.text,
                    }}
                  >
                    <span>{soc.label}</span>
                    <ExternalLink className="w-3 h-3" data-keep-color="true" />
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* Quick Navigation */}
          <div className="lg:col-span-2">
            <h3
              className="font-display text-xs font-bold uppercase tracking-[0.18em] mb-4"
              style={{ color: c.accentColor }}
            >
              Quick Navigation
            </h3>
            <ul className="space-y-2.5 text-sm" style={{ color: c.text }}>
              {quickLinks.map((item) => (
                <li key={item.id}>
                  <Link
                    to={item.to}
                    className="hover:opacity-80 transition-opacity inline-flex items-center gap-1.5"
                  >
                    <span>{item.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Services */}
          <div className="lg:col-span-3">
            <h3
              className="font-display text-xs font-bold uppercase tracking-[0.18em] mb-4"
              style={{ color: c.accentColor }}
            >
              Services
            </h3>
            <ul className="space-y-2.5 text-sm" style={{ color: c.text }}>
              {serviceLinks.map((svc) => (
                <li key={svc.id}>
                  <Link to={svc.to || '/services'} className="hover:opacity-80 transition-opacity">
                    {svc.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Verified Contact */}
          <div className="lg:col-span-3 space-y-4">
            <h3
              className="font-display text-xs font-bold uppercase tracking-[0.18em]"
              style={{ color: c.accentColor }}
            >
              Contact &amp; Location
            </h3>

            <div className="space-y-3 text-sm" style={{ color: c.text }}>
              <div className="flex items-center gap-2.5 flex-wrap">
                <a
                  href={`tel:${phoneDisplay.replace(/\s+/g, '')}`}
                  onClick={() => trackEvent('call_tap', 'footer')}
                  className="inline-flex items-center gap-2 font-semibold hover:opacity-85 transition-opacity tabular-nums"
                  style={{ color: c.headingColor }}
                >
                  <Phone className="w-4 h-4 shrink-0" style={{ color: c.iconColor }} data-keep-color="true" />
                  {phoneDisplay}
                </a>
                <CopyButton text={phoneDisplay} />
              </div>

              <div className="space-y-1.5">
                <a
                  href={buildMailtoLink(emailDisplay)}
                  className="inline-flex items-center gap-2 hover:opacity-85 transition-opacity break-all"
                  style={{ color: c.text }}
                >
                  <Mail className="w-4 h-4 shrink-0" style={{ color: c.iconColor }} data-keep-color="true" />
                  {emailDisplay}
                </a>
                <div className="flex items-center gap-2">
                  <a
                    href={buildGmailLink(emailDisplay)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-opacity hover:opacity-85"
                    style={{
                      borderColor: c.borderColor,
                      backgroundColor: c.surfaceBg,
                      color: c.text,
                    }}
                  >
                    Open in Gmail <ExternalLink className="w-3 h-3" data-keep-color="true" />
                  </a>
                  <CopyButton text={emailDisplay} />
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 shrink-0 mt-0.5" style={{ color: c.iconColor }} data-keep-color="true" />
                <div className="space-y-1">
                  <p className="leading-snug" style={{ color: c.text }}>
                    {addressDisplay}
                  </p>
                  <a
                    href={mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-sky-400 hover:text-sky-300 transition-colors"
                  >
                    <span>Open in Google Maps</span>
                    <ExternalLink className="w-3 h-3" data-keep-color="true" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Private Survey Disclaimer */}
        <div
          className="mt-12 rounded-2xl border p-4 sm:p-5 flex gap-3.5 items-start"
          style={{
            borderColor: c.borderColor,
            backgroundColor: c.surfaceBg,
          }}
        >
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" style={{ color: c.iconColor }} data-keep-color="true" />
          <p className="text-xs leading-relaxed" style={{ color: c.text }}>
            {footer.disclaimer || businessSettings.disclaimer || content.site.footer.govDisclaimer}
          </p>
        </div>

        {/* Bottom Legal Bar */}
        <div
          className="mt-8 pt-6 border-t flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs"
          style={{
            borderColor: c.borderColor,
            color: c.mutedText,
          }}
        >
          <p>
            {(footer.copyrightText || content.site.footer.copyrightNote).replace('{year}', String(year))}
          </p>
          <div className="flex flex-wrap items-center gap-6">
            <button
              type="button"
              onClick={() => setModal('privacy')}
              className="hover:underline underline-offset-4 transition-colors"
            >
              {content.site.footer.privacyLabel}
            </button>
            <button
              type="button"
              onClick={() => setModal('terms')}
              className="hover:underline underline-offset-4 transition-colors"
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
