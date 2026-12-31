import React, { Suspense, lazy, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Box,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Expand,
  Image as ImageIcon,
  Pause,
  Play,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useUserDisplayPreferences } from '../../hooks/useUserPreferences';
import {
  getEffectiveEquipmentShowcase,
  type EquipmentInstrumentConfig,
} from '../../config/equipmentShowcase';
import {
  DEFAULT_EQUIPMENT_CMS,
  fetchControlModule,
  getModuleSync,
  subscribeControlUpdates,
} from '../../lib/websiteControlCentre';
import type { EquipmentCmsConfig } from '../../types/cmsControl';

// Code-split Three.js viewers so ZERO WebGL/3D bytes download in default Photo View
const LazyGlbEquipmentViewer = lazy(() =>
  import('../three/LazyGlbEquipmentViewer').then((m) => ({
    default: m.LazyGlbEquipmentViewer,
  }))
);
const LazyProceduralEquipmentViewer = lazy(() =>
  import('../three/LazyProceduralEquipmentViewer').then((m) => ({
    default: m.LazyProceduralEquipmentViewer,
  }))
);

interface EquipmentShowcaseSectionProps {
  compact?: boolean;
  mobileLayout?: boolean;
}

interface InstrumentSliderCardProps {
  instrument: EquipmentInstrumentConfig;
  reducedMotion: boolean;
  autoSlideEnabled: boolean;
  fitMode: 'contain' | 'cover';
  compact?: boolean;
  is3DActive: boolean;
  onSelectMode: (mode: 'photos' | '3d') => void;
  onOpenLightbox: (index: number) => void;
}

const InstrumentSliderCard: React.FC<InstrumentSliderCardProps> = memo(
  ({
    instrument,
    reducedMotion,
    autoSlideEnabled,
    fitMode,
    compact = false,
    is3DActive,
    onSelectMode,
    onOpenLightbox,
  }) => {
    const photos = instrument.photos;
    const [activeIndex, setActiveIndex] = useState(0);
    const [prevIndex, setPrevIndex] = useState(0);
    const [direction, setDirection] = useState<'up' | 'down'>('down');
    const [hovered, setHovered] = useState(false);
    const [paused, setPaused] = useState(false);
    const [isInView, setIsInView] = useState(true);

    const cardRef = useRef<HTMLElement | null>(null);
    const thumbListRef = useRef<HTMLDivElement | null>(null);
    const touchStartY = useRef<number | null>(null);
    const touchStartX = useRef<number | null>(null);

    const safeIndex = activeIndex < photos.length ? activeIndex : 0;
    const current = photos[safeIndex];
    const hasValid3DModel = Boolean(instrument.enable3DModel && instrument.model3DUrl?.trim());

    // Pause unnecessary auto-slide timers when card leaves visible viewport
    useEffect(() => {
      const el = cardRef.current;
      if (!el || typeof IntersectionObserver === 'undefined') return;
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries[0]) setIsInView(entries[0].isIntersecting);
        },
        { rootMargin: '80px 0px', threshold: 0.1 }
      );
      observer.observe(el);
      return () => observer.disconnect();
    }, []);

    // Preload adjacent + remaining photos smoothly once in view so zero blank frames appear
    useEffect(() => {
      if (!isInView || photos.length <= 1) return;
      const nextUrl = photos[(safeIndex + 1) % photos.length]?.url;
      const prevUrl = photos[(safeIndex - 1 + photos.length) % photos.length]?.url;
      [nextUrl, prevUrl].forEach((src) => {
        if (!src) return;
        const img = new Image();
        img.decoding = 'async';
        img.src = src;
      });
    }, [isInView, safeIndex, photos]);

    const goTo = useCallback(
      (nextIdx: number, dir?: 'up' | 'down') => {
        if (photos.length <= 1) return;
        const wrapped = (nextIdx + photos.length) % photos.length;
        if (wrapped === safeIndex) return;
        setPrevIndex(safeIndex);
        setDirection(dir || (wrapped > safeIndex ? 'down' : 'up'));
        setActiveIndex(wrapped);
      },
      [photos.length, safeIndex]
    );

    const nextSlide = useCallback(() => goTo(safeIndex + 1, 'down'), [goTo, safeIndex]);
    const prevSlide = useCallback(() => goTo(safeIndex - 1, 'up'), [goTo, safeIndex]);

    // Container-only thumbnail scrolling (never calls scrollIntoView to avoid whole-page jerks!)
    useEffect(() => {
      const rail = thumbListRef.current;
      if (!rail) return;
      const activeBtn = rail.querySelector<HTMLButtonElement>(`[data-thumb-idx="${safeIndex}"]`);
      if (!activeBtn) return;
      const isHorizontal = rail.scrollWidth > rail.clientWidth + 4 && rail.clientHeight <= 80;
      if (isHorizontal) {
        const targetLeft =
          activeBtn.offsetLeft - rail.clientWidth / 2 + activeBtn.clientWidth / 2;
        rail.scrollTo({
          left: Math.max(0, targetLeft),
          behavior: reducedMotion ? 'auto' : 'smooth',
        });
      } else {
        const targetTop =
          activeBtn.offsetTop - rail.clientHeight / 2 + activeBtn.clientHeight / 2;
        rail.scrollTo({
          top: Math.max(0, targetTop),
          behavior: reducedMotion ? 'auto' : 'smooth',
        });
      }
    }, [safeIndex, reducedMotion]);

    // Single deterministic auto-slide timer gated on visibility + hover + pause + Photo View
    useEffect(() => {
      if (
        !autoSlideEnabled ||
        reducedMotion ||
        hovered ||
        paused ||
        !isInView ||
        is3DActive ||
        photos.length <= 1
      ) {
        return;
      }
      const timer = window.setInterval(() => {
        if (document.visibilityState !== 'visible') return;
        setActiveIndex((prev) => {
          setPrevIndex(prev);
          setDirection('down');
          return (prev + 1) % photos.length;
        });
      }, 5000);
      return () => window.clearInterval(timer);
    }, [autoSlideEnabled, reducedMotion, hovered, paused, isInView, is3DActive, photos.length]);

    const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
      if (is3DActive) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
        e.preventDefault();
        nextSlide();
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        e.preventDefault();
        prevSlide();
      }
    };

    const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
      touchStartY.current = e.touches[0]?.clientY ?? null;
      touchStartX.current = e.touches[0]?.clientX ?? null;
    };

    const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
      if (is3DActive || touchStartY.current === null || touchStartX.current === null) return;
      const dy = (e.changedTouches[0]?.clientY ?? 0) - touchStartY.current;
      const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
      touchStartY.current = null;
      touchStartX.current = null;
      if (Math.abs(dy) > 36 && Math.abs(dy) > Math.abs(dx)) {
        if (dy < 0) nextSlide();
        else prevSlide();
      } else if (Math.abs(dx) > 40) {
        if (dx < 0) nextSlide();
        else prevSlide();
      }
    };

    const stageHeight = compact
      ? 'h-[268px] sm:h-[316px]'
      : 'h-[320px] sm:h-[368px] lg:h-[396px]';

    const imgFitClass = fitMode === 'cover' ? 'object-cover' : 'object-contain p-2.5 sm:p-4';

    return (
      <article
        ref={cardRef}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        aria-label={`${instrument.name} showcase`}
        className="flex flex-col rounded-3xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] shadow-sm hover:shadow-xl hover:border-[#D49B2A]/75 dark:hover:border-[#168BFF]/70 transition-[border-color,box-shadow] duration-300 overflow-hidden focus-visible:outline-2 focus-visible:outline-[#D49B2A]"
      >
        {/* Top Bar: Instrument Name + Clear Photo View / 3D View Selector */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 sm:px-5 py-3.5 border-b border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505]">
          <div className="min-w-0">
            <h3 className="font-display text-base sm:text-lg font-bold text-[#181411] dark:text-white truncate">
              {instrument.name}
            </h3>
            <p className="text-[11px] text-[#6E5A49] dark:text-[#A1A1AA] tabular-nums truncate">
              {is3DActive
                ? hasValid3DModel
                  ? 'Interactive 3D Model (Custom .GLB)'
                  : 'Interactive 3D Instrument View'
                : `Photo ${String(safeIndex + 1).padStart(2, '0')} / ${String(photos.length).padStart(2, '0')} · ${current?.title}`}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Photo View (Default) / 3D View Segmented Switcher */}
            <div
              role="group"
              aria-label={`${instrument.name} view mode`}
              className="inline-flex rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-0.5 text-[11px] font-bold"
            >
              <button
                type="button"
                aria-pressed={!is3DActive}
                onClick={() => onSelectMode('photos')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 transition-all duration-200 ${
                  !is3DActive
                    ? 'bg-[#181411] dark:bg-[#168BFF] text-white shadow-sm'
                    : 'text-[#6E5A49] dark:text-[#A1A1AA] hover:text-[#181411] dark:hover:text-white'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Photo View</span>
              </button>
              <button
                type="button"
                aria-pressed={is3DActive}
                onClick={() => onSelectMode('3d')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 transition-all duration-200 ${
                  is3DActive
                    ? 'bg-[#181411] dark:bg-[#168BFF] text-white shadow-sm'
                    : 'text-[#6E5A49] dark:text-[#A1A1AA] hover:text-[#181411] dark:hover:text-white'
                }`}
              >
                <Box className="w-3.5 h-3.5" />
                <span>3D View</span>
              </button>
            </div>

            {!is3DActive && photos.length > 1 && autoSlideEnabled && !reducedMotion && (
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                aria-label={paused ? 'Resume slideshow' : 'Pause slideshow'}
                title={paused ? 'Resume slideshow' : 'Pause slideshow'}
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] text-[#6E5A49] dark:text-[#A1A1AA] hover:text-[#181411] dark:hover:text-white hover:border-[#D49B2A] dark:hover:border-[#168BFF] transition-colors"
              >
                {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>
        </div>

        {/* Main Fixed-Aspect Viewport + Non-Overlapping Vertical Thumbnail Rail */}
        <div className="flex flex-col sm:flex-row gap-3 p-3.5 sm:p-4 items-stretch bg-[#FDF1E6]/45 dark:bg-[#050505]/70">
          <div
            className={`relative flex-1 min-w-0 ${stageHeight} rounded-2xl border border-[#EAD8C5] dark:border-[#242424] overflow-hidden bg-white dark:bg-[#0A0A0A]`}
            style={{ contain: 'layout paint' }}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            {is3DActive ? (
              <Suspense
                fallback={
                  <div className="h-full w-full flex flex-col items-center justify-center gap-2 text-xs font-medium text-[#6E5A49] dark:text-[#A1A1AA]">
                    <span className="h-5 w-5 rounded-full border-2 border-[#D49B2A] dark:border-[#168BFF] border-t-transparent animate-spin" />
                    Initializing 3D viewer…
                  </div>
                }
              >
                {hasValid3DModel && instrument.model3DUrl ? (
                  <LazyGlbEquipmentViewer
                    url={instrument.model3DUrl}
                    title={instrument.name}
                    fallbackPhotoUrl={current?.url}
                    onReturnToPhotos={() => onSelectMode('photos')}
                  />
                ) : (
                  <LazyProceduralEquipmentViewer
                    instrumentId={instrument.id}
                    title={instrument.name}
                    fallbackPhotoUrl={current?.url}
                    onReturnToPhotos={() => onSelectMode('photos')}
                  />
                )}
              </Suspense>
            ) : (
              /* Smooth Zero-Jitter GPU Stacked Slide Layer */
              <button
                type="button"
                onClick={() => onOpenLightbox(safeIndex)}
                aria-label={`View full size photo: ${current?.title}`}
                className="group relative h-full w-full block overflow-hidden cursor-zoom-in focus-visible:outline-none"
              >
                {/* Soft radial gallery studio sheen */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(212,155,42,0.07),transparent_72%)] dark:bg-[radial-gradient(circle_at_50%_45%,rgba(22,139,255,0.11),transparent_72%)] transition-opacity duration-500 opacity-75 group-hover:opacity-100"
                />

                {photos.map((photo, idx) => {
                  const isCurrent = idx === safeIndex;
                  const isPrevious = idx === prevIndex && prevIndex !== safeIndex;
                  const slideOffset = isCurrent
                    ? 'translate3d(0, 0, 0)'
                    : isPrevious
                    ? direction === 'down'
                      ? 'translate3d(0, -14px, 0)'
                      : 'translate3d(0, 14px, 0)'
                    : direction === 'down'
                    ? 'translate3d(0, 18px, 0)'
                    : 'translate3d(0, -18px, 0)';

                  return (
                    <div
                      key={photo.id}
                      aria-hidden={!isCurrent}
                      style={{
                        opacity: isCurrent ? 1 : 0,
                        transform: reducedMotion ? 'translate3d(0, 0, 0)' : slideOffset,
                        transition: reducedMotion
                          ? 'opacity 140ms ease'
                          : 'opacity 480ms cubic-bezier(0.22, 1, 0.36, 1), transform 520ms cubic-bezier(0.22, 1, 0.36, 1)',
                        willChange: isCurrent || isPrevious ? 'transform, opacity' : 'auto',
                        pointerEvents: isCurrent ? 'auto' : 'none',
                        zIndex: isCurrent ? 2 : isPrevious ? 1 : 0,
                      }}
                      className="absolute inset-0 flex items-center justify-center"
                    >
                      {/* Decoupled inner zoom wrapper prevents hover scale from colliding with slide transform */}
                      <div
                        className={`h-full w-full flex items-center justify-center ${
                          reducedMotion
                            ? ''
                            : 'sr-img-zoom group-active:scale-[0.988]'
                        }`}
                      >
                        <img
                          src={photo.url}
                          alt={`${instrument.name} — ${photo.title}`}
                          loading={idx <= 1 ? 'eager' : 'lazy'}
                          decoding="async"
                          draggable={false}
                          className={`h-full w-full select-none ${imgFitClass}`}
                        />
                      </div>
                    </div>
                  );
                })}
              </button>
            )}
          </div>

          {/* Non-Overlapping Vertical Thumbnail Sidebar & Prev/Next Controls */}
          {!is3DActive && photos.length > 1 && (
            <div className="flex sm:flex-col items-center gap-1.5 sm:w-[76px] lg:w-[84px] shrink-0">
              <button
                type="button"
                onClick={prevSlide}
                aria-label={`Previous ${instrument.shortName} photo`}
                className="inline-flex h-8 w-8 sm:w-full shrink-0 items-center justify-center rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] text-[#181411] dark:text-white hover:bg-[#181411] hover:text-white dark:hover:bg-[#168BFF] hover:border-[#181411] dark:hover:border-[#168BFF] transition-colors duration-200"
              >
                <ChevronUp className="hidden sm:block w-4 h-4" />
                <ChevronLeft className="sm:hidden w-4 h-4" />
              </button>

              <div
                ref={thumbListRef}
                data-no-swipe="true"
                className={`flex sm:flex-col gap-1.5 overflow-x-auto sm:overflow-x-hidden sm:overflow-y-auto no-scrollbar flex-1 min-w-0 ${
                  compact ? 'sm:max-h-[240px]' : 'sm:max-h-[292px] lg:max-h-[320px]'
                } py-0.5 px-0.5`}
                role="listbox"
                aria-label={`${instrument.name} thumbnails`}
              >
                {photos.map((photo, idx) => {
                  const isActive = idx === safeIndex;
                  return (
                    <button
                      key={photo.id}
                      type="button"
                      data-thumb-idx={idx}
                      role="option"
                      aria-selected={isActive}
                      aria-label={`Show photo ${idx + 1}: ${photo.title}`}
                      onClick={() => goTo(idx, idx > safeIndex ? 'down' : 'up')}
                      className={`relative shrink-0 h-12 w-12 sm:h-[52px] sm:w-full rounded-xl overflow-hidden border-2 bg-white dark:bg-[#0A0A0A] transition-[border-color,opacity,box-shadow] duration-200 ${
                        isActive
                          ? 'border-[#181411] dark:border-[#168BFF] shadow-[0_0_0_2px_rgba(212,155,42,0.45)] dark:shadow-[0_0_0_2px_rgba(0,200,255,0.4)] opacity-100'
                          : 'border-[#EAD8C5] dark:border-[#242424] opacity-65 hover:opacity-100 hover:border-[#D49B2A] dark:hover:border-[#00C8FF]'
                      }`}
                    >
                      <img
                        src={photo.url}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        draggable={false}
                        className="h-full w-full object-contain p-0.5 select-none"
                      />
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={nextSlide}
                aria-label={`Next ${instrument.shortName} photo`}
                className="inline-flex h-8 w-8 sm:w-full shrink-0 items-center justify-center rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] text-[#181411] dark:text-white hover:bg-[#181411] hover:text-white dark:hover:bg-[#168BFF] hover:border-[#181411] dark:hover:border-[#168BFF] transition-colors duration-200"
              >
                <ChevronDown className="hidden sm:block w-4 h-4" />
                <ChevronRight className="sm:hidden w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Clean Caption Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-t border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] mt-auto">
          <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA] leading-relaxed flex-1 min-w-0">
            {is3DActive
              ? instrument.subtitle
              : current?.caption || instrument.subtitle}
          </p>
          {!is3DActive && (
            <button
              type="button"
              onClick={() => onOpenLightbox(safeIndex)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#111111] px-3 py-1.5 text-[11px] font-bold text-[#181411] dark:text-white hover:bg-[#181411] hover:text-white dark:hover:bg-[#168BFF] transition-colors"
            >
              <Expand className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#00C8FF]" />
              Zoom View
            </button>
          )}
        </div>
      </article>
    );
  }
);

InstrumentSliderCard.displayName = 'InstrumentSliderCard';

export const EquipmentShowcaseSection: React.FC<EquipmentShowcaseSectionProps> = ({
  compact = false,
  mobileLayout = false,
}) => {
  const { cmsConfig, user, isAdmin, cmsPreviewMode } = useApp();
  const mode = isAdmin && cmsPreviewMode === 'draft' ? 'draft' : 'published';
  const [eqCms, setEqCms] = useState<EquipmentCmsConfig>(
    () => getModuleSync('equipment_cms', mode) || DEFAULT_EQUIPMENT_CMS
  );
  const { prefs } = useUserDisplayPreferences(user?.uid);
  const showcase = useMemo(
    () => getEffectiveEquipmentShowcase(cmsConfig.equipmentShowcase),
    [cmsConfig.equipmentShowcase]
  );

  useEffect(() => {
    void fetchControlModule('equipment_cms', { mode }).then(setEqCms);
    return subscribeControlUpdates((k) => {
      if (k === 'equipment_cms' || k === 'all') {
        void fetchControlModule('equipment_cms', { mode, force: true }).then(setEqCms);
      }
    });
  }, [mode]);

  // Enforce a single active 3D WebGL context at a time across the entire showcase
  const [active3DId, setActive3DId] = useState<'sokkia' | 'leica' | 'trimble' | null>(null);
  const [lightbox, setLightbox] = useState<{
    instrument: EquipmentInstrumentConfig;
    index: number;
  } | null>(null);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(null);
      else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        setLightbox((prev) =>
          prev
            ? { ...prev, index: (prev.index + 1) % prev.instrument.photos.length }
            : null
        );
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        setLightbox((prev) =>
          prev
            ? {
                ...prev,
                index:
                  (prev.index - 1 + prev.instrument.photos.length) %
                  prev.instrument.photos.length,
              }
            : null
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox]);

  const instruments = useMemo(() => {
    const map: Record<'leica' | 'trimble' | 'sokkia', EquipmentInstrumentConfig> = {
      leica: showcase.leica,
      trimble: showcase.trimble,
      sokkia: showcase.sokkia,
    };
    const configured = [...(eqCms.instruments || DEFAULT_EQUIPMENT_CMS.instruments)]
      .filter((it) => it.visibleOnHero !== false)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((it) => map[it.id])
      .filter(Boolean);
    return configured;
  }, [eqCms.instruments, showcase.leica, showcase.sokkia, showcase.trimble]);

  if (eqCms.heroSectionVisible === false || instruments.length === 0) {
    return null;
  }

  return (
    <>
      <div
        className={`grid gap-5 lg:gap-6 ${
          mobileLayout || instruments.length === 1
            ? 'grid-cols-1'
            : instruments.length >= 3
            ? 'grid-cols-1 xl:grid-cols-3'
            : 'grid-cols-1 xl:grid-cols-2'
        }`}
      >
        {instruments.map((inst) => (
          <InstrumentSliderCard
            key={inst.id}
            instrument={inst}
            reducedMotion={prefs.motionMode === 'reduced'}
            autoSlideEnabled={prefs.autoSlide}
            fitMode={prefs.imageFit}
            compact={compact}
            is3DActive={active3DId === inst.id}
            onSelectMode={(mode) => setActive3DId(mode === '3d' ? inst.id : null)}
            onOpenLightbox={(idx) => setLightbox({ instrument: inst, index: idx })}
          />
        ))}
      </div>

      {/* Fullscreen Equipment Photo Lightbox */}
      {lightbox &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${lightbox.instrument.name} fullscreen photograph`}
            className="fixed inset-0 z-[120] flex flex-col bg-black/92 backdrop-blur-md p-4 sm:p-6"
            onClick={() => setLightbox(null)}
          >
          <div
            className="flex items-center justify-between gap-4 pb-3 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-w-0">
              <p className="font-display text-base sm:text-lg font-bold truncate">
                {lightbox.instrument.name} — {lightbox.instrument.photos[lightbox.index]?.title}
              </p>
              <p className="text-xs text-white/70 tabular-nums">
                {lightbox.index + 1} / {lightbox.instrument.photos.length} ·{' '}
                {lightbox.instrument.photos[lightbox.index]?.caption}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setLightbox(null)}
              aria-label="Close fullscreen view"
              className="h-10 w-10 shrink-0 rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/20 flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div
            className="relative flex-1 min-h-0 flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() =>
                setLightbox((prev) =>
                  prev
                    ? {
                        ...prev,
                        index:
                          (prev.index - 1 + prev.instrument.photos.length) %
                          prev.instrument.photos.length,
                      }
                    : null
                )
              }
              aria-label="Previous photo"
              className="absolute left-1 sm:left-3 z-10 h-11 w-11 rounded-full border border-white/20 bg-black/70 text-white hover:bg-[#D49B2A] hover:text-[#181411] transition-colors flex items-center justify-center"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <img
              src={lightbox.instrument.photos[lightbox.index]?.url}
              alt={lightbox.instrument.photos[lightbox.index]?.title}
              className="max-h-full max-w-full object-contain rounded-2xl bg-white/95 dark:bg-[#0A0A0A] p-2 sm:p-4 shadow-2xl"
            />

            <button
              type="button"
              onClick={() =>
                setLightbox((prev) =>
                  prev
                    ? { ...prev, index: (prev.index + 1) % prev.instrument.photos.length }
                    : null
                )
              }
              aria-label="Next photo"
              className="absolute right-1 sm:right-3 z-10 h-11 w-11 rounded-full border border-white/20 bg-black/70 text-white hover:bg-[#D49B2A] hover:text-[#181411] transition-colors flex items-center justify-center"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          <div
            className="flex items-center justify-center gap-2 pt-3 overflow-x-auto no-scrollbar"
            onClick={(e) => e.stopPropagation()}
          >
            {lightbox.instrument.photos.map((p, i) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setLightbox((prev) => (prev ? { ...prev, index: i } : null))}
                className={`h-14 w-14 shrink-0 rounded-xl overflow-hidden border-2 bg-white transition-all ${
                  i === lightbox.index
                    ? 'border-[#D49B2A] opacity-100'
                    : 'border-white/20 opacity-55 hover:opacity-100'
                }`}
              >
                <img src={p.url} alt="" className="h-full w-full object-contain p-0.5" />
              </button>
            ))}
          </div>
        </div>,
          document.body
        )}
    </>
  );
};

export default EquipmentShowcaseSection;
