import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ClipboardList,
  Compass,
  Layers,
  Map as MapIcon,
  MessageCircle,
  Ruler,
  Satellite,
  Users,
} from 'lucide-react';
import { SectionHeader } from '../ui/SectionHeader';
import { AdaptiveImage } from '../ui/AdaptiveImage';
import { useAutoTranslate } from '../../lib/autoTranslate';
import { BUSINESS_CONFIG, buildWhatsAppLink } from '../../config/business';
import { trackEvent } from '../../lib/analytics';
import { useApp } from '../../contexts/AppContext';
import {
  DEFAULT_SERVICES_CMS,
  fetchControlModule,
  getModuleSync,
  subscribeControlUpdates,
} from '../../lib/websiteControlCentre';
import type { EditableServiceItem, ServicesCmsConfig } from '../../types/cmsControl';
import type { LocaleBundle } from '../../content';

interface ServicesSectionProps {
  content: LocaleBundle;
  onSelectServiceForQuote: (serviceTitle: string) => void;
}

const SERVICE_ICONS: Record<
  EditableServiceItem['iconKey'],
  React.ComponentType<{ className?: string }>
> = {
  compass: Compass,
  layers: Layers,
  ruler: Ruler,
  map: MapIcon,
  satellite: Satellite,
  building: Building2,
};

/**
 * Admin-managed Services section supporting both Ruled Drafting-Sheet view and Card Grid view.
 */
export const ServicesSection: React.FC<ServicesSectionProps> = ({
  content,
  onSelectServiceForQuote,
}) => {
  const { isAdmin, cmsPreviewMode, locale, theme } = useApp();
  const mode = isAdmin && cmsPreviewMode === 'draft' ? 'draft' : 'published';

  const [svcCms, setSvcCms] = useState<ServicesCmsConfig>(
    () => getModuleSync('services_cms', mode) || DEFAULT_SERVICES_CMS
  );

  const loadServices = useCallback(
    async (force = false) => {
      const cfg = await fetchControlModule('services_cms', { mode, force });
      if (cfg) setSvcCms(cfg);
    },
    [mode]
  );

  useEffect(() => {
    void loadServices(false);
    return subscribeControlUpdates((k) => {
      if (k === 'services_cms' || k === 'all') {
        void loadServices(true);
      }
    });
  }, [loadServices]);

  const visibleItems = useMemo(() => {
    const raw = (svcCms.items || [])
      .filter((item) => item.visible !== false)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

    return raw.map((item) => {
      if (locale === 'en') return item;
      const defaultMatch = DEFAULT_SERVICES_CMS.items.find((d) => d.id === item.id);
      const localized = content.services.items.find((l) => l.id === item.id);
      if (!localized || !defaultMatch) return item;
      return {
        ...item,
        title: item.title === defaultMatch.title ? localized.title : item.title,
        shortDesc: item.shortDesc === defaultMatch.shortDesc ? localized.shortDesc : item.shortDesc,
        typicalInstrument:
          item.typicalInstrument === defaultMatch.typicalInstrument
            ? localized.typicalInstrument
            : item.typicalInstrument,
        whoNeedsIt: item.whoNeedsIt === defaultMatch.whoNeedsIt ? localized.whoNeedsIt : item.whoNeedsIt,
        whatYouReceive:
          JSON.stringify(item.whatYouReceive) === JSON.stringify(defaultMatch.whatYouReceive)
            ? localized.whatYouReceive
            : item.whatYouReceive,
        whatToKeepReady:
          JSON.stringify(item.whatToKeepReady) === JSON.stringify(defaultMatch.whatToKeepReady)
            ? localized.whatToKeepReady
            : item.whatToKeepReady,
      };
    });
  }, [svcCms.items, locale, content.services.items]);

  const [activeId, setActiveId] = useState<string>(
    () => visibleItems[0]?.id || content.services.items[0]?.id || ''
  );

  useEffect(() => {
    if (visibleItems.length > 0 && !visibleItems.some((s) => s.id === activeId)) {
      setActiveId(visibleItems[0].id);
    }
  }, [visibleItems, activeId]);

  const serviceTexts = useMemo(() => {
    const arr: string[] = [
      svcCms.eyebrow,
      svcCms.title,
      svcCms.subtitle,
      svcCms.ctaLabel,
      'Who needs it',
      'What you receive',
      'What to keep ready',
      'Specification Sheet',
    ];
    visibleItems.forEach((item) => {
      arr.push(item.title, item.shortDesc, item.typicalInstrument, item.whoNeedsIt);
      item.whatYouReceive.forEach((x) => arr.push(x));
      item.whatToKeepReady.forEach((x) => arr.push(x));
    });
    return arr;
  }, [svcCms.ctaLabel, svcCms.eyebrow, svcCms.subtitle, svcCms.title, visibleItems]);
  const tr = useAutoTranslate(serviceTexts);

  if (svcCms.visible === false || visibleItems.length === 0) {
    return null;
  }

  const active = visibleItems.find((s) => s.id === activeId) || visibleItems[0];

  const isDark =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);
  const pal = isDark ? svcCms.darkColors : svcCms.lightColors;

  const eyebrow =
    locale !== 'en' && svcCms.eyebrow === DEFAULT_SERVICES_CMS.eyebrow
      ? content.services.eyebrow
      : svcCms.eyebrow;
  const title =
    locale !== 'en' && svcCms.title === DEFAULT_SERVICES_CMS.title
      ? content.services.title
      : svcCms.title;
  const subtitle =
    locale !== 'en' && svcCms.subtitle === DEFAULT_SERVICES_CMS.subtitle
      ? content.services.subtitle
      : svcCms.subtitle;
  const ctaLabel =
    locale !== 'en' && svcCms.ctaLabel === DEFAULT_SERVICES_CMS.ctaLabel
      ? content.services.ctaLabel
      : svcCms.ctaLabel;

  return (
    <section
      id="services"
      className="relative bg-paper border-t border-gridline py-20 lg:py-28 transition-colors duration-200"
      style={{ backgroundColor: pal?.background || undefined }}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader eyebrow={eyebrow} title={title} subtitle={subtitle} />

        {svcCms.layoutMode === 'cards' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleItems.map((service) => {
              const Icon = SERVICE_ICONS[service.iconKey] || Compass;
              return (
                <article
                  key={service.id}
                  className="rounded-2xl border border-gridline bg-paper-pure shadow-sheet overflow-hidden flex flex-col justify-between transition-colors hover:border-peg"
                >
                  <div>
                    {service.imageUrl ? (
                      <div className="w-full overflow-hidden bg-paper-warm border-b border-gridline">
                        <AdaptiveImage
                          src={service.imageUrl}
                          alt={tr(service.title)}
                          initialAspect="16 / 10"
                          maxHeightPx={240}
                          className="w-full"
                        />
                      </div>
                    ) : null}
                    <div className="p-6 space-y-3">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span
                          className="inline-flex items-center gap-1.5 font-display font-bold uppercase tracking-[0.16em]"
                          style={{ color: pal?.accentColor || undefined }}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          {service.code}
                        </span>
                        <span className="font-medium text-ink-muted truncate">
                          {tr(service.typicalInstrument)}
                        </span>
                      </div>

                      <h3
                        className="font-display text-xl font-bold text-navy leading-snug"
                        style={{ color: pal?.headingColor || undefined }}
                      >
                        {tr(service.title)}
                      </h3>
                      <p
                        className="text-sm text-ink-muted leading-relaxed"
                        style={{ color: pal?.textColor || undefined }}
                      >
                        {tr(service.shortDesc)}
                      </p>

                      {service.whatYouReceive.length > 0 && (
                        <ul className="pt-2 space-y-1.5 border-t border-gridline">
                          {service.whatYouReceive.slice(0, 3).map((item) => (
                            <li key={item} className="text-xs text-ink flex items-start gap-2">
                              <span
                                className="mt-1.5 h-1.5 w-1.5 rounded-full shrink-0"
                                style={{ backgroundColor: pal?.accentColor || '#B47B1B' }}
                              />
                              <span>{tr(item)}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>

                  <div className="px-6 pb-6 pt-2 flex items-center gap-2">
                    <a
                      href={buildWhatsAppLink(
                        BUSINESS_CONFIG.owner.whatsappDigits,
                        `${BUSINESS_CONFIG.whatsappPrefill}[Location] — Service: ${service.title}`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackEvent('whatsapp_tap', `service_${service.id}`)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-gridline px-3 py-2.5 text-xs font-semibold text-navy hover:border-contour transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      WhatsApp
                    </a>
                    <button
                      type="button"
                      onClick={() => onSelectServiceForQuote(service.title)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-peg px-4 py-2.5 text-xs font-semibold text-white hover:bg-peg-hover transition-colors"
                    >
                      {ctaLabel}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 border border-gridline bg-paper-pure shadow-sheet">
            {/* Left: ruled service index */}
            <div className="lg:col-span-5 divide-y divide-gridline border-b lg:border-b-0 lg:border-r border-gridline">
              {visibleItems.map((service) => {
                const isSelected = service.id === active.id;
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
                          {service.code} · {tr(service.typicalInstrument)}
                        </span>
                        <span className="block font-display text-lg font-bold leading-snug">
                          {tr(service.title)}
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
                        {service.imageUrl && (
                          <div className="w-full overflow-hidden rounded-xl border border-gridline bg-paper-warm">
                            <AdaptiveImage
                              src={service.imageUrl}
                              alt={tr(service.title)}
                              initialAspect="16 / 10"
                              maxHeightPx={240}
                              className="w-full"
                            />
                          </div>
                        )}
                        <p className="text-sm text-ink-muted leading-relaxed">{tr(service.shortDesc)}</p>
                        <div>
                          <h4 className="font-display text-xs font-bold uppercase tracking-[0.15em] text-navy mb-1.5 flex items-center gap-1.5">
                            <Users className="w-3.5 h-3.5 text-contour" /> {tr('Who needs it')}
                          </h4>
                          <p className="text-sm text-ink leading-relaxed">{tr(service.whoNeedsIt)}</p>
                        </div>
                        <div>
                          <h4 className="font-display text-xs font-bold uppercase tracking-[0.15em] text-navy mb-2 flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-contour" /> {tr('What you receive')}
                          </h4>
                          <ul className="space-y-1.5">
                            {service.whatYouReceive.map((item) => (
                              <li key={item} className="text-sm text-ink flex items-start gap-2">
                                <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-peg shrink-0" />
                                <span>{tr(item)}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <h4 className="font-display text-xs font-bold uppercase tracking-[0.15em] text-navy mb-2 flex items-center gap-1.5">
                            <ClipboardList className="w-3.5 h-3.5 text-contour" /> {tr('What to keep ready')}
                          </h4>
                          <ul className="space-y-1.5">
                            {service.whatToKeepReady.map((item) => (
                              <li key={item} className="text-sm text-ink-muted flex items-start gap-2">
                                <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-navy/40 shrink-0" />
                                <span>{tr(item)}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                        <button
                          type="button"
                          onClick={() => onSelectServiceForQuote(service.title)}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-peg px-5 py-3 text-sm font-semibold text-white hover:bg-peg-hover transition-colors"
                        >
                          {ctaLabel}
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
                    {(() => {
                      const ActiveIcon = SERVICE_ICONS[active.iconKey] || Compass;
                      return <ActiveIcon className="w-4 h-4" />;
                    })()}
                    <span>{tr('Specification Sheet')} · {active.code}</span>
                  </div>
                  <span className="text-[11px] font-semibold text-navy">
                    {tr(active.typicalInstrument)}
                  </span>
                </div>

                {active.imageUrl && (
                  <div className="mb-5 w-full overflow-hidden rounded-xl border border-gridline bg-paper-warm">
                    <AdaptiveImage
                      src={active.imageUrl}
                      alt={tr(active.title)}
                      initialAspect="16 / 9"
                      maxHeightPx={320}
                      className="w-full"
                    />
                  </div>
                )}

                <h3
                  className="font-display text-3xl font-bold text-navy leading-tight"
                  style={{ color: pal?.headingColor || undefined }}
                >
                  {tr(active.title)}
                </h3>
                <p
                  className="mt-3 text-base text-ink-muted leading-relaxed max-w-2xl"
                  style={{ color: pal?.textColor || undefined }}
                >
                  {tr(active.shortDesc)}
                </p>

                <div className="mt-8 grid grid-cols-1 gap-6 border-t border-navy/10 pt-6">
                  <div>
                    <h4 className="font-display text-xs font-bold uppercase tracking-[0.16em] text-navy mb-2 flex items-center gap-2">
                      <Users className="w-4 h-4 text-contour" /> {tr('Who needs it')}
                    </h4>
                    <p className="text-sm leading-relaxed text-ink">{tr(active.whoNeedsIt)}</p>
                  </div>

                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 pt-2">
                    <div className="bg-paper-pure/90 border border-gridline p-5">
                      <h4 className="font-display text-xs font-bold uppercase tracking-[0.16em] text-navy mb-3 flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-contour" /> {tr('What you receive')}
                      </h4>
                      <ul className="space-y-2.5">
                        {active.whatYouReceive.map((item) => (
                          <li key={item} className="text-sm text-ink flex items-start gap-2.5">
                            <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-peg shrink-0" />
                            <span>{tr(item)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="bg-paper-pure/90 border border-gridline p-5">
                      <h4 className="font-display text-xs font-bold uppercase tracking-[0.16em] text-navy mb-3 flex items-center gap-2">
                        <ClipboardList className="w-4 h-4 text-contour" /> {tr('What to keep ready')}
                      </h4>
                      <ul className="space-y-2.5">
                        {active.whatToKeepReady.map((item) => (
                          <li key={item} className="text-sm text-ink-muted flex items-start gap-2.5">
                            <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-navy/45 shrink-0" />
                            <span>{tr(item)}</span>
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
                    {ctaLabel}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
