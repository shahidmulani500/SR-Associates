import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SectionHeader } from '../ui/SectionHeader';
import { Hero2DFallback } from './Hero2DFallback';
import { WebGLErrorBoundary } from '../three/WebGLErrorBoundary';
import { isWebGLAvailable, prefersReducedMotion } from '../../lib/webgl';
import type { LocaleBundle } from '../../content';

gsap.registerPlugin(ScrollTrigger);

const JourneyCanvasInner = lazy(() => import('../three/JourneyCanvasInner'));

interface JourneySectionProps {
  content: LocaleBundle;
}

export const JourneySection: React.FC<JourneySectionProps> = ({ content }) => {
  const sectionRef = useRef<HTMLElement>(null);
  const stepRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [canRender3D, setCanRender3D] = useState(false);

  const steps = content.journey.steps;
  const activeStep = steps[activeIndex];

  useEffect(() => {
    setCanRender3D(isWebGLAvailable() && !prefersReducedMotion());
  }, []);

  useEffect(() => {
    const ctx = gsap.context(() => {
      stepRefs.current.forEach((el, idx) => {
        if (!el) return;
        ScrollTrigger.create({
          trigger: el,
          start: 'top 58%',
          end: 'bottom 42%',
          onEnter: () => setActiveIndex(idx),
          onEnterBack: () => setActiveIndex(idx),
        });
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  const selectStep = (idx: number) => {
    setActiveIndex(idx);
    const el = stepRefs.current[idx];
    if (el) {
      el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
    }
  };

  return (
    <section
      id="journey"
      ref={sectionRef}
      className="relative bg-paper-pure border-b border-gridline py-20 lg:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader
          eyebrow={content.journey.eyebrow}
          title={content.journey.title}
          subtitle={content.journey.subtitle}
        />

        {/* Quick step jumper strip */}
        <div className="mb-8 flex items-center gap-2 overflow-x-auto pb-2" role="tablist" aria-label="Survey steps">
          {steps.map((s, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => selectStep(idx)}
                className={`shrink-0 inline-flex items-center gap-2 rounded-md border px-3.5 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-navy bg-navy text-paper'
                    : 'border-gridline bg-paper text-ink-muted hover:border-navy hover:text-navy'
                }`}
              >
                <span className={`tabular-nums ${active ? 'text-peg' : 'text-contour'}`}>
                  {s.number}
                </span>
                <span>{s.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Sticky 3D viewport + scrolling plain-language captions */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Sticky 3D Stage */}
          <div className="lg:col-span-7 lg:sticky lg:top-24 z-10">
            <div className="relative h-[280px] sm:h-[380px] lg:h-[460px] rounded-lg overflow-hidden border border-gridline shadow-sheet canvas-scroll-safe">
              {canRender3D ? (
                <WebGLErrorBoundary
                  fallback={<Hero2DFallback mode={activeStep.cadBlend >= 0.6 ? 'cad' : 'field'} />}
                >
                  <Suspense
                    fallback={<Hero2DFallback mode={activeStep.cadBlend >= 0.6 ? 'cad' : 'field'} />}
                  >
                    <JourneyCanvasInner step={activeStep} />
                  </Suspense>
                </WebGLErrorBoundary>
              ) : (
                <Hero2DFallback mode={activeStep.cadBlend >= 0.6 ? 'cad' : 'field'} />
              )}

              {/* Step overlay HUD */}
              <div className="pointer-events-none absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                <span className="rounded-sm bg-navy/90 text-paper px-3 py-1.5 font-display text-xs font-bold tracking-wider uppercase tabular-nums backdrop-blur-sm">
                  Step {activeStep.number} / 06 · {activeStep.shortLabel}
                </span>
                <span className="rounded-sm bg-peg text-white px-2.5 py-1 text-[11px] font-semibold">
                  {activeStep.instrumentTag}
                </span>
              </div>

              {/* Progress rail */}
              <div className="pointer-events-none absolute bottom-0 inset-x-0 h-1.5 bg-navy/20">
                <div
                  className="h-full bg-peg transition-all duration-500"
                  style={{ width: `${((activeIndex + 1) / steps.length) * 100}%` }}
                />
              </div>
            </div>
          </div>

          {/* Scrolling Step Narrative */}
          <div className="lg:col-span-5 space-y-5 lg:space-y-24 lg:py-10">
            {steps.map((step, idx) => {
              const active = idx === activeIndex;
              return (
                <div
                  key={step.id}
                  ref={(el) => {
                    stepRefs.current[idx] = el;
                  }}
                  onClick={() => setActiveIndex(idx)}
                  className={`cursor-pointer border-l-4 pl-5 pr-4 py-5 transition-all duration-300 ${
                    active
                      ? 'border-peg bg-paper shadow-sheet'
                      : 'border-gridline bg-transparent opacity-75 hover:opacity-100'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="font-display text-xs font-bold uppercase tracking-[0.18em] text-peg tabular-nums">
                      Step {step.number}
                    </span>
                    <span className="text-[11px] font-medium text-contour">{step.instrumentTag}</span>
                  </div>
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-navy leading-snug">
                    {step.title}
                  </h3>
                  <p className="mt-2.5 text-sm sm:text-base font-medium text-ink leading-relaxed">
                    {step.caption}
                  </p>
                  <p className="mt-2 text-sm text-ink-muted leading-relaxed">{step.detail}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
