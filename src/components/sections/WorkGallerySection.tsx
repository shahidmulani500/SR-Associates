import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Expand,
  Pause,
  Play,
} from 'lucide-react';
import { fetchPublicGalleryCached, subscribeGalleryCache } from '../../lib/galleryCache';
import {
  fetchPublishedFirestoreMedia,
  isVideoContentType,
  normalizeCategoryLabel,
} from '../../lib/galleryFirebase';
import {
  DEFAULT_GALLERY_STUDIO_SETTINGS,
  DEFAULT_HOMEPAGE_MOTION_SETTINGS,
  fetchGallerySettings,
  fetchHomepageMotionSettings,
  getGallerySettingsSync,
  getHomepageMotionSync,
  resolveFlowDurationSec,
  subscribeCustomizationUpdates,
  type GalleryStudioSettings,
  type HomepageMotionSettings,
} from '../../lib/siteCustomization';
import type { CaptionPositionMode, FramingAspectRatio } from '../../types/cmsControl';
import { useApp } from '../../contexts/AppContext';
import { FullscreenImageViewer } from '../gallery/FullscreenImageViewer';
import { AdaptiveImage } from '../ui/AdaptiveImage';
import { useAutoTranslate } from '../../lib/autoTranslate';
import { useT } from '../../lib/i18n';
import type { GalleryCategoryItem, GalleryImageItem } from '../../types/platform';

export interface GalleryDisplayItem {
  id: string;
  url: string;
  title: string;
  category: string;
  location?: string;
  caption?: string;
  date?: string;
  featured?: boolean;
  focalPosition?: string;
  verticalColumn?: 1 | 2 | 3;
  aspectRatio?: FramingAspectRatio;
  objectFit?: 'cover' | 'contain';
  captionPosition?: CaptionPositionMode;
}

interface WorkGallerySectionProps {
  previewSettings?: GalleryStudioSettings;
  previewMotion?: HomepageMotionSettings;
  previewTheme?: 'light' | 'dark';
  compactPreview?: boolean;
}

/**
 * Premium Animated Gallery — "Precision Beyond Boundaries"
 * Supports:
 * - Genuine multi-column Vertical Flow (with admin column assignments 1/2/3)
 * - Genuine seamless Horizontal Flow
 * - Architectural Editorial Bento showcase with featured focus stage
 * - Full Admin control over curated items, layout, speed/direction, 3D tilt, and Light/Dark palettes
 */
export const WorkGallerySection: React.FC<WorkGallerySectionProps> = ({
  previewSettings,
  previewMotion,
  previewTheme,
  compactPreview = false,
}) => {
  const { theme } = useApp();
  const t = useT();

  const [settings, setSettings] = useState<GalleryStudioSettings>(
    () => previewSettings || getGallerySettingsSync() || DEFAULT_GALLERY_STUDIO_SETTINGS
  );
  const [motion, setMotion] = useState<HomepageMotionSettings>(
    () => previewMotion || getHomepageMotionSync() || DEFAULT_HOMEPAGE_MOTION_SETTINGS
  );
  const [categories, setCategories] = useState<GalleryCategoryItem[]>([]);
  const [apiImages, setApiImages] = useState<GalleryImageItem[]>([]);
  const [fsItems, setFsItems] = useState<GalleryDisplayItem[]>([]);
  const [selectedCat, setSelectedCat] = useState<string>('All');
  const [userPaused, setUserPaused] = useState(false);
  const [activeFeaturedIdx, setActiveFeaturedIdx] = useState(0);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);

  const activeSettings = previewSettings || settings;
  const activeMotion = previewMotion || motion;

  const resolvedTheme: 'light' | 'dark' =
    previewTheme ||
    (theme === 'light'
      ? 'light'
      : theme === 'dark'
      ? 'dark'
      : typeof document !== 'undefined' && document.documentElement.classList.contains('light')
      ? 'light'
      : 'dark');

  const palette = resolvedTheme === 'light' ? activeSettings.lightTheme : activeSettings.darkTheme;

  const loadData = useCallback(
    async (force = false) => {
      const [apiRes, fbRes, gSet, mSet] = await Promise.all([
        fetchPublicGalleryCached(force, false).catch(() => ({ categories: [], images: [] })),
        fetchPublishedFirestoreMedia(force).catch(() => []),
        previewSettings ? Promise.resolve(previewSettings) : fetchGallerySettings(force),
        previewMotion ? Promise.resolve(previewMotion) : fetchHomepageMotionSettings(force),
      ]);
      setCategories(apiRes.categories);
      setApiImages(apiRes.images);
      // STRICT: Only admin-uploaded Gallery images (exclude field_operations-only, equipment, projects, and videos)
      setFsItems(
        fbRes
          .filter(
            (item) =>
              item.published &&
              !item.archived &&
              (item.section === 'gallery' || item.section === 'both') &&
              !isVideoContentType(item.contentType, item.downloadUrl)
          )
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((item) => ({
            id: `fs-${item.id}`,
            url: item.downloadUrl,
            title: item.title,
            category: item.category,
            location: item.location || undefined,
            caption: item.caption || undefined,
            date: item.dateOfWork || undefined,
            featured: Boolean(item.featured),
            focalPosition: item.focalPosition || 'center',
            objectFit: 'contain' as const,
          }))
      );
      if (!previewSettings) setSettings(gSet);
      if (!previewMotion) setMotion(mSet);
    },
    [previewMotion, previewSettings]
  );

  useEffect(() => {
    void loadData(false);
    const unsubCache = subscribeGalleryCache((payload) => {
      setCategories(payload.categories);
      setApiImages(payload.images);
    });
    const unsubCustom = subscribeCustomizationUpdates((key) => {
      if (!previewSettings && (key === 'gallery_config' || key === 'all')) {
        setSettings(getGallerySettingsSync());
      }
      if (!previewMotion && (key === 'homepage_motion' || key === 'all')) {
        setMotion(getHomepageMotionSync());
      }
    });
    const onRealtime = () => void loadData(true);
    window.addEventListener('sr:realtime', onRealtime);
    return () => {
      unsubCache();
      unsubCustom();
      window.removeEventListener('sr:realtime', onRealtime);
    };
  }, [loadData, previewMotion, previewSettings]);

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c.title])), [categories]);

  // STRICT: Gallery database uploads ONLY — zero AI, stock, curated, or Survey Projects images
  const allItems = useMemo<GalleryDisplayItem[]>(() => {
    const fromApi: GalleryDisplayItem[] = apiImages
      .filter((img) => {
        if (!img.imageUrl || isVideoContentType(img.mimeType, img.imageUrl)) return false;
        const placements =
          img.assignedSections && img.assignedSections.length > 0
            ? img.assignedSections
            : ['gallery'];
        return placements.includes('gallery');
      })
      .sort((a, b) => (a.sortOrder ?? a.id) - (b.sortOrder ?? b.id))
      .map((img) => ({
        id: `db-${img.id}`,
        url: img.imageUrl,
        title: img.projectTitle,
        category: normalizeCategoryLabel(catMap.get(img.categoryId) || img.surveyType),
        location: img.location || undefined,
        caption: img.caption || img.projectName || undefined,
        date: img.dateOfWork || undefined,
        focalPosition: img.focalPosition || 'center',
        objectFit: 'contain' as const,
      }));

    const seen = new Set<string>();
    const merged: GalleryDisplayItem[] = [];
    for (const item of [...fsItems, ...fromApi]) {
      if (!item.url || seen.has(item.url)) continue;
      seen.add(item.url);
      merged.push(item);
    }
    return merged;
  }, [apiImages, catMap, fsItems]);

  const filterOrder = useMemo(() => {
    const present = new Set(allItems.map((i) => i.category));
    const ordered = activeSettings.categoryOrder.filter((c) => present.has(c));
    present.forEach((c) => {
      if (!ordered.includes(c)) ordered.push(c);
    });
    return ['All', ...ordered];
  }, [activeSettings.categoryOrder, allItems]);

  const filteredItems = useMemo(() => {
    if (selectedCat === 'All') return allItems;
    return allItems.filter((i) => i.category === selectedCat);
  }, [allItems, selectedCat]);

  const effectiveStyle =
    activeSettings.layoutStyle === 'editorial-bento'
      ? 'editorial-bento'
      : activeSettings.animationDirection === 'vertical'
      ? 'flow-vertical'
      : 'flow-horizontal';

  const durationSec = resolveFlowDurationSec(
    activeSettings,
    (activeMotion.imageFlowSpeed || 1) * (activeMotion.galleryAnimSpeed || 1)
  );
  const isFlowPlaying = activeSettings.autoPlay && !userPaused && activeSettings.continuousLoop;

  const hAnimClass =
    activeSettings.movementDirection === 'right' ? 'sr-flow-right' : 'sr-flow-left';
  const vPrimaryClass =
    activeSettings.movementDirection === 'down' ? 'sr-flow-down' : 'sr-flow-up';
  const vAltClass = vPrimaryClass === 'sr-flow-up' ? 'sr-flow-down' : 'sr-flow-up';

  const entranceClass =
    !activeSettings.scrollAnimationEnabled || activeSettings.entranceAnimation === 'none'
      ? ''
      : activeSettings.entranceAnimation === 'scale-in'
      ? 'sr-enter-scale-in'
      : activeSettings.entranceAnimation === 'slide-in'
      ? 'sr-enter-slide-in'
      : 'sr-enter-fade-up';

  // Never duplicate items when count is small: if admin uploaded N images, show those N images only!
  const canAnimateLoop = filteredItems.length >= 6 && isFlowPlaying;

  // Distribute exact uploaded items cleanly across columns without duplicating when < 6 items
  const verticalColumns = useMemo(() => {
    if (filteredItems.length === 0) return [];
    const colCount = compactPreview
      ? Math.min(2, filteredItems.length)
      : Math.min(3, Math.max(1, activeSettings.columnsDesktop || 3), filteredItems.length);
    const cols: GalleryDisplayItem[][] = Array.from({ length: colCount }, () => []);
    filteredItems.forEach((item, idx) => {
      cols[idx % colCount].push(item);
    });
    if (!canAnimateLoop) return cols;
    // Duplicate track ONLY for seamless marquee looping when there are >= 6 genuine photos
    return cols.map((col) => [...col, ...col]);
  }, [activeSettings.columnsDesktop, canAnimateLoop, compactPreview, filteredItems]);

  const textsToTranslate = useMemo(() => {
    const arr: string[] = [
      activeSettings.heading,
      activeSettings.subtitle,
      activeSettings.buttonText || t('gallery.viewFull'),
      'S.R. Associates Visual Portfolio',
      'No gallery photographs uploaded yet',
      'Upload project photographs from Admin → Gallery to display them here automatically.',
      'All Work',
    ];
    allItems.forEach((it) => {
      arr.push(it.title, it.category);
      if (it.caption) arr.push(it.caption);
      if (it.location) arr.push(it.location);
    });
    return arr;
  }, [activeSettings.buttonText, activeSettings.heading, activeSettings.subtitle, allItems, t]);

  const tr = useAutoTranslate(textsToTranslate);

  if (!activeSettings.visible && !previewSettings) {
    return null;
  }

  const labelFor = (cat: string) =>
    tr(cat === 'All' ? 'All Work' : activeSettings.categoryLabels?.[cat] || cat);

  const resolveCardAspectClass = (ratio?: FramingAspectRatio): string => {
    switch (ratio) {
      case '16/9':
        return 'aspect-video';
      case '16/10':
        return 'aspect-[16/10]';
      case '3/2':
        return 'aspect-[3/2]';
      case '1/1':
        return 'aspect-square';
      case '3/4':
        return 'aspect-[3/4]';
      case '21/9':
        return 'aspect-[21/9]';
      case '4/3':
        return 'aspect-[4/3]';
      default:
        return '';
    }
  };

  const renderCard = (item: GalleryDisplayItem, originalIdx: number, styleOverrides?: React.CSSProperties) => {
    const tiltMax = Math.max(0, Math.min(8, activeSettings.tiltIntensity));
    const captionMode = item.captionPosition || 'below';
    const customAspectClass =
      effectiveStyle === 'editorial-bento' ? resolveCardAspectClass(item.aspectRatio) : '';
    const isFlowLoop = effectiveStyle === 'flow-vertical' || (effectiveStyle === 'flow-horizontal' && canAnimateLoop);
    const maxHeightPx = isFlowLoop ? (compactPreview ? 280 : 420) : compactPreview ? 320 : 480;

    return (
      <article
        key={styleOverrides ? `${item.id}-clone-${originalIdx}` : `${item.id}-${originalIdx}`}
        role="button"
        tabIndex={0}
        onClick={() => {
          const idx = filteredItems.findIndex((x) => x.url === item.url);
          setViewerIndex(idx >= 0 ? idx : 0);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            const idx = filteredItems.findIndex((x) => x.url === item.url);
            setViewerIndex(idx >= 0 ? idx : 0);
          }
        }}
        onMouseMove={(e) => {
          if (tiltMax <= 0) return;
          if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
          const r = e.currentTarget.getBoundingClientRect();
          const px = (e.clientX - r.left) / r.width;
          const py = (e.clientY - r.top) / r.height;
          const rx = ((0.5 - py) * tiltMax * 1.4).toFixed(2);
          const ry = ((px - 0.5) * tiltMax * 1.4).toFixed(2);
          e.currentTarget.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg) translateZ(6px)`;
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg) translateZ(0px)';
        }}
        style={{
          backgroundColor: palette.cardBackground,
          borderColor: palette.cardBorder,
          borderRadius: `${activeSettings.borderRadiusPx}px`,
          transition: 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1), box-shadow 220ms ease, border-color 220ms ease',
          ...styleOverrides,
        }}
        className="group relative overflow-hidden border flex flex-col cursor-pointer shrink-0 select-none focus-visible:outline-none focus-visible:ring-2"
      >
        <div
          className={`relative w-full overflow-hidden flex items-center justify-center ${customAspectClass}`}
          style={{
            backgroundColor: resolvedTheme === 'light' ? '#F3ECE2' : '#0B101A',
          }}
        >
          <AdaptiveImage
            src={item.url}
            alt={tr(item.title)}
            initialAspect="4 / 3"
            minRatio={0.68}
            maxRatio={2.0}
            naturalFlow
            maxHeightPx={maxHeightPx}
            loading="eager"
            className="w-full"
            imgClassName="group-hover:scale-[var(--sr-card-zoom)] transition-transform duration-300"
          />

          {captionMode === 'overlay' && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background: `linear-gradient(to top, rgba(4, 8, 15, ${Math.min(0.92, activeSettings.overlayOpacity)}) 0%, rgba(4, 8, 15, ${Math.min(0.35, activeSettings.overlayOpacity * 0.4)}) 50%, transparent 100%)`,
              }}
            />
          )}

          <span
            aria-hidden="true"
            className="absolute top-2.5 right-2.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white border border-white/15 opacity-85 group-hover:opacity-100 transition-opacity"
          >
            <Expand className="w-3.5 h-3.5" data-keep-color="true" />
          </span>

          {captionMode === 'overlay' && (
            <div className="absolute inset-x-0 bottom-0 p-3.5 text-left text-white space-y-0.5">
              <p className="text-[10px] font-semibold tracking-wide" style={{ color: resolvedTheme === 'light' ? '#FDE68A' : palette.accentColor }}>
                {labelFor(item.category)}
              </p>
              <h3 className="font-display text-sm font-bold leading-snug line-clamp-1">
                {tr(item.title)}
              </h3>
              {item.caption && !compactPreview && (
                <p className="text-[11px] text-white/80 line-clamp-1 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-200">
                  {tr(item.caption)}
                </p>
              )}
            </div>
          )}
        </div>

        {captionMode === 'below' && (
          <div className="px-3 py-2.5 text-left space-y-0.5 border-t" style={{ borderColor: palette.cardBorder }}>
            <p className="text-[10px] font-semibold tracking-wider uppercase truncate" style={{ color: palette.accentColor }}>
              {labelFor(item.category)}
              {item.location ? ` · ${tr(item.location)}` : ''}
            </p>
            <h3 className="font-display text-xs sm:text-sm font-bold leading-snug line-clamp-1" style={{ color: palette.headingColor }}>
              {tr(item.title)}
            </h3>
            {item.caption && !compactPreview && (
              <p className="text-[11px] line-clamp-1" style={{ color: palette.captionColor }}>
                {tr(item.caption)}
              </p>
            )}
          </div>
        )}
      </article>
    );
  };

  const featuredItem = filteredItems[activeFeaturedIdx % Math.max(1, filteredItems.length)] || allItems[0];
  const leftSide = filteredItems.filter((_, i) => i !== activeFeaturedIdx % filteredItems.length).slice(0, 2);
  const rightSide = filteredItems.filter((_, i) => i !== activeFeaturedIdx % filteredItems.length).slice(2, 4);

  return (
    <section
      ref={sectionRef}
      id="work-gallery"
      style={{
        backgroundColor: palette.background,
        paddingTop: compactPreview ? '24px' : `${activeSettings.paddingYpx}px`,
        paddingBottom: compactPreview ? '24px' : `${activeSettings.paddingYpx}px`,
        ['--sr-card-zoom' as string]: String(activeSettings.zoomIntensity || 1.04),
      }}
      className="relative border-b border-black/10 dark:border-white/10 overflow-hidden transition-colors duration-200"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col items-center text-center max-w-3xl mx-auto space-y-3">
          <p
            className="font-display text-xs font-semibold tracking-[0.16em] uppercase"
            style={{ color: palette.accentColor }}
          >
            {tr('S.R. Associates Visual Portfolio')}
          </p>
          <h2
            className="font-display text-3xl sm:text-5xl font-bold tracking-tight leading-[1.08] text-balance"
            style={{ color: palette.headingColor }}
          >
            {tr(activeSettings.heading)}
          </h2>
          <p
            className="text-sm sm:text-base leading-relaxed max-w-2xl"
            style={{ color: palette.descriptionColor }}
          >
            {tr(activeSettings.subtitle)}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            {effectiveStyle !== 'editorial-bento' && (
              <button
                type="button"
                onClick={() => setUserPaused((p) => !p)}
                aria-label={isFlowPlaying ? 'Pause gallery flow' : 'Play gallery flow'}
                style={{
                  borderColor: palette.cardBorder,
                  backgroundColor: palette.cardBackground,
                  color: palette.headingColor,
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap"
              >
                {isFlowPlaying ? (
                  <Pause className="w-3.5 h-3.5" style={{ color: palette.accentColor }} data-keep-color="true" />
                ) : (
                  <Play className="w-3.5 h-3.5" style={{ color: palette.accentColor }} data-keep-color="true" />
                )}
                <span>{isFlowPlaying ? 'Pause Motion' : 'Play Motion'}</span>
              </button>
            )}

            {activeSettings.showButton && !compactPreview && (
              <Link
                to="/gallery"
                style={{
                  backgroundColor: palette.accentColor,
                  color: resolvedTheme === 'light' ? '#FFFFFF' : '#050A12',
                }}
                className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-opacity hover:opacity-90 whitespace-nowrap"
              >
                <span>{tr(activeSettings.buttonText || t('gallery.viewFull'))}</span>
                <ArrowRight className="w-3.5 h-3.5" data-keep-color="true" />
              </Link>
            )}
          </div>
        </div>

        {activeSettings.showCategoryFilter && !compactPreview && (
          <div
            role="tablist"
            aria-label="Filter gallery by survey category"
            className="flex items-center justify-start sm:justify-center gap-1.5 overflow-x-auto pb-1 no-scrollbar"
          >
            {filterOrder.map((cat) => {
              const active = selectedCat === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setSelectedCat(cat);
                    setActiveFeaturedIdx(0);
                  }}
                  style={
                    active
                      ? {
                          backgroundColor: palette.accentColor,
                          color: resolvedTheme === 'light' ? '#FFFFFF' : '#050A12',
                          borderColor: palette.accentColor,
                        }
                      : {
                          backgroundColor: palette.cardBackground,
                          color: palette.captionColor,
                          borderColor: palette.cardBorder,
                        }
                  }
                  className="shrink-0 whitespace-nowrap rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors"
                >
                  {labelFor(cat)}
                </button>
              );
            })}
          </div>
        )}

        {filteredItems.length === 0 ? (
          <div
            className="rounded-2xl border border-dashed p-10 text-center space-y-2 max-w-xl mx-auto"
            style={{
              borderColor: palette.cardBorder,
              backgroundColor: palette.cardBackground,
            }}
          >
            <p className="font-display text-base font-bold" style={{ color: palette.headingColor }}>
              {tr('No gallery photographs uploaded yet')}
            </p>
            <p className="text-xs leading-relaxed" style={{ color: palette.descriptionColor }}>
              {tr('Upload project photographs from Admin → Gallery to display them here automatically.')}
            </p>
          </div>
        ) : (
          <>
            {effectiveStyle === 'flow-horizontal' && (
              <div
                className={`relative overflow-hidden ${canAnimateLoop ? 'sr-flow-mask-h' : ''} ${
                  activeSettings.pauseOnHover ? 'sr-flow-hover-pause' : ''
                } ${entranceClass}`}
              >
                <div
                  className={
                    canAnimateLoop
                      ? `sr-flow-track-h ${hAnimClass}`
                      : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 justify-items-stretch items-start'
                  }
                  style={{
                    gap: '18px',
                    animationDuration: canAnimateLoop ? `${durationSec}s` : undefined,
                  }}
                >
                  {(canAnimateLoop ? [...filteredItems, ...filteredItems] : filteredItems).map((item, idx) =>
                    renderCard(item, idx, canAnimateLoop ? { width: compactPreview ? '240px' : '320px' } : { width: '100%' })
                  )}
                </div>
              </div>
            )}

            {effectiveStyle === 'flow-vertical' && !canAnimateLoop && (
              <div
                className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 items-start ${entranceClass}`}
              >
                {filteredItems.map((item, idx) => renderCard(item, idx, { width: '100%' }))}
              </div>
            )}

            {effectiveStyle === 'flow-vertical' && canAnimateLoop && (
              <div
                className={`relative overflow-hidden sr-flow-mask-v ${
                  activeSettings.pauseOnHover ? 'sr-flow-hover-pause' : ''
                } ${entranceClass}`}
                style={{ height: compactPreview ? '380px' : '580px' }}
              >
                <div
                  className="grid h-full"
                  style={{
                    gridTemplateColumns: `repeat(${verticalColumns.length}, minmax(0, 1fr))`,
                    gap: '18px',
                  }}
                >
                  {verticalColumns.map((col, colIdx) => {
                    const animDir = colIdx % 2 === 0 ? vPrimaryClass : vAltClass;
                    const colDuration = Number((durationSec * (1 + colIdx * 0.14)).toFixed(2));
                    return (
                      <div key={`vcol-${colIdx}`} className="relative overflow-hidden h-full">
                        <div
                          className={`sr-flow-track-v ${animDir}`}
                          style={{
                            gap: '18px',
                            animationDuration: `${colDuration}s`,
                          }}
                        >
                          {col.map((item, idx) => renderCard(item, idx))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}

        {effectiveStyle === 'editorial-bento' && featuredItem && (
          <div className={`space-y-6 ${entranceClass}`}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              <div className="hidden lg:flex lg:col-span-3 flex-col gap-5 justify-between">
                {leftSide.map((it, i) => renderCard(it, i))}
              </div>

              <div className="lg:col-span-6">
                {renderCard(featuredItem, activeFeaturedIdx, {
                  boxShadow: `0 22px 48px -18px rgba(0, 0, 0, ${activeSettings.hoverShadowIntensity})`,
                })}
              </div>

              <div className="hidden lg:flex lg:col-span-3 flex-col gap-5 justify-between">
                {rightSide.map((it, i) => renderCard(it, i + 2))}
              </div>
            </div>

            {filteredItems.length > 1 && (
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setActiveFeaturedIdx((i) => (i - 1 + filteredItems.length) % filteredItems.length)
                  }
                  aria-label="Previous featured photograph"
                  style={{
                    borderColor: palette.cardBorder,
                    backgroundColor: palette.cardBackground,
                    color: palette.headingColor,
                  }}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border"
                >
                  <ChevronLeft className="w-4 h-4" data-keep-color="true" />
                </button>
                <span className="text-xs font-medium tabular-nums" style={{ color: palette.descriptionColor }}>
                  {(activeFeaturedIdx % filteredItems.length) + 1} / {filteredItems.length}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveFeaturedIdx((i) => (i + 1) % filteredItems.length)}
                  aria-label="Next featured photograph"
                  style={{
                    borderColor: palette.cardBorder,
                    backgroundColor: palette.cardBackground,
                    color: palette.headingColor,
                  }}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border"
                >
                  <ChevronRight className="w-4 h-4" data-keep-color="true" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <FullscreenImageViewer
        items={filteredItems}
        activeIndex={viewerIndex}
        onClose={() => setViewerIndex(null)}
        onChangeIndex={setViewerIndex}
      />
    </section>
  );
};
