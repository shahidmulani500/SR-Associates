import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Layers, Sparkles, Compass } from 'lucide-react';
import type { LocaleBundle } from '../../content';
import { useApp } from '../../contexts/AppContext';
import { EquipmentShowcaseSection } from './EquipmentShowcaseSection';

interface HeroSectionProps {
  content: LocaleBundle;
}

export const HeroSection: React.FC<HeroSectionProps> = ({ content }) => {
  const { cmsConfig, locale } = useApp();

  const eyebrow = locale === 'en' && cmsConfig.heroEyebrow ? cmsConfig.heroEyebrow : content.site.hero.eyebrow;
  const headline = locale === 'en' && cmsConfig.heroHeadline ? cmsConfig.heroHeadline : content.site.hero.headline;
  const subheadline =
    locale === 'en' && cmsConfig.heroSubheadline ? cmsConfig.heroSubheadline : content.site.hero.subheadline;
  const primaryCta = locale === 'en' && cmsConfig.heroPrimaryCta ? cmsConfig.heroPrimaryCta : content.site.hero.primaryCta;
  const secondaryCta =
    locale === 'en' && cmsConfig.heroSecondaryCta ? cmsConfig.heroSecondaryCta : 'Explore Our Work';
  const metaNote = locale === 'en' && cmsConfig.heroMetaNote ? cmsConfig.heroMetaNote : content.site.hero.metaNote;

  return (
    <section className="relative overflow-hidden bg-[#FFF9F2] dark:bg-[#000000] border-b border-[#EAD8C5] dark:border-[#242424] transition-colors duration-200">
      <div className="pointer-events-none absolute inset-0 bg-coord-grid opacity-40 dark:opacity-50" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 right-0 h-[420px] w-[500px] rounded-full blur-[120px] opacity-15 dark:opacity-20"
        style={{ background: 'radial-gradient(circle, var(--accent-secondary) 0%, var(--accent-peg) 55%, transparent 75%)' }}
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 sm:py-12 lg:py-14 space-y-10">
        {/* Clean Editorial Header Block */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-3xl space-y-4">
            <p className="font-display text-[11px] font-bold uppercase tracking-[0.2em] text-[#B47B1B] dark:text-[#00C8FF]">
              {eyebrow}
            </p>

            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight leading-[1.08] text-[#181411] dark:text-white text-balance">
              {headline}
            </h1>

            <p className="text-sm sm:text-base leading-relaxed text-[#6E5A49] dark:text-[#A1A1AA] max-w-2xl">
              {subheadline}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5 shrink-0">
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-gradient-to-r dark:from-[#168BFF] dark:to-[#00C8FF] dark:hover:opacity-95 px-5 py-3 text-xs sm:text-sm font-semibold text-white shadow-md transition-all"
            >
              {primaryCta}
              <ArrowRight className="w-4 h-4 text-[#D49B2A] dark:text-white" />
            </Link>

            <Link
              to="/gallery"
              className="inline-flex items-center gap-2 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] px-5 py-3 text-xs sm:text-sm font-semibold text-[#181411] dark:text-white hover:border-[#D49B2A] dark:hover:border-[#168BFF] transition-colors"
            >
              <Layers className="w-4 h-4 text-[#B47B1B] dark:text-[#168BFF]" />
              {secondaryCta}
            </Link>

            <Link
              to="/survey-gpt"
              className="inline-flex items-center gap-2 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FDF1E6] dark:bg-[#050505] px-4 py-3 text-xs sm:text-sm font-semibold text-[#181411] dark:text-[#A1A1AA] hover:border-[#D49B2A] dark:hover:border-[#168BFF] transition-colors"
            >
              <Sparkles className="w-4 h-4 text-violet-600 dark:text-[#00C8FF]" />
              SurveyX AI
            </Link>
          </div>
        </div>

        {/* Real Equipment Showcase (ONLY Leica Total Station & Trimble GPS — 7 genuine photos each with vertical slider) */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EAD8C5] dark:border-[#242424] pt-5">
            <div className="flex items-center gap-2 text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
              <Compass className="w-4 h-4 text-[#B47B1B] dark:text-[#168BFF] shrink-0" />
              <span className="font-display font-bold text-[#181411] dark:text-white">
                Primary Survey Equipment
              </span>
              <span aria-hidden="true">·</span>
              <span>Leica Total Station &amp; Trimble GPS / GNSS</span>
            </div>
            <p className="text-[11px] text-[#8E7763] dark:text-[#A1A1AA]">{metaNote}</p>
          </div>

          <EquipmentShowcaseSection />
        </div>
      </div>
    </section>
  );
};
