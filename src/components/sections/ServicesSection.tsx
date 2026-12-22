import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, ClipboardList, Users, Compass, MessageCircle } from 'lucide-react';
import { SectionHeader } from '../ui/SectionHeader';
import { BUSINESS_CONFIG, buildWhatsAppLink } from '../../config/business';
import { trackEvent } from '../../lib/analytics';
import type { LocaleBundle } from '../../content';

interface ServicesSectionProps {
  content: LocaleBundle;
  onSelectServiceForQuote: (serviceTitle: string) => void;
}

/**
 * Ruled drafting-sheet service index (avoids generic SaaS card grids).
 * Desktop shows an interactive index + specification sheet; mobile uses expandable rows.
 */
export const ServicesSection: React.FC<ServicesSectionProps> = ({
  content,
  onSelectServiceForQuote,
}) => {
  const [activeId, setActiveId] = useState(content.services.items[0].id);
  const active = content.services.items.find((s) => s.id === activeId) || content.services.items[0];

  return (
    <section id="services" className="relative bg-paper border-t border-gridline py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader
          eyebrow={content.services.eyebrow}
          title={content.services.title}
          subtitle={content.services.subtitle}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 border border-gridline bg-paper-pure shadow-sheet">
          {/* Left: ruled service index */}
          <div className="lg:col-span-5 divide-y divide-gridline border-b lg:border-b-0 lg:border-r border-gridline">
            {content.services.items.map((service) => {
              const isSelected = service.id === activeId;
              return (
                <div key={service.id}>
                  <button
                    type="button"
                    onClick={() => setActiveId(service.id)}
                    aria-expanded={isSelected}
                    className={`w-full text-left px-5 py-5 transition-colors flex items-start justify-between gap-4 ${
                      isSelected
                        ? 'bg-navy text-paper'
                        : 'bg-paper-pure text-navy hover:bg-paper-warm'
                    }`}
                  >
                    <div>
                      <span
                        className={`block font-display text-[11px] font-semibold uppercase tracking-[0.18em] mb-1 tabular-nums ${
                          isSelected ? 'text-peg' : 'text-contour'
                        }`}
                      >
                        {service.code} · {service.typicalInstrument}
                      </span>
                      <span className="block font-display text-lg font-bold leading-snug">
                        {service.title}
                      </span>
                    </div>
                    <span
                      className={`mt-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold transition-transform ${
                        isSelected
                          ? 'border-peg bg-peg text-white'
                          : 'border-gridline text-ink-muted'
                      }`}
                      aria-hidden="true"
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </button>

                  {/* Mobile inline spec drawer */}
                  {isSelected && (
                    <div className="lg:hidden px-5 py-6 bg-paper border-t border-gridline space-y-5">
                      <p className="text-sm text-ink-muted leading-relaxed">{service.shortDesc}</p>
                      <div>
                        <h4 className="font-display text-xs font-bold uppercase tracking-[0.15em] text-navy mb-1.5 flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5 text-contour" /> Who needs it
                        </h4>
                        <p className="text-sm text-ink leading-relaxed">{service.whoNeedsIt}</p>
                      </div>
                      <div>
                        <h4 className="font-display text-xs font-bold uppercase tracking-[0.15em] text-navy mb-2 flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-contour" /> What you receive
                        </h4>
                        <ul className="space-y-1.5">
                          {service.whatYouReceive.map((item) => (
                            <li key={item} className="text-sm text-ink flex items-start gap-2">
                              <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-peg shrink-0" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <h4 className="font-display text-xs font-bold uppercase tracking-[0.15em] text-navy mb-2 flex items-center gap-1.5">
                          <ClipboardList className="w-3.5 h-3.5 text-contour" /> What to keep ready
                        </h4>
                        <ul className="space-y-1.5">
                          {service.whatToKeepReady.map((item) => (
                            <li key={item} className="text-sm text-ink-muted flex items-start gap-2">
                              <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-navy/40 shrink-0" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectServiceForQuote(service.title)}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-peg px-5 py-3 text-sm font-semibold text-white hover:bg-peg-hover transition-colors"
                      >
                        {content.services.ctaLabel}
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Right: desktop specification drawing sheet */}
          <div className="hidden lg:flex lg:col-span-7 flex-col justify-between p-8 xl:p-10 bg-coord-grid">
            <div>
              <div className="flex items-center justify-between border-b border-navy/15 pb-4 mb-6">
                <div className="flex items-center gap-2.5 text-xs font-display font-semibold uppercase tracking-[0.18em] text-contour">
                  <Compass className="w-4 h-4" />
                  <span>Specification Sheet · {active.code}</span>
                </div>
                <span className="rounded-sm bg-paper-warm border border-gridline px-2.5 py-1 text-[11px] font-semibold text-navy">
                  {active.typicalInstrument}
                </span>
              </div>

              <h3 className="font-display text-3xl font-bold text-navy leading-tight">
                {active.title}
              </h3>
              <p className="mt-3 text-base text-ink-muted leading-relaxed max-w-2xl">
                {active.shortDesc}
              </p>

              <div className="mt-8 grid grid-cols-1 gap-6 border-t border-navy/10 pt-6">
                <div>
                  <h4 className="font-display text-xs font-bold uppercase tracking-[0.16em] text-navy mb-2 flex items-center gap-2">
                    <Users className="w-4 h-4 text-contour" /> Who needs it
                  </h4>
                  <p className="text-sm leading-relaxed text-ink">{active.whoNeedsIt}</p>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 pt-2">
                  <div className="bg-paper-pure/90 border border-gridline p-5">
                    <h4 className="font-display text-xs font-bold uppercase tracking-[0.16em] text-navy mb-3 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-contour" /> What you receive
                    </h4>
                    <ul className="space-y-2.5">
                      {active.whatYouReceive.map((item) => (
                        <li key={item} className="text-sm text-ink flex items-start gap-2.5">
                          <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-peg shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-paper-pure/90 border border-gridline p-5">
                    <h4 className="font-display text-xs font-bold uppercase tracking-[0.16em] text-navy mb-3 flex items-center gap-2">
                      <ClipboardList className="w-4 h-4 text-contour" /> What to keep ready
                    </h4>
                    <ul className="space-y-2.5">
                      {active.whatToKeepReady.map((item) => (
                        <li key={item} className="text-sm text-ink-muted flex items-start gap-2.5">
                          <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-navy/45 shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-navy/10 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-ink-subtle">
                Call {BUSINESS_CONFIG.owner.name} on{' '}
                <strong className="text-navy tabular-nums">{BUSINESS_CONFIG.owner.phoneDisplay}</strong>.
              </span>
              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href={buildWhatsAppLink(
                    BUSINESS_CONFIG.owner.whatsappDigits,
                    `${BUSINESS_CONFIG.whatsappPrefill}[Location] — Service: ${active.title}`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackEvent('whatsapp_tap', `service_${active.id}`)}
                  className="inline-flex items-center gap-2 rounded-md border border-contour px-4 py-3 text-sm font-semibold text-contour hover:bg-contour hover:text-white transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => onSelectServiceForQuote(active.title)}
                  className="inline-flex items-center gap-2 rounded-md bg-peg px-5 py-3 text-sm font-semibold text-white hover:bg-peg-hover transition-colors whitespace-nowrap"
                >
                  {content.services.ctaLabel}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
