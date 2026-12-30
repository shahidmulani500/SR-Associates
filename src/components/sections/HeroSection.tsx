import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Layers, Sparkles, Compass } from 'lucide-react';
import type { LocaleBundle } from '../../content';
import { useApp } from '../../contexts/AppContext';

interface HeroSectionProps {
  content: LocaleBundle;
}

export const HeroSection: React.FC<HeroSectionProps> = ({ content }) => {
  const { cmsConfig, locale } = useApp();
  const [activeShowcase, setActiveShowcase] = useState<'ts16' | 'r12i'>('ts16');

  // Preserve multilingual translations when user switches language; otherwise show CMS-configured English hero copy
  const eyebrow = locale === 'en' && cmsConfig.heroEyebrow ? cmsConfig.heroEyebrow : content.site.hero.eyebrow;
  const headline = locale === 'en' && cmsConfig.heroHeadline ? cmsConfig.heroHeadline : content.site.hero.headline;
  const subheadline =
    locale === 'en' && cmsConfig.heroSubheadline ? cmsConfig.heroSubheadline : content.site.hero.subheadline;
  const primaryCta = locale === 'en' && cmsConfig.heroPrimaryCta ? cmsConfig.heroPrimaryCta : content.site.hero.primaryCta;
  const secondaryCta =
    locale === 'en' && cmsConfig.heroSecondaryCta ? cmsConfig.heroSecondaryCta : 'Explore Our Work';
  const metaNote = locale === 'en' && cmsConfig.heroMetaNote ? cmsConfig.heroMetaNote : content.site.hero.metaNote;

  const ts16Src = cmsConfig.heroImage || '/assets/aistudio/ts10_1f19a925.jpg';
  const r12iSrc = cmsConfig.heroSecondaryImage || '/assets/aistudio/rover_0f531264.jpg';

  return (
    <section className="relative overflow-hidden bg-[#000000] border-b border-[#242424]">
      <div className="pointer-events-none absolute inset-0 bg-coord-grid opacity-55" />
      <div
        className="pointer-events-none absolute -top-32 right-0 h-[440px] w-[520px] rounded-full blur-[120px] opacity-25"
        style={{ background: 'radial-gradient(circle, #168BFF 0%, #00C8FF 45%, transparent 75%)' }}
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-22 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        {/* Editorial Left Copy Column */}
        <div className="lg:col-span-6 space-y-6">
          <div className="inline-flex items-center gap-2.5 border-l-2 border-[#168BFF] pl-3">
            <span className="font-display text-[11px] font-semibold uppercase tracking-[0.22em] text-[#00C8FF]">
              {eyebrow}
            </span>
          </div>

          <h1 className="font-display text-4xl sm:text-6xl lg:text-[4rem] font-bold tracking-tight leading-[1.04] text-white">
            {headline}
          </h1>

          <p className="text-base sm:text-lg leading-relaxed text-[#A1A1AA] max-w-xl">
            {subheadline}
          </p>

          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#168BFF] to-[#00C8FF] px-6 py-3.5 text-sm font-semibold text-white shadow-glow hover:opacity-95 transition-opacity"
            >
              {primaryCta}
              <ArrowRight className="w-4 h-4" />
            </Link>

            <a
              href="#work-gallery"
              className="inline-flex items-center gap-2 rounded-lg border border-[#242424] bg-[#0A0A0A] px-6 py-3.5 text-sm font-semibold text-white hover:border-[#168BFF] hover:text-[#00C8FF] transition-colors"
            >
              <Layers className="w-4 h-4 text-[#168BFF]" />
              {secondaryCta}
            </a>

            <Link
              to="/survey-gpt"
              className="inline-flex items-center gap-2 rounded-lg border border-[#242424] bg-[#050505] px-4 py-3.5 text-sm font-medium text-[#A1A1AA] hover:border-[#00C8FF]/60 hover:text-white transition-colors"
            >
              <Sparkles className="w-4 h-4 text-[#00C8FF]" />
              SurveyX AI
            </Link>
          </div>

          <div className="pt-3 border-t border-[#242424]/80 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#A1A1AA]">
            <span className="inline-flex items-center gap-2">
              <Compass className="w-3.5 h-3.5 text-[#168BFF]" />
              {metaNote}
            </span>
          </div>
        </div>

        {/* Right Hardware Showcase Column (Zero Fake Auto-Plot) */}
        <div className="lg:col-span-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-display font-semibold uppercase tracking-[0.18em] text-[#A1A1AA]">
              Field Hardware Showcase
            </span>
            <div className="inline-flex rounded-lg border border-[#242424] bg-[#050505] p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setActiveShowcase('ts16')}
                className={`px-3 py-1.5 rounded-md transition-colors ${
                  activeShowcase === 'ts16'
                    ? 'bg-[#168BFF] text-white'
                    : 'text-[#A1A1AA] hover:text-white'
                }`}
              >
                Leica TS16
              </button>
              <button
                type="button"
                onClick={() => setActiveShowcase('r12i')}
                className={`px-3 py-1.5 rounded-md transition-colors ${
                  activeShowcase === 'r12i'
                    ? 'bg-[#168BFF] text-white'
                    : 'text-[#A1A1AA] hover:text-white'
                }`}
              >
                Trimble R12i
              </button>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-[#242424] bg-[#050505] shadow-instrument group">
            <div className="aspect-[16/10] w-full bg-[#000000] overflow-hidden">
              <img
                src={activeShowcase === 'ts16' ? ts16Src : r12iSrc}
                alt={
                  activeShowcase === 'ts16'
                    ? 'Leica Total Station 16 optical surveying instrument'
                    : 'Trimble GPS R12i GNSS/RTK surveying receiver'
                }
                className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.03]"
              />
            </div>

            <div className="border-t border-[#242424] bg-[#0A0A0A]/95 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-display text-sm font-bold text-white">
                  {activeShowcase === 'ts16' ? 'Leica Total Station 16 Class' : 'Trimble GPS R12i GNSS / RTK'}
                </p>
                <p className="text-xs text-[#A1A1AA]">
                  {activeShowcase === 'ts16'
                    ? 'Optical EDM & prism traversing for urban boundaries, structures & layout marking'
                    : 'Tilt-compensated multi-constellation GNSS for agricultural & contour control'}
                </p>
              </div>
              <Link
                to="/instrument-lab"
                className="inline-flex items-center gap-1.5 rounded-md border border-[#242424] bg-[#111111] px-3 py-1.5 text-xs font-semibold text-[#00C8FF] hover:border-[#168BFF] transition-colors shrink-0"
              >
                Instrument Lab
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
