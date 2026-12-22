import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Compass, Move3d, Lock } from 'lucide-react';
import { ContourOverlay } from '../ui/ContourOverlay';
import { Hero2DFallback } from './Hero2DFallback';
import { WebGLErrorBoundary } from '../three/WebGLErrorBoundary';
import { detectQualityTier, isWebGLAvailable, prefersReducedMotion } from '../../lib/webgl';
import type { LocaleBundle } from '../../content';

const HeroCanvasInner = lazy(() => import('../three/HeroCanvasInner'));

interface HeroSectionProps {
  content: LocaleBundle;
}

export const HeroSection: React.FC<HeroSectionProps> = ({ content }) => {
  const [mode, setMode] = useState<'field' | 'cad'>('field');
  const [interactive, setInteractive] = useState(false);
  const [canRender3D, setCanRender3D] = useState(false);

  useEffect(() => {
    setCanRender3D(isWebGLAvailable() && !prefersReducedMotion() && detectQualityTier() !== 'low');
  }, []);

  return (
    <section className="relative overflow-hidden bg-coord-grid border-b border-gridline">
      <ContourOverlay className="absolute inset-0 w-full h-full" opacity={0.14} />
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* Left copy column */}
        <div className="lg:col-span-5 order-1">
          <p className="inline-flex items-center gap-2 font-display text-xs font-semibold uppercase tracking-[0.2em] text-contour mb-4">
            <span className="h-2 w-2 rounded-full bg-peg" aria-hidden="true" />
            {content.site.hero.eyebrow}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.3rem] font-bold tracking-tight leading-[1.06] text-navy">
            {content.site.hero.headline}
          </h1>
          <p className="mt-5 text-base sm:text-lg leading-relaxed text-ink-muted max-w-xl">
            {content.site.hero.subheadline}
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 rounded-md bg-peg px-6 py-3.5 text-sm font-semibold text-white hover:bg-peg-hover transition-colors"
            >
              {content.site.hero.primaryCta}
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/how-we-survey"
              className="inline-flex items-center gap-2 rounded-md border border-navy bg-paper-pure px-6 py-3.5 text-sm font-semibold text-navy hover:bg-navy hover:text-paper transition-colors"
            >
              <Compass className="w-4 h-4" />
              {content.site.hero.secondaryCta}
            </Link>
          </div>

          <p className="mt-6 text-xs text-ink-subtle tabular-nums">
            {content.site.hero.metaNote}
          </p>
        </div>

        {/* Right 3D plot stage */}
        <div className="lg:col-span-7 order-2 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-display font-semibold uppercase tracking-[0.16em] text-ink-subtle">
              {canRender3D ? '3D Survey Plot · Self-Drawing Boundary' : '2D Survey Schematic (Fallback)'}
            </span>

            <div className="flex items-center gap-2">
              {canRender3D && (
                <button
                  type="button"
                  onClick={() => setInteractive((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    interactive
                      ? 'border-peg bg-peg text-white'
                      : 'border-gridline bg-paper-pure text-navy hover:border-navy'
                  }`}
                  title="Toggle 3D drag/zoom so mobile scrolling is never trapped"
                >
                  {interactive ? <Move3d className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                  {interactive ? 'Orbit On' : 'Unlock 3D'}
                </button>
              )}

              <div className="inline-flex rounded-md border border-gridline bg-paper-pure p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setMode('field')}
                  className={`px-3 py-1 rounded-sm transition-colors ${
                    mode === 'field' ? 'bg-contour text-white' : 'text-ink-muted hover:text-navy'
                  }`}
                >
                  {content.site.hero.modeField}
                </button>
                <button
                  type="button"
                  onClick={() => setMode('cad')}
                  className={`px-3 py-1 rounded-sm transition-colors ${
                    mode === 'cad' ? 'bg-navy text-paper' : 'text-ink-muted hover:text-navy'
                  }`}
                >
                  {content.site.hero.modeCad}
                </button>
              </div>
            </div>
          </div>

          <div
            className={`relative w-full h-[320px] sm:h-[400px] lg:h-[460px] rounded-lg overflow-hidden border shadow-sheet ${
              mode === 'cad' ? 'border-gridline-dark bg-navy' : 'border-gridline bg-[#E4ECE5]'
            } ${interactive ? 'canvas-interactive' : 'canvas-scroll-safe'}`}
          >
            {canRender3D ? (
              <WebGLErrorBoundary fallback={<Hero2DFallback mode={mode} />}>
                <Suspense fallback={<Hero2DFallback mode={mode} />}>
                  <HeroCanvasInner mode={mode} interactive={interactive} />
                </Suspense>
              </WebGLErrorBoundary>
            ) : (
              <Hero2DFallback mode={mode} />
            )}

            {/* Corner HUD readout */}
            <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-2 text-[11px] font-medium">
              <span className="rounded-sm bg-navy/85 text-paper px-2.5 py-1 backdrop-blur-sm tabular-nums">
                STN-01 · Total Station Setup
              </span>
              <span className="rounded-sm bg-peg/95 text-white px-2.5 py-1">
                {mode === 'cad' ? 'CAD Plan View' : 'Field Terrain View'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
