import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Layers, Sparkles, Compass } from 'lucide-react';
import type { LocaleBundle } from '../../content';
import { useApp } from '../../contexts/AppContext';
import {
  DEFAULT_HERO_INTRO_CMS,
  fetchControlModule,
  getModuleSync,
  subscribeControlUpdates,
} from '../../lib/websiteControlCentre';
import type { HeroCmsConfig } from '../../types/cmsControl';
import { EquipmentShowcaseSection } from './EquipmentShowcaseSection';

interface HeroSectionProps {
  content: LocaleBundle;
}

export const HeroSection: React.FC<HeroSectionProps> = ({ content }) => {
  const { cmsConfig, locale, isAdmin, cmsPreviewMode, theme } = useApp();
  const mode = isAdmin && cmsPreviewMode === 'draft' ? 'draft' : 'published';
  const [heroCfg, setHeroCfg] = useState<HeroCmsConfig>(
    () => getModuleSync('hero_intro', mode).hero || DEFAULT_HERO_INTRO_CMS.hero
  );

  const loadHero = useCallback(async () => {
    const cfg = await fetchControlModule('hero_intro', { mode });
    if (cfg?.hero) setHeroCfg(cfg.hero);
  }, [mode]);

  useEffect(() => {
    void loadHero();
    return subscribeControlUpdates((k) => {
      if (k === 'hero_intro' || k === 'all') {
        void fetchControlModule('hero_intro', { mode, force: true }).then((cfg) => {
          if (cfg?.hero) setHeroCfg(cfg.hero);
        });
      }
    });
  }, [loadHero, mode]);

  if (heroCfg.visible === false) {
    return null;
  }

  const isEn = locale === 'en';
  const eyebrow =
    heroCfg.eyebrow !== DEFAULT_HERO_INTRO_CMS.hero.eyebrow
      ? heroCfg.eyebrow
      : isEn && cmsConfig.heroEyebrow
      ? cmsConfig.heroEyebrow
      : isEn
      ? heroCfg.eyebrow
      : content.site.hero.eyebrow;

  const headline =
    heroCfg.headline !== DEFAULT_HERO_INTRO_CMS.hero.headline
      ? heroCfg.headline
      : isEn && cmsConfig.heroHeadline
      ? cmsConfig.heroHeadline
      : isEn
      ? heroCfg.headline
      : content.site.hero.headline;

  const subheadline =
    heroCfg.subheadline !== DEFAULT_HERO_INTRO_CMS.hero.subheadline
      ? heroCfg.subheadline
      : isEn && cmsConfig.heroSubheadline
      ? cmsConfig.heroSubheadline
      : isEn
      ? heroCfg.subheadline
      : content.site.hero.subheadline;

  const primaryCta =
    heroCfg.primaryCtaLabel !== DEFAULT_HERO_INTRO_CMS.hero.primaryCtaLabel
      ? heroCfg.primaryCtaLabel
      : isEn && cmsConfig.heroPrimaryCta
      ? cmsConfig.heroPrimaryCta
      : isEn
      ? heroCfg.primaryCtaLabel
      : content.site.hero.primaryCta;

  const secondaryCta =
    heroCfg.secondaryCtaLabel !== DEFAULT_HERO_INTRO_CMS.hero.secondaryCtaLabel
      ? heroCfg.secondaryCtaLabel
      : isEn && cmsConfig.heroSecondaryCta
      ? cmsConfig.heroSecondaryCta
      : heroCfg.secondaryCtaLabel || 'Explore Our Work';

  const metaNote =
    heroCfg.metaNote !== DEFAULT_HERO_INTRO_CMS.hero.metaNote
      ? heroCfg.metaNote
      : isEn && cmsConfig.heroMetaNote
      ? cmsConfig.heroMetaNote
      : isEn
      ? heroCfg.metaNote
      : content.site.hero.metaNote;

  const isDark =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  const pal = isDark ? heroCfg.darkColors : heroCfg.lightColors;
  const centered = heroCfg.alignment === 'center';
  const animClass =
    heroCfg.animationStyle === 'fade-up'
      ? 'sr-enter-fade-up'
      : heroCfg.animationStyle === 'scale-in'
      ? 'sr-enter-scale-in'
      : '';

  return (
    <section
      className="relative overflow-hidden border-b border-[#EAD8C5] dark:border-[#242424] transition-colors duration-200"
      style={{ backgroundColor: pal?.background }}
    >
      {heroCfg.backgroundImageUrl && (
        <>
          <img
            src={heroCfg.backgroundImageUrl}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundColor: pal?.background || (isDark ? '#000000' : '#FFF9F2'),
              opacity: Math.max(0.15, Math.min(0.96, heroCfg.backgroundOverlayOpacity ?? 0.72)),
            }}
          />
        </>
      )}

      <div className="pointer-events-none absolute inset-0 bg-coord-grid opacity-40 dark:opacity-50" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 right-0 h-[420px] w-[500px] rounded-full blur-[120px] opacity-15 dark:opacity-20"
        style={{ background: 'radial-gradient(circle, var(--accent-secondary) 0%, var(--accent-peg) 55%, transparent 75%)' }}
      />

      <div className={`relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 sm:py-12 lg:py-14 space-y-10 ${animClass}`}>
        <div
          className={`flex flex-col gap-6 ${
            centered ? 'items-center text-center' : 'lg:flex-row lg:items-end justify-between'
          }`}
        >
          <div className={`max-w-3xl space-y-4 ${centered ? 'mx-auto' : ''}`}>
            <p
              className="font-display text-[11px] font-bold uppercase tracking-[0.2em]"
              style={{ color: pal?.eyebrowColor }}
            >
              {eyebrow}
            </p>

            <h1
              className="font-display text-3xl sm:text-5xl font-bold tracking-tight leading-[1.08] text-balance"
              style={{ color: pal?.headingColor }}
            >
              {headline}
            </h1>

            <p
              className={`text-sm sm:text-base leading-relaxed max-w-2xl ${centered ? 'mx-auto' : ''}`}
              style={{ color: pal?.textColor }}
            >
              {subheadline}
            </p>
          </div>

          <div className={`flex flex-wrap gap-2.5 shrink-0 ${centered ? 'justify-center' : ''}`}>
            <Link
              to={heroCfg.primaryCtaLink || '/contact'}
              style={
                heroCfg.primaryCtaBg
                  ? {
                      backgroundColor: heroCfg.primaryCtaBg,
                      color: heroCfg.primaryCtaText || '#FFFFFF',
                    }
                  : undefined
              }
              className="inline-flex items-center gap-2 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-gradient-to-r dark:from-[#168BFF] dark:to-[#00C8FF] dark:hover:opacity-95 px-5 py-3 text-xs sm:text-sm font-semibold text-white shadow-md transition-all"
            >
              {primaryCta}
              <ArrowRight className="w-4 h-4 text-[#D49B2A] dark:text-white" />
            </Link>

            <Link
              to={heroCfg.secondaryCtaLink || '/gallery'}
              className="inline-flex items-center gap-2 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] px-5 py-3 text-xs sm:text-sm font-semibold text-[#181411] dark:text-white hover:border-[#D49B2A] dark:hover:border-[#168BFF] transition-colors"
            >
              <Layers className="w-4 h-4 text-[#B47B1B] dark:text-[#168BFF]" />
              {secondaryCta}
            </Link>

            {heroCfg.showAiCta !== false && (
              <Link
                to="/survey-gpt"
                className="inline-flex items-center gap-2 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FDF1E6] dark:bg-[#050505] px-4 py-3 text-xs sm:text-sm font-semibold text-[#181411] dark:text-[#A1A1AA] hover:border-[#D49B2A] dark:hover:border-[#168BFF] transition-colors"
              >
                <Sparkles className="w-4 h-4 text-violet-600 dark:text-[#00C8FF]" />
                {heroCfg.aiCtaLabel || 'SurveyX AI'}
              </Link>
            )}
          </div>
        </div>

        {/* Real Equipment Showcase */}
        {heroCfg.showEquipmentShowcase !== false && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EAD8C5] dark:border-[#242424] pt-5">
              <div className="flex items-center gap-2 text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
                <Compass className="w-4 h-4 text-[#B47B1B] dark:text-[#168BFF] shrink-0" />
                <span className="font-display font-bold text-[#181411] dark:text-white">
                  {heroCfg.equipmentHeaderLabel || 'Primary Survey Equipment'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{heroCfg.equipmentHeaderSub || 'Leica Total Station & Trimble GPS / GNSS'}</span>
              </div>
              <p className="text-[11px] text-[#8E7763] dark:text-[#A1A1AA]">{metaNote}</p>
            </div>

            <EquipmentShowcaseSection />
          </div>
        )}
      </div>
    </section>
  );
};
