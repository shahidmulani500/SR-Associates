import React, { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  Compass,
  ExternalLink,
  Globe2,
  Info,
  Landmark,
  Map as MapIcon,
  Satellite,
  Scale,
} from 'lucide-react';
import {
  DEFAULT_LAND_RESOURCES,
  fetchLandResources,
  subscribeCustomizationUpdates,
  type LandResourceIconKey,
  type LandResourceRecord,
} from '../../lib/siteCustomization';
import {
  DEFAULT_LAND_RESOURCES_CMS,
  fetchControlModule,
  getModuleSync,
  subscribeControlUpdates,
} from '../../lib/websiteControlCentre';
import { useApp } from '../../contexts/AppContext';
import type { LandResourcesCmsConfig } from '../../types/cmsControl';

const ICON_MAP: Record<LandResourceIconKey, React.ComponentType<{ className?: string }>> = {
  landmark: Landmark,
  map: MapIcon,
  building: Building2,
  scale: Scale,
  compass: Compass,
  satellite: Satellite,
  globe: Globe2,
};

export const LandSurveyResourcesSection: React.FC = () => {
  const { isAdmin, cmsPreviewMode, theme } = useApp();
  const mode = isAdmin && cmsPreviewMode === 'draft' ? 'draft' : 'published';

  const [resources, setResources] = useState<LandResourceRecord[]>(DEFAULT_LAND_RESOURCES);
  const [lrc, setLrc] = useState<LandResourcesCmsConfig>(
    () => getModuleSync('land_resources_cms', mode) || DEFAULT_LAND_RESOURCES_CMS
  );
  const [filter, setFilter] = useState<'all' | 'Government Portal' | 'Private Service'>('all');

  const loadResources = useCallback(async (force = false) => {
    const list = await fetchLandResources(false, force);
    setResources(list);
  }, []);

  const loadCms = useCallback(
    async (force = false) => {
      const cfg = await fetchControlModule('land_resources_cms', { mode, force });
      if (cfg) setLrc(cfg);
    },
    [mode]
  );

  useEffect(() => {
    void loadResources(false);
    void loadCms(false);
    const unsub1 = subscribeCustomizationUpdates((key) => {
      if (key === 'land_resources' || key === 'all') {
        void loadResources(true);
      }
      if (key === 'land_resources_cms' || key === 'all') {
        void loadCms(true);
      }
    });
    const unsub2 = subscribeControlUpdates((key) => {
      if (key === 'land_resources_cms' || key === 'all') {
        void loadCms(true);
      }
    });
    return () => {
      unsub1();
      unsub2();
    };
  }, [loadResources, loadCms]);

  if (lrc.visible === false) {
    return null;
  }

  const isDark =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);
  const pal = isDark ? lrc.darkColors : lrc.lightColors;

  const govCount = resources.filter((r) => r.type === 'Government Portal').length;
  const privCount = resources.filter((r) => r.type === 'Private Service').length;
  const visibleResources =
    filter === 'all' ? resources : resources.filter((r) => r.type === filter);

  return (
    <section
      id="land-survey-resources"
      className="bg-white dark:bg-[#05080F] border-t border-[#EAD8C5] dark:border-[#1E2532] py-14 lg:py-16 transition-colors duration-200"
      style={{ backgroundColor: pal?.background || undefined }}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            <p
              className="font-display text-xs font-semibold uppercase tracking-[0.14em] text-[#8C6521] dark:text-[#38BDF8]"
              style={{ color: pal?.accentColor || undefined }}
            >
              {lrc.eyebrow}
            </p>
            <h2
              className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#181411] dark:text-white text-balance"
              style={{ color: pal?.headingColor || undefined }}
            >
              {lrc.title}
            </h2>
            <p
              className="text-sm text-[#5B4B3D] dark:text-[#94A3B8] leading-relaxed"
              style={{ color: pal?.textColor || undefined }}
            >
              {lrc.subtitle}
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filter resources by ownership"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F5EFE6] dark:bg-[#111620] shrink-0"
          >
            {(['all', 'Government Portal', 'Private Service'] as const).map((tab) => {
              const active = filter === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(tab)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#0C121D] dark:bg-[#0E7490] text-white'
                      : 'text-[#5B4B3D] dark:text-[#94A3B8] hover:text-[#181411] dark:hover:text-white'
                  }`}
                >
                  {tab === 'all'
                    ? `All (${resources.length})`
                    : tab === 'Government Portal'
                    ? `Government (${govCount})`
                    : `Private (${privCount})`}
                </button>
              );
            })}
          </div>
        </div>

        {lrc.disclaimer && (
          <div className="flex items-start gap-3 rounded-xl border border-[#EAD8C5] dark:border-[#1E2532] bg-[#FAF6F0] dark:bg-[#0B0E14] px-4 py-3 text-xs text-[#5B4B3D] dark:text-[#CBD5E1] leading-relaxed">
            <Info
              className="w-4 h-4 text-[#8C6521] dark:text-[#38BDF8] shrink-0 mt-0.5"
              style={{ color: pal?.accentColor || undefined }}
            />
            <p style={{ color: pal?.textColor || undefined }}>{lrc.disclaimer}</p>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
          {visibleResources.map((item) => {
            const Icon = ICON_MAP[item.iconKey] || Globe2;
            const isGov = item.type === 'Government Portal';
            return (
              <article
                key={item.id}
                className="flex flex-col justify-between h-full rounded-2xl border border-[#EAD8C5] dark:border-[#1E2532] bg-[#FFFDF9] dark:bg-[#0D131F] p-6 gap-5 hover:border-[#C48A3A] dark:hover:border-[#0E7490] transition-colors"
                style={{ backgroundColor: pal?.cardBg || undefined }}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#F5EFE6] dark:bg-[#111827] text-[#8C6521] dark:text-[#38BDF8]"
                      style={{ color: pal?.accentColor || undefined }}
                    >
                      <Icon className="w-5 h-5" />
                    </span>
                    <span
                      className={`text-[11px] font-semibold ${
                        isGov
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-[#8C6521] dark:text-amber-300'
                      }`}
                    >
                      {item.type}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <h3
                      className="font-display text-base font-bold text-[#181411] dark:text-white leading-snug"
                      style={{ color: pal?.headingColor || undefined }}
                    >
                      {item.name}
                    </h3>
                    <p
                      className="text-xs sm:text-sm text-[#5B4B3D] dark:text-[#94A3B8] leading-relaxed"
                      style={{ color: pal?.textColor || undefined }}
                    >
                      {item.description}
                    </p>
                  </div>

                  {item.availabilityNote && (
                    <p className="text-[11px] text-amber-800 dark:text-amber-300/90 leading-relaxed pt-1">
                      {item.availabilityNote}
                    </p>
                  )}
                </div>

                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0C121D] hover:bg-[#1E293B] dark:bg-[#0E7490] dark:hover:bg-[#0891B2] px-4 py-2.5 text-xs font-semibold text-white transition-colors"
                >
                  <span>Open External Website</span>
                  <ExternalLink className="w-3.5 h-3.5" data-keep-color="true" />
                </a>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
