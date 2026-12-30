import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Lock, Move3d, FlaskConical } from 'lucide-react';
import { SectionHeader } from '../ui/SectionHeader';
import { TotalStationSim } from '../simulations/TotalStationSim';
import { GnssRtkSim } from '../simulations/GnssRtkSim';
import { AutoLevelSim } from '../simulations/AutoLevelSim';
import { WebGLErrorBoundary } from '../three/WebGLErrorBoundary';
import { isWebGLAvailable } from '../../lib/webgl';
import type { LocaleBundle } from '../../content';
import type { InstrumentId } from '../../content/locales/en/instruments';

const InstrumentCanvasInner = lazy(() => import('../three/InstrumentCanvasInner'));

interface InstrumentLabSectionProps {
  content: LocaleBundle;
}

export const InstrumentLabSection: React.FC<InstrumentLabSectionProps> = ({ content }) => {
  const [activeId, setActiveId] = useState<InstrumentId>('total-station');
  const [selectedHotspotId, setSelectedHotspotId] = useState<string | null>(
    content.instruments.items[0].hotspots[1].id
  );
  const [interactive, setInteractive] = useState(false);
  const [canRender3D, setCanRender3D] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);

  const current =
    content.instruments.items.find((i) => i.id === activeId) || content.instruments.items[0];
  const activeHotspot =
    current.hotspots.find((h) => h.id === selectedHotspotId) || current.hotspots[0];

  useEffect(() => {
    setCanRender3D(isWebGLAvailable());
  }, []);

  // Lazy-mount the 3D lab canvas only when scrolled near the viewport
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          obs.disconnect();
        }
      },
      { rootMargin: '250px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const switchInstrument = (id: InstrumentId) => {
    setActiveId(id);
    const next = content.instruments.items.find((i) => i.id === id);
    if (next && next.hotspots.length > 0) {
      setSelectedHotspotId(next.hotspots[0].id);
    }
  };

  return (
    <section
      id="instruments"
      ref={sectionRef}
      className="relative bg-[#F6EFE2] dark:bg-[#000000] text-[#2E2218] dark:text-white bg-coord-grid-dark py-20 lg:py-28 border-t border-[#DCCCB4] dark:border-[#242424]"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader
          eyebrow={content.instruments.eyebrow}
          title={content.instruments.title}
          subtitle={content.instruments.subtitle}
          rightSlot={
            <span className="inline-flex items-center gap-2 rounded-sm border border-peg/60 bg-peg/15 px-3 py-1.5 text-xs font-semibold text-peg">
              <FlaskConical className="w-3.5 h-3.5" />
              {content.instruments.demoBadge}
            </span>
          }
        />

        {/* Instrument Tabs */}
        <div
          role="tablist"
          aria-label="Choose surveying instrument"
          className="flex flex-wrap gap-2 mb-8"
        >
          {content.instruments.items.map((item) => {
            const active = item.id === activeId;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => switchInstrument(item.id)}
                className={`rounded-md border px-4 py-2.5 font-display text-sm font-bold transition-colors ${
                  active
                    ? 'border-peg bg-peg text-white'
                    : 'border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#0A0A0A] text-[#614F3D] dark:text-white/80 hover:border-peg/50 hover:text-[#241A12] dark:hover:text-white'
                }`}
              >
                {item.shortName}
              </button>
            );
          })}
        </div>

        {/* 3D Inspector + Hotspot Explanation Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch mb-10">
          <div className="lg:col-span-7 flex flex-col">
            <div className="flex items-center justify-between mb-2.5 text-xs text-[#614F3D] dark:text-white/70">
              <span>Tap numbered pins to inspect parts</span>
              {canRender3D && (
                <button
                  type="button"
                  onClick={() => setInteractive((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    interactive
                      ? 'border-peg bg-peg text-white'
                      : 'border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#0A0A0A] text-[#241A12] dark:text-white hover:border-peg/50'
                  }`}
                >
                  {interactive ? <Move3d className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                  {interactive ? 'Orbit On' : 'Unlock 3D Rotate'}
                </button>
              )}
            </div>

            <div
              className={`relative h-[320px] sm:h-[380px] lg:h-[430px] rounded-lg border border-[#DCCCB4] dark:border-[#242424] overflow-hidden bg-[#241A12] dark:bg-[#050505] shadow-md dark:shadow-instrument ${
                interactive ? 'canvas-interactive' : 'canvas-scroll-safe'
              }`}
            >
              {canRender3D && isVisible ? (
                <WebGLErrorBoundary
                  fallback={
                    <div className="h-full w-full flex items-center justify-center p-6 text-center text-sm text-[#FCF8F0]/85 dark:text-paper/75">
                      3D viewer unavailable in this browser. Use the numbered part list on the right and try the interactive demonstration below.
                    </div>
                  }
                >
                  <Suspense
                    fallback={
                      <div className="h-full w-full flex items-center justify-center text-xs uppercase tracking-widest text-[#FCF8F0]/75 dark:text-paper/55">
                        Loading {current.name} 3D model…
                      </div>
                    }
                  >
                    <InstrumentCanvasInner
                      instrumentId={activeId}
                      hotspots={current.hotspots}
                      selectedHotspotId={activeHotspot?.id ?? null}
                      onSelectHotspot={setSelectedHotspotId}
                      interactive={interactive}
                    />
                  </Suspense>
                </WebGLErrorBoundary>
              ) : (
                <div className="h-full w-full flex items-center justify-center p-6 text-center text-sm text-[#FCF8F0]/80 dark:text-paper/65">
                  {canRender3D
                    ? 'Scroll down to initialize the interactive 3D instrument viewer.'
                    : '2D mode active (WebGL unavailable). Select any numbered part on the right to inspect how it works.'}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col justify-between rounded-lg border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#0A0A0A] p-6 shadow-sm dark:shadow-none">
            <div>
              <p className="font-display text-xs font-semibold uppercase tracking-[0.18em] text-[#8C5828] dark:text-[#72E1A5]">
                Instrument Guide
              </p>
              <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#241A12] dark:text-white mt-1">
                {current.name}
              </h3>
              <p className="mt-2 text-sm text-[#614F3D] dark:text-white/80 leading-relaxed">{current.tagline}</p>

              <div className="mt-4 pt-4 border-t border-[#DCCCB4] dark:border-[#242424] space-y-2 text-xs text-[#614F3D] dark:text-white/70">
                <p>
                  <strong className="text-[#241A12] dark:text-white">Best for:</strong> {current.bestFor}
                </p>
                <p>{current.precisionNote}</p>
              </div>

              {/* Numbered clickable parts list */}
              <div className="mt-5 space-y-2">
                {current.hotspots.map((spot, idx) => {
                  const selected = spot.id === activeHotspot?.id;
                  return (
                    <button
                      key={spot.id}
                      type="button"
                      onClick={() => setSelectedHotspotId(spot.id)}
                      className={`w-full text-left rounded-md border px-3.5 py-2.5 flex items-start gap-3 transition-colors ${
                        selected
                          ? 'border-peg bg-peg/10 text-[#241A12] dark:text-white'
                          : 'border-[#DCCCB4] dark:border-[#242424] bg-transparent text-[#614F3D] dark:text-white/75 hover:border-peg/40 hover:text-[#241A12] dark:hover:text-white'
                      }`}
                    >
                      <span
                        className={`mt-0.5 h-5 w-5 shrink-0 rounded-full text-[11px] font-bold flex items-center justify-center ${
                          selected ? 'bg-peg text-white' : 'bg-[#EDE3D0] dark:bg-white/15 text-[#241A12] dark:text-white'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span>
                        <span className="block font-display text-sm font-semibold">{spot.label}</span>
                        {selected && (
                          <span className="block text-xs text-[#614F3D] dark:text-white/75 mt-1 leading-relaxed">
                            {spot.shortNote}
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Demonstration Simulation */}
        <div className="rounded-lg border border-[#DCCCB4] dark:border-peg/45 bg-[#FCF8F0] dark:bg-[#0A192E] p-5 sm:p-7 shadow-sm dark:shadow-none">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-5 mb-6 border-b border-[#DCCCB4] dark:border-[#242424]">
            <div>
              <p className="inline-flex items-center gap-2 text-[11px] font-display font-semibold uppercase tracking-[0.18em] text-peg mb-1">
                <FlaskConical className="w-3.5 h-3.5" />
                {content.instruments.demoBadge}
              </p>
              <h3 className="font-display text-xl sm:text-2xl font-bold text-[#241A12] dark:text-white">
                {current.simTitle}
              </h3>
            </div>
            <p className="text-xs text-[#614F3D] dark:text-white/65 max-w-xs">{current.simHint}</p>
          </div>

          {activeId === 'total-station' && <TotalStationSim />}
          {activeId === 'gnss-rtk' && <GnssRtkSim />}
          {activeId === 'auto-level' && <AutoLevelSim />}
        </div>
      </div>
    </section>
  );
};
