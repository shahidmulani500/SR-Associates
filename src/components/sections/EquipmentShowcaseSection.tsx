import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Box,
  ChevronLeft,
  ChevronRight,
  Expand,
  ImageOff,
  Loader2,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useUserDisplayPreferences } from '../../hooks/useUserPreferences';
import { useAutoTranslate } from '../../lib/autoTranslate';
import {
  getEffectiveEquipmentShowcase,
  getFeaturedInstrumentId,
  getOrderedEquipmentList,
  type EquipmentInstrumentConfig,
  type EquipmentPhotoSlide,
} from '../../config/equipmentShowcase';
import {
  DEFAULT_EQUIPMENT_CMS,
  fetchControlModule,
  getModuleSync,
  subscribeControlUpdates,
} from '../../lib/websiteControlCentre';
import type { EquipmentCmsConfig } from '../../types/cmsControl';

// Strictly lazy-load real GLB/GLTF viewer only when an admin has uploaded & enabled a verified model.
const LazyGlbEquipmentViewer = lazy(() =>
  import('../three/LazyGlbEquipmentViewer').then((m) => ({
    default: m.LazyGlbEquipmentViewer,
  }))
);

interface EquipmentShowcaseSectionProps {
  compact?: boolean;
  mobileLayout?: boolean;
}

/** Subtle SVG topographical contour lines in champagne gold at very low opacity. */
const TopoContourOverlay: React.FC = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 1200 680"
    preserveAspectRatio="xMidYMid slice"
    className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.07]"
  >
    <g fill="none" stroke="#D4B07A" strokeWidth="1">
      <path d="M-80 540 C 120 420, 260 610, 480 490 S 820 300, 1080 420 T 1320 310" />
      <path d="M-80 490 C 140 360, 290 545, 510 430 S 840 245, 1090 360 T 1320 250" />
      <path d="M-80 435 C 160 300, 320 475, 540 370 S 860 190, 1100 300 T 1320 190" />
      <path d="M-80 375 C 180 240, 360 400, 575 305 S 890 135, 1110 235 T 1320 125" />
      <path d="M-60 310 C 200 175, 410 315, 620 230 S 940 80, 1140 165 T 1340 65" />
      <path d="M120 690 C 280 590, 480 650, 690 560 S 980 450, 1260 520" />
      <path d="M220 710 C 370 620, 550 675, 760 595 S 1020 500, 1280 565" />
      <ellipse cx="940" cy="180" rx="150" ry="72" transform="rotate(-14 940 180)" />
      <ellipse cx="940" cy="180" rx="100" ry="46" transform="rotate(-14 940 180)" />
      <ellipse cx="940" cy="180" rx="52" ry="22" transform="rotate(-14 940 180)" />
      <ellipse cx="210" cy="160" rx="125" ry="56" transform="rotate(10 210 160)" />
      <ellipse cx="210" cy="160" rx="76" ry="33" transform="rotate(10 210 160)" />
    </g>
  </svg>
);

interface DarkAdaptiveStagePhotoProps {
  photo: EquipmentPhotoSlide;
  maxHeightPx: number;
  loading?: 'eager' | 'lazy';
  onClick?: () => void;
}

/**
 * Zero-crop adaptive photograph renderer tuned for the dark graphite studio stage.
 * Always displays the complete original photograph with object-fit: contain.
 */
const DarkAdaptiveStagePhoto: React.FC<DarkAdaptiveStagePhotoProps> = ({
  photo,
  maxHeightPx,
  loading = 'eager',
  onClick,
}) => {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setLoaded(false);
    setFailed(false);
  }, [photo.url]);

  if (failed) {
    return (
      <div
        className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-[#2C2F36] bg-[#17191E] text-[#9A948A]"
        style={{ height: Math.min(240, maxHeightPx) }}
      >
        <ImageOff className="h-7 w-7 opacity-70" />
        <span className="max-w-xs truncate px-4 text-xs">{photo.title}</span>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Open full-screen preview of ${photo.title}`}
      className="group relative flex w-full cursor-zoom-in items-center justify-center overflow-hidden rounded-xl bg-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4B07A]/70"
      style={{
        height: maxHeightPx,
      }}
    >
      {!loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-2 animate-pulse rounded-xl bg-[#1E2026]/80"
        />
      )}
      <img
        src={photo.url}
        alt={photo.title}
        loading={loading}
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={() => {
          setFailed(true);
          setLoaded(true);
        }}
        className={`relative z-10 h-full w-full object-contain object-center drop-shadow-[0_18px_36px_rgba(0,0,0,0.55)] transition-all duration-500 ${
          loaded ? 'opacity-100 scale-100' : 'opacity-0 scale-[0.98]'
        } group-hover:scale-[1.015]`}
      />
    </button>
  );
};

interface LightboxModalProps {
  instrumentName: string;
  photos: EquipmentPhotoSlide[];
  activeIndex: number;
  translatedSlides: Array<{ title: string; caption: string }>;
  onChangeIndex: (index: number) => void;
  onClose: () => void;
}

const EquipmentLightboxModal: React.FC<LightboxModalProps> = ({
  instrumentName,
  photos,
  activeIndex,
  translatedSlides,
  onChangeIndex,
  onClose,
}) => {
  const safeIndex = activeIndex < photos.length ? activeIndex : 0;
  const current = photos[safeIndex];
  const slideCopy = translatedSlides[safeIndex] || {
    title: current?.title || '',
    caption: current?.caption || '',
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && photos.length > 1) {
        onChangeIndex((safeIndex + 1) % photos.length);
      }
      if (e.key === 'ArrowLeft' && photos.length > 1) {
        onChangeIndex((safeIndex - 1 + photos.length) % photos.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [onChangeIndex, onClose, photos.length, safeIndex]);

  if (!current) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${instrumentName} full-screen photograph`}
      className="fixed inset-0 z-[100] flex flex-col justify-between bg-[#090A0D]/95 p-4 backdrop-blur-md sm:p-6"
      onClick={onClose}
    >
      <div
        className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 border-b border-white/10 pb-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#D4B07A]">
            {instrumentName}
            <span className="mx-2 text-white/30">·</span>
            <span className="tabular-nums text-white/70">
              {String(safeIndex + 1).padStart(2, '0')} / {String(photos.length).padStart(2, '0')}
            </span>
          </p>
          <p className="truncate text-sm font-medium text-[#F7F5F2] sm:text-base">
            {slideCopy.title}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close full-screen preview"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 text-[#F7F5F2] transition-colors hover:border-[#D4B07A] hover:text-[#D4B07A]"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div
        className="relative mx-auto flex min-h-0 w-full max-w-6xl flex-1 items-center justify-center py-4"
        onClick={(e) => e.stopPropagation()}
      >
        {photos.length > 1 && (
          <button
            type="button"
            onClick={() => onChangeIndex((safeIndex - 1 + photos.length) % photos.length)}
            aria-label="Previous photograph"
            className="absolute left-0 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-[#121316]/85 text-[#F7F5F2] transition-colors hover:border-[#D4B07A] hover:text-[#D4B07A] sm:left-2"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}

        <img
          src={current.url}
          alt={slideCopy.title}
          referrerPolicy="no-referrer"
          className="max-h-full max-w-full rounded-lg object-contain object-center"
        />

        {photos.length > 1 && (
          <button
            type="button"
            onClick={() => onChangeIndex((safeIndex + 1) % photos.length)}
            aria-label="Next photograph"
            className="absolute right-0 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-[#121316]/85 text-[#F7F5F2] transition-colors hover:border-[#D4B07A] hover:text-[#D4B07A] sm:right-2"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        )}
      </div>

      <div
        className="mx-auto w-full max-w-5xl space-y-3 border-t border-white/10 pt-3"
        onClick={(e) => e.stopPropagation()}
      >
        {slideCopy.caption && (
          <p className="mx-auto max-w-3xl text-center text-xs leading-relaxed text-[#B6B0A6] sm:text-sm">
            {slideCopy.caption}
          </p>
        )}
        {photos.length > 1 && (
          <div className="flex items-center justify-center gap-2 overflow-x-auto pb-1">
            {photos.map((thumb, idx) => {
              const selected = idx === safeIndex;
              return (
                <button
                  key={thumb.id}
                  type="button"
                  onClick={() => onChangeIndex(idx)}
                  aria-label={`View photo ${idx + 1}: ${thumb.title}`}
                  className={`h-14 w-20 shrink-0 overflow-hidden rounded-lg border bg-[#16181D] p-1 transition-all ${
                    selected
                      ? 'border-[#D4B07A] opacity-100 ring-1 ring-[#D4B07A]/60'
                      : 'border-white/10 opacity-60 hover:opacity-95'
                  }`}
                >
                  <img
                    src={thumb.url}
                    alt={thumb.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain object-center"
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};

interface SpecRow {
  label: string;
  value: string;
}

export const EquipmentShowcaseSection: React.FC<EquipmentShowcaseSectionProps> = ({
  compact = false,
  mobileLayout = false,
}) => {
  const { cmsConfig, isAdmin, cmsPreviewMode } = useApp();
  const { prefs } = useUserDisplayPreferences();
  const mode = isAdmin && cmsPreviewMode === 'draft' ? 'draft' : 'published';

  const [equipCms, setEquipCms] = useState<EquipmentCmsConfig>(
    () => getModuleSync('equipment_cms', mode) || DEFAULT_EQUIPMENT_CMS
  );

  useEffect(() => {
    void fetchControlModule('equipment_cms', { mode }).then(setEquipCms);
    return subscribeControlUpdates((k) => {
      if (k === 'equipment_cms' || k === 'all') {
        void fetchControlModule('equipment_cms', { mode, force: true }).then(setEquipCms);
      }
    });
  }, [mode]);

  const [osReducedMotion, setOsReducedMotion] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setOsReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setOsReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);
  const reducedMotion = Boolean(prefs.motionMode === 'reduced' || osReducedMotion);

  const showcaseConfig = useMemo(
    () => getEffectiveEquipmentShowcase(cmsConfig.equipmentShowcase),
    [cmsConfig.equipmentShowcase]
  );

  const orderedInstruments = useMemo<EquipmentInstrumentConfig[]>(() => {
    const all = getOrderedEquipmentList(showcaseConfig);
    if (!equipCms || !Array.isArray(equipCms.instruments) || equipCms.instruments.length === 0) {
      return all.filter((item) => item.photos.length > 0 || item.isCustom);
    }
    const cmsById = new Map<string, (typeof equipCms.instruments)[number]>(
      equipCms.instruments.map((x) => [x.id, x])
    );
    // Keep custom instruments visible by default; respect visibleOnHero for built-ins.
    const visible = all.filter((item) => {
      if (item.isCustom) return item.photos.length > 0;
      const meta = cmsById.get(item.id);
      if (meta && meta.visibleOnHero === false) return false;
      return item.photos.length > 0;
    });
    // Sort built-in items by saved showcase order first, otherwise fall back to equipCms sortOrder.
    if (Array.isArray(showcaseConfig.order) && showcaseConfig.order.length > 0) {
      return visible;
    }
    return [...visible].sort((a, b) => {
      const sa = cmsById.get(a.id)?.sortOrder ?? 99;
      const sb = cmsById.get(b.id)?.sortOrder ?? 99;
      return sa - sb;
    });
  }, [equipCms, showcaseConfig]);

  const defaultFeaturedId = useMemo(
    () => getFeaturedInstrumentId(showcaseConfig, orderedInstruments),
    [orderedInstruments, showcaseConfig]
  );

  const [selectedId, setSelectedId] = useState<string>(defaultFeaturedId);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [view3D, setView3D] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [transitionTick, setTransitionTick] = useState(0);
  const [tilt, setTilt] = useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 });
  const touchStartX = useRef<number | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSelectedId((prev) =>
      orderedInstruments.some((item) => item.id === prev) ? prev : defaultFeaturedId
    );
  }, [defaultFeaturedId, orderedInstruments]);

  const activeInstrument = useMemo(() => {
    return (
      orderedInstruments.find((item) => item.id === selectedId) ||
      orderedInstruments[0] ||
      showcaseConfig.leica
    );
  }, [orderedInstruments, selectedId, showcaseConfig.leica]);

  const photos = activeInstrument.photos;
  const safePhotoIdx = photoIndex < photos.length ? photoIndex : 0;
  const activePhoto = photos[safePhotoIdx] || {
    id: 'empty',
    url: '',
    title: activeInstrument.name,
    caption: activeInstrument.subtitle,
  };

  // Strictly gate interactive 3D viewing on an admin-uploaded, verified .glb/.gltf URL.
  const hasVerified3DModel = Boolean(
    activeInstrument.enable3DModel && activeInstrument.model3DUrl?.trim()
  );

  useEffect(() => {
    if (!hasVerified3DModel && view3D) {
      setView3D(false);
    }
  }, [hasVerified3DModel, view3D]);

  // Preload adjacent photos for crisp zero-flicker switching.
  useEffect(() => {
    if (photos.length <= 1) return;
    [
      photos[(safePhotoIdx + 1) % photos.length]?.url,
      photos[(safePhotoIdx - 1 + photos.length) % photos.length]?.url,
    ].forEach((url) => {
      if (!url) return;
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
    });
  }, [photos, safePhotoIdx]);

  const handleSelectInstrument = useCallback(
    (id: string) => {
      if (id === selectedId) return;
      setSelectedId(id);
      setPhotoIndex(0);
      setView3D(false);
      setTilt({ rx: 0, ry: 0 });
      setTransitionTick((t) => t + 1);
    },
    [selectedId]
  );

  const handleStepPhoto = useCallback(
    (delta: number) => {
      if (photos.length <= 1) return;
      setPhotoIndex((prev) => (prev + delta + photos.length) % photos.length);
    },
    [photos.length]
  );

  const handleStageMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (reducedMotion || mobileLayout || view3D) return;
      const el = stageRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      setTilt({
        rx: Number((-ny * 4.5).toFixed(2)),
        ry: Number((nx * 5.5).toFixed(2)),
      });
    },
    [mobileLayout, reducedMotion, view3D]
  );

  const handleStageMouseLeave = useCallback(() => {
    setTilt({ rx: 0, ry: 0 });
  }, []);

  const handleTouchStart = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  }, []);

  const handleTouchEnd = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      if (touchStartX.current === null || photos.length <= 1 || view3D) return;
      const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
      const diff = endX - touchStartX.current;
      touchStartX.current = null;
      if (Math.abs(diff) > 42) {
        handleStepPhoto(diff < 0 ? 1 : -1);
      }
    },
    [handleStepPhoto, photos.length, view3D]
  );

  // Batch-translate all visible copy for the active instrument & selector strip.
  const stringsToTranslate = useMemo(
    () => [
      'Precision Instrumentation',
      'Survey Equipment Showcase',
      'Featured Instrument',
      'Interactive 3D View',
      'Return to Photograph',
      'Full View',
      'Manufacturer',
      'Model',
      'Category',
      'Primary Application',
      'Accuracy',
      'Capabilities',
      'GNSS Capabilities',
      'Technical Specifications',
      'Select Instrument',
      activeInstrument.name,
      activeInstrument.subtitle,
      activeInstrument.manufacturer || '',
      activeInstrument.model || '',
      activeInstrument.category || '',
      activeInstrument.application || '',
      activeInstrument.accuracy || '',
      activeInstrument.capabilities || '',
      activeInstrument.gnssCapabilities || '',
      ...activeInstrument.highlightSpecs,
      ...photos.flatMap((p) => [p.title, p.caption]),
      ...orderedInstruments.flatMap((i) => [i.shortName || i.name, i.category || '']),
    ],
    [activeInstrument, orderedInstruments, photos]
  );

  const tr = useAutoTranslate(stringsToTranslate);

  const specRows = useMemo<SpecRow[]>(() => {
    const rows: SpecRow[] = [];
    const pushIfReal = (labelKey: string, value?: string) => {
      const cleaned = value?.trim();
      if (cleaned) rows.push({ label: tr(labelKey), value: tr(cleaned) });
    };
    pushIfReal('Manufacturer', activeInstrument.manufacturer);
    pushIfReal('Model', activeInstrument.model);
    pushIfReal('Category', activeInstrument.category);
    pushIfReal('Primary Application', activeInstrument.application);
    pushIfReal('Accuracy', activeInstrument.accuracy);
    pushIfReal('Capabilities', activeInstrument.capabilities);
    pushIfReal('GNSS Capabilities', activeInstrument.gnssCapabilities);
    return rows;
  }, [activeInstrument, tr]);

  const translatedSlides = useMemo(
    () =>
      photos.map((p) => ({
        title: tr(p.title),
        caption: tr(p.caption),
      })),
    [photos, tr]
  );

  if (equipCms.heroSectionVisible === false || orderedInstruments.length === 0) {
    return null;
  }

  // Sized so the complete showcase (header + wide stage + info + filmstrip + selector)
  // fits comfortably inside a single 1366x768 or 1440x900 desktop viewport.
  const stageHeightPx = mobileLayout ? 250 : compact ? 290 : 350;
  const activeIsFeatured = activeInstrument.id === defaultFeaturedId;

  return (
    <section
      aria-label={tr('Survey Equipment Showcase')}
      className="relative overflow-hidden rounded-[22px] border border-[#2A2C32] bg-gradient-to-br from-[#16181D] via-[#111216] to-[#0B0C0F] text-[#F7F5F2] shadow-[0_24px_64px_-28px_rgba(0,0,0,0.75)]"
    >
      <TopoContourOverlay />

      {/* Ambient champagne-gold studio lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 left-[18%] h-[320px] w-[480px] rounded-full opacity-[0.14] blur-[100px]"
        style={{
          background: 'radial-gradient(circle, #D4B07A 0%, rgba(212,176,122,0.12) 55%, transparent 75%)',
        }}
      />

      <div className={`relative z-10 ${mobileLayout ? 'p-3.5 sm:p-4 space-y-4' : 'p-4 sm:p-5 space-y-3.5'}`}>
        {/* Compact editorial top bar */}
        <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-white/10 pb-2.5">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <h2 className="font-display text-lg font-semibold tracking-tight text-[#F7F5F2] sm:text-xl">
              {tr('Survey Equipment Showcase')}
            </h2>
            <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#D4B07A]">
              {tr('Precision Instrumentation')}
              {activeIsFeatured ? ` · ${tr('Featured Instrument')}` : ''}
            </p>
          </div>

          <p className="tabular-nums text-[11px] tracking-[0.16em] text-[#A9A49B]">
            {String(orderedInstruments.findIndex((i) => i.id === activeInstrument.id) + 1).padStart(2, '0')}
            <span className="mx-1 text-white/25">/</span>
            {String(orderedInstruments.length).padStart(2, '0')}
          </p>
        </div>

        {/* Balanced Single-Viewport Featured Equipment Composition (Wide 8-col Stage + Compact 4-col Panel) */}
        <div
          key={`${activeInstrument.id}-${transitionTick}`}
          className={`grid items-center gap-4 ${
            mobileLayout ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12 lg:gap-5'
          } ${reducedMotion ? '' : 'animate-[fadeIn_280ms_ease-out]'}`}
        >
          {/* Left: Wide Studio Photograph Stage (minimal padding so photo fills frame maximally) */}
          <div className={`${mobileLayout ? 'w-full' : 'lg:col-span-8'} space-y-2`}>
            <div
              ref={stageRef}
              onMouseMove={handleStageMouseMove}
              onMouseLeave={handleStageMouseLeave}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="relative overflow-hidden rounded-xl border border-white/[0.08] bg-gradient-to-b from-[#1D2026]/90 to-[#111317]/95 p-1.5 sm:p-2"
              style={{
                perspective: '1100px',
              }}
            >
              {/* Soft radial floor spotlight behind the instrument */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-10 bottom-2 h-20 rounded-full opacity-20 blur-2xl"
                style={{
                  background: 'radial-gradient(ellipse at center, #D4B07A 0%, transparent 72%)',
                }}
              />

              {view3D && hasVerified3DModel ? (
                <div className="relative z-10 w-full" style={{ height: stageHeightPx }}>
                  <Suspense
                    fallback={
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-xs text-[#B6B0A6]">
                        <Loader2 className="h-5 w-5 animate-spin text-[#D4B07A]" />
                        Loading interactive 3D model…
                      </div>
                    }
                  >
                    <LazyGlbEquipmentViewer
                      url={activeInstrument.model3DUrl!.trim()}
                      title={tr(activeInstrument.name)}
                      fallbackPhotoUrl={activePhoto.url}
                      onReturnToPhotos={() => setView3D(false)}
                    />
                  </Suspense>
                </div>
              ) : (
                <div
                  className="relative z-10 w-full transition-transform duration-300 ease-out"
                  style={
                    reducedMotion || mobileLayout
                      ? undefined
                      : {
                          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                          transformStyle: 'preserve-3d',
                        }
                  }
                >
                  <DarkAdaptiveStagePhoto
                    photo={activePhoto}
                    maxHeightPx={stageHeightPx}
                    loading="eager"
                    onClick={() => activePhoto.url && setLightboxOpen(true)}
                  />
                </div>
              )}

              {/* Compact bottom caption & photo navigation bar */}
              <div className="relative z-20 mt-1.5 flex items-center justify-between gap-2 border-t border-white/[0.07] px-1.5 pt-1.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-medium text-[#F7F5F2]">
                    {tr(activePhoto.title)}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {!view3D && photos.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleStepPhoto(-1)}
                        aria-label="Previous instrument photograph"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/12 bg-white/[0.03] text-[#F7F5F2] transition-colors hover:border-[#D4B07A] hover:text-[#D4B07A]"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </button>
                      <span className="px-1 tabular-nums text-[10px] tracking-[0.14em] text-[#B6B0A6]">
                        {String(safePhotoIdx + 1).padStart(2, '0')}/{String(photos.length).padStart(2, '0')}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleStepPhoto(1)}
                        aria-label="Next instrument photograph"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/12 bg-white/[0.03] text-[#F7F5F2] transition-colors hover:border-[#D4B07A] hover:text-[#D4B07A]"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                  {!view3D && activePhoto.url && (
                    <button
                      type="button"
                      onClick={() => setLightboxOpen(true)}
                      aria-label={tr('Full View')}
                      title={tr('Full View')}
                      className="ml-0.5 inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/12 bg-white/[0.03] text-[#D4B07A] transition-colors hover:border-[#D4B07A] hover:bg-[#D4B07A]/10"
                    >
                      <Expand className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Compact horizontal photo filmstrip underneath stage */}
            {!view3D && photos.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {photos.map((photo, idx) => {
                  const active = idx === safePhotoIdx;
                  return (
                    <button
                      key={photo.id}
                      type="button"
                      onClick={() => setPhotoIndex(idx)}
                      aria-label={`Select photo ${idx + 1}: ${photo.title}`}
                      className={`group relative h-10 w-16 shrink-0 overflow-hidden rounded-md border bg-[#16181D] p-0.5 transition-all sm:h-11 sm:w-[74px] ${
                        active
                          ? 'border-[#D4B07A] opacity-100'
                          : 'border-white/10 opacity-55 hover:border-white/30 hover:opacity-90'
                      }`}
                    >
                      <img
                        src={photo.url}
                        alt={photo.title}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-contain object-center"
                      />
                      {active && (
                        <span className="absolute inset-x-0 bottom-0 h-0.5 bg-[#D4B07A]" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Compact Editorial Details & Verified Technical Specifications */}
          <div className={`${mobileLayout ? 'w-full' : 'lg:col-span-4'} flex flex-col justify-between space-y-3.5`}>
            <div className="space-y-1.5">
              {(activeInstrument.category || activeInstrument.manufacturer) && (
                <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#D4B07A]">
                  {[activeInstrument.category, activeInstrument.manufacturer]
                    .filter(Boolean)
                    .map((val) => tr(val!))
                    .join(' · ')}
                </p>
              )}

              <h3 className="font-display text-xl font-semibold leading-tight tracking-tight text-[#F7F5F2] sm:text-2xl">
                {tr(activeInstrument.name)}
              </h3>
              {activeInstrument.model && (
                <p className="text-xs font-medium tracking-wide text-[#D4B07A]/90">
                  {tr('Model')}: {tr(activeInstrument.model)}
                </p>
              )}

              {activeInstrument.subtitle && (
                <p className="text-xs leading-relaxed text-[#B6B0A6] line-clamp-3">
                  {tr(activeInstrument.subtitle)}
                </p>
              )}
            </div>

            {specRows.length > 0 && (
              <div className="space-y-2 border-t border-white/10 pt-3">
                <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#9E988E]">
                  {tr('Technical Specifications')}
                </p>
                <dl className={`grid gap-x-3 gap-y-2 ${mobileLayout ? 'grid-cols-2' : 'grid-cols-2'}`}>
                  {specRows.map((row) => (
                    <div
                      key={row.label}
                      className="space-y-0.5 border-l border-[#D4B07A]/35 pl-2.5"
                    >
                      <dt className="text-[9px] font-medium uppercase tracking-[0.14em] text-[#8F897F]">
                        {row.label}
                      </dt>
                      <dd className="text-[11px] font-medium leading-snug text-[#F7F5F2]">
                        {row.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {activeInstrument.highlightSpecs.length > 0 && (
              <p className="text-[11px] leading-snug text-[#A9A49B] line-clamp-2">
                {activeInstrument.highlightSpecs.map((spec) => tr(spec)).join(' · ')}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {hasVerified3DModel && (
                <button
                  type="button"
                  onClick={() => setView3D((v) => !v)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#D4B07A] bg-[#D4B07A]/15 px-4 py-1.5 text-[11px] font-semibold tracking-wide text-[#F3D9AD] transition-colors hover:bg-[#D4B07A] hover:text-[#111216]"
                >
                  <Box className="h-3.5 w-3.5" />
                  {view3D ? tr('Return to Photograph') : tr('Interactive 3D View')}
                </button>
              )}

              {!view3D && activePhoto.url && (
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-4 py-1.5 text-[11px] font-medium tracking-wide text-[#F7F5F2] transition-colors hover:border-[#D4B07A] hover:text-[#D4B07A]"
                >
                  <Expand className="h-3 w-3 text-[#D4B07A]" />
                  {tr('Full View')}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Compact Horizontal Interactive Equipment Selector Strip */}
        <div className="border-t border-white/10 pt-3">
          <div
            role="tablist"
            aria-label={tr('Select Instrument')}
            className="flex items-stretch gap-2.5 overflow-x-auto pb-1"
          >
            {orderedInstruments.map((inst) => {
              const isSelected = inst.id === activeInstrument.id;
              const thumbUrl = inst.photos[0]?.url || '';
              return (
                <button
                  key={inst.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleSelectInstrument(inst.id)}
                  className={`group relative flex min-h-[54px] shrink-0 items-center gap-2.5 overflow-hidden rounded-lg border px-2.5 py-1.5 text-left transition-all ${
                    mobileLayout ? 'min-w-[180px]' : 'min-w-[200px] flex-1 max-w-[300px]'
                  } ${
                    isSelected
                      ? 'border-[#D4B07A]/60 bg-[#1B1D23]'
                      : 'border-white/[0.08] bg-[#14161A]/80 hover:border-white/25 hover:bg-[#191B20]'
                  }`}
                >
                  <div className="flex h-10 w-12 shrink-0 items-center justify-center overflow-hidden rounded-md bg-[#0D0E12] p-0.5">
                    {thumbUrl ? (
                      <img
                        src={thumbUrl}
                        alt={inst.shortName || inst.name}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-contain object-center"
                      />
                    ) : (
                      <ImageOff className="h-3.5 w-3.5 text-white/30" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`truncate text-xs font-medium transition-colors ${
                        isSelected ? 'text-[#F7F5F2]' : 'text-[#C8C3B9] group-hover:text-[#F7F5F2]'
                      }`}
                    >
                      {tr(inst.shortName || inst.name)}
                    </p>
                    <p className="truncate text-[10px] text-[#8F897F]">
                      {tr(inst.category || inst.manufacturer || '')}
                    </p>
                  </div>
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-0 bottom-0 h-[2px] transition-all duration-300 ${
                      isSelected ? 'bg-[#D4B07A] opacity-100' : 'bg-[#D4B07A] opacity-0'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {lightboxOpen && activePhoto.url && (
        <EquipmentLightboxModal
          instrumentName={tr(activeInstrument.name)}
          photos={photos}
          activeIndex={safePhotoIdx}
          translatedSlides={translatedSlides}
          onChangeIndex={setPhotoIndex}
          onClose={() => setLightboxOpen(false)}
        />
      )}
    </section>
  );
};

export default EquipmentShowcaseSection;
