import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Layers, Sparkles, Compass } from 'lucide-react';
import type { LocaleBundle } from '../../content';
import { useApp } from '../../contexts/AppContext';
import { Hardware3DShowcaseSection } from './Hardware3DShowcaseSection';

interface HeroSectionProps {
  content: LocaleBundle;
}

export const HeroSection: React.FC<HeroSectionProps> = ({ content }) => {
  const { cmsConfig, locale } = useApp();

  // Preserve multilingual translations when user switches language; otherwise show CMS-configured English hero copy
  const eyebrow = locale === 'en' && cmsConfig.heroEyebrow ? cmsConfig.heroEyebrow : content.site.hero.eyebrow;
  const headline = locale === 'en' && cmsConfig.heroHeadline ? cmsConfig.heroHeadline : content.site.hero.headline;
  const subheadline =
    locale === 'en' && cmsConfig.heroSubheadline ? cmsConfig.heroSubheadline : content.site.hero.subheadline;
  const primaryCta = locale === 'en' && cmsConfig.heroPrimaryCta ? cmsConfig.heroPrimaryCta : content.site.hero.primaryCta;
  const secondaryCta =
    locale === 'en' && cmsConfig.heroSecondaryCta ? cmsConfig.heroSecondaryCta : 'Explore Our Work';
  const metaNote = locale === 'en' && cmsConfig.heroMetaNote ? cmsConfig.heroMetaNote : content.site.hero.metaNote;

  return (
    <section className="relative overflow-hidden bg-white dark:bg-[#000000] border-b border-slate-200 dark:border-[#242424] transition-colors duration-200">
      <div className="pointer-events-none absolute inset-0 bg-coord-grid opacity-30 dark:opacity-55" />
      <div
        className="pointer-events-none absolute -top-32 right-0 h-[440px] w-[520px] rounded-full blur-[120px] opacity-15 dark:opacity-25"
        style={{ background: 'radial-gradient(circle, #168BFF 0%, #00C8FF 45%, transparent 75%)' }}
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* Editorial Left Copy Column */}
        <div className="lg:col-span-5 space-y-5">
          <div className="inline-flex items-center gap-2.5 border-l-2 border-[#168BFF] pl-3">
            <span className="font-display text-[11px] font-semibold uppercase tracking-[0.22em] text-[#168BFF] dark:text-[#00C8FF]">
              {eyebrow}
            </span>
          </div>

          <h1 className="font-display text-3xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-tight leading-[1.08] text-slate-900 dark:text-white">
            {headline}
          </h1>

          <p className="text-sm sm:text-base leading-relaxed text-slate-600 dark:text-[#A1A1AA] max-w-xl">
            {subheadline}
          </p>

          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#168BFF] to-[#00C8FF] px-5 py-3 text-xs sm:text-sm font-semibold text-white shadow-md hover:opacity-95 transition-opacity"
            >
              {primaryCta}
              <ArrowRight className="w-4 h-4" />
            </Link>

            <Link
              to="/gallery"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#0A0A0A] px-5 py-3 text-xs sm:text-sm font-semibold text-slate-800 dark:text-white hover:border-[#168BFF] hover:text-[#168BFF] dark:hover:text-[#00C8FF] transition-colors"
            >
              <Layers className="w-4 h-4 text-[#168BFF]" />
              {secondaryCta}
            </Link>

            <Link
              to="/survey-gpt"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#050505] px-4 py-3 text-xs sm:text-sm font-medium text-slate-600 dark:text-[#A1A1AA] hover:border-[#168BFF] hover:text-[#168BFF] dark:hover:text-white transition-colors"
            >
              <Sparkles className="w-4 h-4 text-[#168BFF] dark:text-[#00C8FF]" />
              SurveyX AI
            </Link>
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-[#242424]/80 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500 dark:text-[#A1A1AA]">
            <span className="inline-flex items-center gap-2">
              <Compass className="w-3.5 h-3.5 text-[#168BFF]" />
              {metaNote}
            </span>
          </div>
        </div>

        {/* Right Interactive 3D Hardware Showcase Column */}
        <div className="lg:col-span-7">
          <Hardware3DShowcaseSection compact={true} />
        </div>
      </div>
    </section>
  );
};
