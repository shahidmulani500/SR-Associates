import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Box, Loader2 } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { AdaptiveImage } from '../ui/AdaptiveImage';
import { useAutoTranslate } from '../../lib/autoTranslate';
import {
  DEFAULT_EQUIPMENT_CMS,
  fetchControlModule,
  getModuleSync,
  subscribeControlUpdates,
} from '../../lib/websiteControlCentre';
import type { EquipmentCmsConfig } from '../../types/cmsControl';

const Hardware3DShowcaseSection = lazy(() =>
  import('./Hardware3DShowcaseSection').then((m) => ({ default: m.Hardware3DShowcaseSection }))
);

/**
 * Calibrated Field Equipment Showcase (zero WebGL contexts mounted until user clicks "Open 3D Lab").
 * Fully controllable from Admin Dashboard → Website Control Centre → Equipment.
 */
export const CalibratedEquipmentStrip: React.FC = () => {
  const { isAdmin, cmsPreviewMode } = useApp();
  const mode = isAdmin && cmsPreviewMode === 'draft' ? 'draft' : 'published';
  const [eqCms, setEqCms] = useState<EquipmentCmsConfig>(
    () => getModuleSync('equipment_cms', mode) || DEFAULT_EQUIPMENT_CMS
  );
  const [show3DLab, setShow3DLab] = useState(false);

  useEffect(() => {
    void fetchControlModule('equipment_cms', { mode }).then(setEqCms);
    return subscribeControlUpdates((k) => {
      if (k === 'equipment_cms' || k === 'all') {
        void fetchControlModule('equipment_cms', { mode, force: true }).then(setEqCms);
      }
    });
  }, [mode]);

  const cards = [...(eqCms.instruments || DEFAULT_EQUIPMENT_CMS.instruments)]
    .filter((c) => c.visibleOnStrip !== false)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const equipTexts = [
    eqCms.stripEyebrow || 'Surveying Instrumentation',
    eqCms.stripTitle || 'Calibrated Field Equipment',
    eqCms.stripSubtitle || '',
    'Open Interactive 3D',
    'Hide 3D Viewer',
    'Full Instrument Lab',
    ...cards.flatMap((c) => [
      c.stripCategory,
      c.stripTitle,
      c.stripDescription,
      c.stripCtaLabel || 'Explore Equipment',
    ]),
  ];
  const tr = useAutoTranslate(equipTexts);

  if (eqCms.stripVisible === false || cards.length === 0) {
    return null;
  }

  return (
    <section
      id="equipment-showcase"
      className="bg-[#FAF6F0] dark:bg-[#080C14] border-b border-[#EAD8C5] dark:border-[#1E2532] py-16 lg:py-22 transition-colors duration-200"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2.5">
            <p className="font-display text-xs font-semibold uppercase tracking-[0.16em] text-[#8C6521] dark:text-[#38BDF8]">
              {tr(eqCms.stripEyebrow || 'Surveying Instrumentation')}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#181411] dark:text-white text-balance">
              {tr(eqCms.stripTitle || 'Calibrated Field Equipment')}
            </h2>
            <p className="text-sm sm:text-base text-[#5B4B3D] dark:text-[#94A3B8] leading-relaxed">
              {tr(eqCms.stripSubtitle)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShow3DLab((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#1E293B] bg-white dark:bg-[#0E1522] px-4 py-2 text-xs font-semibold text-[#181411] dark:text-white hover:border-[#C48A3A] dark:hover:border-[#38BDF8] transition-colors whitespace-nowrap"
            >
              <Box className="w-3.5 h-3.5 text-[#8C6521] dark:text-[#38BDF8]" />
              <span>{tr(show3DLab ? 'Hide 3D Viewer' : 'Open Interactive 3D')}</span>
            </button>
            <Link
              to="/instrument-lab"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8C6521] dark:text-[#38BDF8] hover:underline whitespace-nowrap"
            >
              <span>{tr('Full Instrument Lab')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {cards.map((card) => {
            const isLeica = card.id === 'leica';
            const displayTitle =
              isLeica && (/total station/i.test(card.stripTitle || '') || /ts16/i.test(card.stripTitle || ''))
                ? 'Leica TS10'
                : card.stripTitle;
            return (
              <article
                key={card.id}
                className={`group flex flex-col justify-between rounded-2xl border overflow-hidden transition-colors ${
                  isLeica
                    ? 'border-[#B91C1C]/45 dark:border-[#EF4444]/40 bg-[#FFF8F8] dark:bg-[#140B0C] hover:border-[#B91C1C] dark:hover:border-[#EF4444]'
                    : 'border-[#EAD8C5] dark:border-[#1E2532] bg-white dark:bg-[#0D131F] hover:border-[#C48A3A] dark:hover:border-[#0E7490]'
                }`}
              >
                <div
                  className={`w-full overflow-hidden flex items-center justify-center ${
                    isLeica ? 'bg-[#FDECEC] dark:bg-[#1A0D0E]' : 'bg-[#FAF6F0] dark:bg-[#0A0F1D]'
                  }`}
                >
                  <AdaptiveImage
                    src={card.stripImage}
                    alt={tr(displayTitle)}
                    initialAspect="4 / 3"
                    maxHeightPx={290}
                    imgClassName="transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                  />
                </div>

                <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <p
                      className={`text-[11px] font-semibold uppercase tracking-wider ${
                        isLeica ? 'text-[#B91C1C] dark:text-[#F87171]' : 'text-[#8C6521] dark:text-[#38BDF8]'
                      }`}
                    >
                      {tr(card.stripCategory)}
                    </p>
                    <h3 className="font-display text-xl font-bold text-[#181411] dark:text-white">
                      {tr(displayTitle)}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#5B4B3D] dark:text-[#94A3B8] leading-relaxed">
                      {tr(card.stripDescription)}
                    </p>
                  </div>

                  <Link
                    to="/instrument-lab"
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold hover:underline ${
                      isLeica ? 'text-[#B91C1C] dark:text-[#F87171]' : 'text-[#8C6521] dark:text-[#38BDF8]'
                    }`}
                  >
                    <span>{tr(card.stripCtaLabel || 'Explore Equipment')}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>

        {/* On-Demand Interactive 3D Viewer (mounts WebGL ONLY after click) */}
        {show3DLab && (
          <div className="pt-2">
            <Suspense
              fallback={
                <div className="h-64 rounded-2xl border border-[#EAD8C5] dark:border-[#1E2532] flex items-center justify-center gap-2 text-xs text-[#5B4B3D] dark:text-[#94A3B8]">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Loading interactive 3D viewer…</span>
                </div>
              }
            >
              <Hardware3DShowcaseSection />
            </Suspense>
          </div>
        )}
      </div>
    </section>
  );
};
