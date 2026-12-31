import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Expand, MapPin } from 'lucide-react';
import { fetchPublicGalleryCached, subscribeGalleryCache } from '../../lib/galleryCache';
import { fetchPublishedFirestoreMedia } from '../../lib/galleryFirebase';
import { type FieldworkStudioSettings } from '../../lib/siteCustomization';
import {
  DEFAULT_PER_IMAGE_STYLE,
  DEFAULT_REAL_FIELDWORK_FULL_CONFIG,
  fetchControlModule,
  getModuleSync,
  subscribeControlUpdates,
} from '../../lib/websiteControlCentre';
import { useApp } from '../../contexts/AppContext';
import type { RealFieldworkFullConfig, RealFieldworkItem } from '../../types/cmsControl';
import { FullscreenImageViewer } from '../gallery/FullscreenImageViewer';
import type { FieldworkCardItem } from '../gallery/FieldworkImageCard';
import type { GalleryCategoryItem, GalleryImageItem } from '../../types/platform';

interface RealFieldworkSectionProps {
  previewSettings?: FieldworkStudioSettings;
  previewFullConfig?: RealFieldworkFullConfig;
  previewThemeMode?: 'light' | 'dark';
}

interface RenderedFieldworkCard extends FieldworkCardItem {
  style: RealFieldworkItem['style'];
  altText?: string;
}

/**
 * 100% Admin-Controlled Real Fieldwork Section ("Real Work. Real Precision.")
 * Supports full per-image replacement, upload/library/bulk, drag reordering,
 * per-card width/height/aspect/fit/alignment/radius/padding/zoom/shadow/caption styling,
 * independent Light/Dark palettes, and draft/published preview.
 */
export const RealFieldworkSection: React.FC<RealFieldworkSectionProps> = ({
  previewSettings,
  previewFullConfig,
  previewThemeMode,
}) => {
  const { theme, isAdmin, cmsPreviewMode } = useApp();
  const mode = isAdmin && cmsPreviewMode === 'draft' ? 'draft' : 'published';

  const [fullConfig, setFullConfig] = useState<RealFieldworkFullConfig>(
    () => previewFullConfig || getModuleSync('fieldwork', mode) || DEFAULT_REAL_FIELDWORK_FULL_CONFIG
  );
  const [apiCats, setApiCats] = useState<GalleryCategoryItem[]>([]);
  const [apiImages, setApiImages] = useState<GalleryImageItem[]>([]);
  const [fsItems, setFsItems] = useState<RenderedFieldworkCard[]>([]);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [broken, setBroken] = useState<Record<string, boolean>>({});

  const activeConfig = useMemo<RealFieldworkFullConfig>(() => {
    if (previewFullConfig) return previewFullConfig;
    if (previewSettings) {
      return {
        ...fullConfig,
        heading: previewSettings.heading,
        description: previewSettings.description,
        layoutMode: previewSettings.layoutMode,
        columnsDesktop: previewSettings.columnsDesktop,
        gapPx: previewSettings.gapPx,
        borderRadiusPx: previewSettings.borderRadiusPx,
        aspectRatio: previewSettings.aspectRatio,
        objectFit: previewSettings.objectFit,
        showLocations: previewSettings.showLocations,
        showCaptions: previewSettings.showCaptions,
      };
    }
    return fullConfig;
  }, [fullConfig, previewFullConfig, previewSettings]);

  const loadData = useCallback(
    async (force = false) => {
      const [apiRes, fbRes, cmsFw] = await Promise.all([
        fetchPublicGalleryCached(force, false).catch(() => ({ categories: [], images: [] })),
        fetchPublishedFirestoreMedia(force).catch(() => []),
        previewFullConfig
          ? Promise.resolve(previewFullConfig)
          : fetchControlModule('fieldwork', { mode, force }),
      ]);
      setApiCats(apiRes.categories);
      setApiImages(apiRes.images);
      setFsItems(
        fbRes
          .filter((item) => item.section === 'field_operations' || item.section === 'both')
          .map((item) => ({
            id: `fs-${item.id}`,
            url: item.downloadUrl,
            title: item.title,
            category: item.category,
            location: item.location || undefined,
            caption: item.caption || undefined,
            date: item.dateOfWork || undefined,
            focalPosition: item.focalPosition || 'center',
            style: { ...DEFAULT_PER_IMAGE_STYLE },
          }))
      );
      if (!previewFullConfig) setFullConfig(cmsFw);
    },
    [mode, previewFullConfig]
  );

  useEffect(() => {
    void loadData(false);
    const unsubCache = subscribeGalleryCache((payload) => {
      setApiCats(payload.categories);
      setApiImages(payload.images);
    });
    const unsubControl = subscribeControlUpdates((key) => {
      if (!previewFullConfig && (key === 'fieldwork' || key === 'fieldwork_config' || key === 'all')) {
        void fetchControlModule('fieldwork', { mode, force: true }).then((next) => {
          setFullConfig(next);
        });
      }
    });
    return () => {
      unsubCache();
      unsubControl();
    };
  }, [loadData, mode, previewFullConfig]);

  const catMap = useMemo(() => new Map(apiCats.map((c) => [c.id, c.title])), [apiCats]);

  const fieldworkItems = useMemo<RenderedFieldworkCard[]>(() => {
    // 1. All items configured inside Real Fieldwork Manager (archived or unpublished URLs act as explicit exclusions too)
    const managedAll = [...(activeConfig.items || [])].sort((a, b) => a.sortOrder - b.sortOrder);
    const managedUrlSet = new Set(managedAll.map((i) => i.url));

    const activeManaged: RenderedFieldworkCard[] = managedAll
      .filter((i) => !i.archived && i.published !== false)
      .map((i) => ({
        id: i.id,
        url: i.url,
        title: i.title,
        category: i.category,
        location: i.location || undefined,
        caption: i.caption || undefined,
        date: i.date || undefined,
        focalPosition: i.focalPosition || 'center',
        altText: i.altText || i.title,
        style: i.style || DEFAULT_PER_IMAGE_STYLE,
      }));

    // 2. Append any dynamic Firestore/API field_operations uploads that aren't already in managedAll
    const fromApi: RenderedFieldworkCard[] = apiImages
      .filter((img) => (img.assignedSections || []).includes('field_operations'))
      .map((img) => ({
        id: `api-${img.id}`,
        url: img.imageUrl,
        title: img.projectTitle,
        category: catMap.get(img.categoryId) || img.surveyType || 'Field Operations',
        location: img.location || undefined,
        caption: img.caption || img.projectName || undefined,
        date: img.dateOfWork || undefined,
        focalPosition: img.focalPosition || 'center',
        altText: img.projectTitle,
        style: { ...DEFAULT_PER_IMAGE_STYLE },
      }));

    const seen = new Set<string>(managedAll.map((i) => i.url));
    const extras: RenderedFieldworkCard[] = [];
    for (const entry of [...fsItems, ...fromApi]) {
      if (!entry.url || seen.has(entry.url) || managedUrlSet.has(entry.url)) continue;
      seen.add(entry.url);
      extras.push(entry);
    }

    return [...activeManaged, ...extras];
  }, [activeConfig.items, apiImages, catMap, fsItems]);

  if (activeConfig.visible === false && !previewFullConfig) {
    return null;
  }

  const resolvedTheme: 'light' | 'dark' =
    previewThemeMode ||
    (theme === 'light'
      ? 'light'
      : theme === 'dark'
      ? 'dark'
      : typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
      ? 'dark'
      : 'light');

  const pal =
    resolvedTheme === 'dark'
      ? activeConfig.darkColors || DEFAULT_REAL_FIELDWORK_FULL_CONFIG.darkColors
      : activeConfig.lightColors || DEFAULT_REAL_FIELDWORK_FULL_CONFIG.lightColors;

  const resolveAspectClass = (ratio?: string): string => {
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
      case 'auto':
        return '';
      default:
        return '';
    }
  };

  const sectionAspectStyle = resolveAspectClass(activeConfig.aspectRatio) || 'aspect-[4/3]';

  const colsClass =
    activeConfig.columnsDesktop === 2
      ? 'lg:grid-cols-2'
      : activeConfig.columnsDesktop === 4
      ? 'lg:grid-cols-4'
      : 'lg:grid-cols-3';

  const animClass =
    activeConfig.animationStyle === 'fade-up'
      ? 'sr-enter-fade-up'
      : activeConfig.animationStyle === 'scale-in'
      ? 'sr-enter-scale-in'
      : activeConfig.animationStyle === 'slide-in'
      ? 'sr-enter-slide-in'
      : '';

  const renderTile = (item: RenderedFieldworkCard, idx: number, tall = false, horizontal = false) => {
    const st = item.style || DEFAULT_PER_IMAGE_STYLE;
    const widthPct = Math.max(40, Math.min(100, st.widthPct || 100));
    const alignMargin =
      widthPct < 100
        ? st.alignment === 'left'
          ? 'mr-auto'
          : st.alignment === 'right'
          ? 'ml-auto'
          : 'mx-auto'
        : '';

    const cardRadius =
      typeof st.borderRadiusPx === 'number' ? st.borderRadiusPx : activeConfig.borderRadiusPx;
    const imgPadding = st.paddingPx && st.paddingPx > 0 ? `${st.paddingPx}px` : undefined;
    const objectFitMode = st.objectFit || activeConfig.objectFit || 'cover';
    const captionMode = st.captionPosition || activeConfig.captionPosition || 'below';
    const isOverlay = captionMode === 'overlay' && !horizontal;
    const zoomScale = st.zoomIntensity ?? activeConfig.hoverZoomIntensity ?? 1.03;
    const shadowAlpha = st.shadowIntensity ?? activeConfig.hoverShadowIntensity ?? 0.25;
    const itemAspectClass = resolveAspectClass(st.aspectRatio);

    const containerClass = horizontal
      ? 'sm:w-[44%] aspect-[4/3] sm:aspect-auto sm:min-h-[190px] shrink-0'
      : st.heightPx && st.heightPx > 0
      ? ''
      : itemAspectClass
      ? itemAspectClass
      : st.aspectRatio === 'auto'
      ? 'aspect-[4/3]'
      : tall
      ? 'flex-1 min-h-[300px] lg:min-h-[420px]'
      : sectionAspectStyle;

    return (
      <article
        key={item.id}
        role="button"
        tabIndex={0}
        onClick={() => setViewerIndex(idx)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setViewerIndex(idx);
          }
        }}
        style={{
          width: `${widthPct}%`,
          borderRadius: `${cardRadius}px`,
          backgroundColor: pal.cardBg,
          borderColor: pal.cardBorder,
          boxShadow: shadowAlpha > 0 ? `0 12px 28px -14px rgba(0, 0, 0, ${shadowAlpha})` : undefined,
          ['--sr-fw-zoom' as string]: String(zoomScale),
        }}
        className={`group h-full overflow-hidden border transition-all cursor-pointer flex ${
          horizontal ? 'flex-col sm:flex-row' : 'flex-col'
        } ${alignMargin}`}
      >
        <div
          className={`relative overflow-hidden ${isOverlay ? 'flex-1 h-full' : ''} ${containerClass}`}
          style={{
            height: st.heightPx && st.heightPx > 0 ? `${st.heightPx}px` : undefined,
            padding: imgPadding,
            backgroundColor: resolvedTheme === 'light' ? '#EAE3D8' : '#111827',
          }}
        >
          {!broken[item.url] ? (
            <img
              src={item.url}
              alt={item.altText || item.title}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setBroken((p) => ({ ...p, [item.url]: true }))}
              style={{
                objectFit: objectFitMode,
                objectPosition: item.focalPosition || 'center',
                borderRadius: st.paddingPx ? `${Math.max(4, cardRadius - 4)}px` : undefined,
              }}
              className="w-full h-full transition-transform duration-300 ease-out group-hover:scale-[var(--sr-fw-zoom)]"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center p-4 text-xs" style={{ color: pal.descriptionColor }}>
              {item.title}
            </div>
          )}

          {isOverlay && st.showCaption !== false && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/55 to-transparent p-5 pt-14 flex flex-col justify-end gap-1 text-white">
              <p className="text-[11px] font-semibold tracking-wider uppercase text-amber-300 dark:text-sky-300">
                {item.category}
              </p>
              <h3 className="font-display text-base sm:text-lg font-bold leading-snug">
                {item.title}
              </h3>
              {activeConfig.showCaptions && item.caption && (
                <p className="text-xs text-white/85 leading-relaxed line-clamp-2">
                  {item.caption}
                </p>
              )}
              {activeConfig.showLocations && item.location && (
                <p className="inline-flex items-center gap-1.5 text-[11px] text-white/75 pt-0.5">
                  <MapPin className="w-3 h-3 shrink-0" />
                  <span className="truncate">{item.location}</span>
                </p>
              )}
            </div>
          )}

          <span
            aria-hidden="true"
            className="absolute top-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white border border-white/15 opacity-80 group-hover:opacity-100 transition-opacity"
          >
            <Expand className="w-3.5 h-3.5" data-keep-color="true" />
          </span>
        </div>

        {!isOverlay && st.showCaption !== false && (
          <div className="p-5 flex-1 flex flex-col justify-center gap-2">
            <p
              className="text-[11px] font-semibold tracking-wider uppercase"
              style={{ color: pal.eyebrowColor }}
            >
              {item.category}
            </p>
            <h3
              className="font-display text-base sm:text-lg font-bold leading-snug"
              style={{ color: pal.headingColor }}
            >
              {item.title}
            </h3>
            {activeConfig.showCaptions && item.caption && (
              <p
                className="text-xs sm:text-sm leading-relaxed line-clamp-2"
                style={{ color: pal.descriptionColor }}
              >
                {item.caption}
              </p>
            )}
            {activeConfig.showLocations && item.location && (
              <p
                className="inline-flex items-center gap-1.5 text-[11px] pt-1"
                style={{ color: pal.descriptionColor }}
              >
                <MapPin className="w-3 h-3 shrink-0" />
                <span className="truncate">{item.location}</span>
              </p>
            )}
          </div>
        )}
      </article>
    );
  };

  const primary = fieldworkItems[0];
  const topRight = fieldworkItems.slice(1, 3);
  const wideRight = fieldworkItems[3];
  const remainder = fieldworkItems.slice(4);

  return (
    <section
      id="real-fieldwork"
      style={{
        backgroundColor: pal.background,
        borderColor: pal.cardBorder,
        paddingTop: `${activeConfig.paddingYpx || 72}px`,
        paddingBottom: `${activeConfig.paddingYpx || 72}px`,
      }}
      className="border-b transition-colors duration-200"
    >
      <div className={`mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10 ${animClass}`}>
        <div className="max-w-2xl space-y-2.5">
          <p
            className="font-display text-xs font-semibold uppercase tracking-[0.16em]"
            style={{ color: pal.eyebrowColor }}
          >
            {activeConfig.eyebrow || 'Field Engineering'}
          </p>
          <h2
            className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-balance"
            style={{ color: pal.headingColor }}
          >
            {activeConfig.heading}
          </h2>
          <p
            className="text-sm sm:text-base leading-relaxed"
            style={{ color: pal.descriptionColor }}
          >
            {activeConfig.description}
          </p>
        </div>

        {fieldworkItems.length === 0 ? (
          <div
            className="rounded-2xl border border-dashed p-10 text-center text-xs"
            style={{ borderColor: pal.cardBorder, color: pal.descriptionColor }}
          >
            No published fieldwork photographs right now. Publish or restore photos in Admin → Website Control Centre → Real Fieldwork.
          </div>
        ) : activeConfig.layoutMode === 'editorial' && fieldworkItems.length >= 4 ? (
          <div className="space-y-6">
            <div
              className="grid grid-cols-1 lg:grid-cols-12 items-stretch"
              style={{ gap: `${activeConfig.gapPx}px` }}
            >
              <div className="lg:col-span-5">{renderTile(primary, 0, true, false)}</div>
              <div
                className="lg:col-span-7 flex flex-col justify-between"
                style={{ gap: `${activeConfig.gapPx}px` }}
              >
                <div
                  className="grid grid-cols-1 sm:grid-cols-2 items-stretch"
                  style={{ gap: `${activeConfig.gapPx}px` }}
                >
                  {topRight.map((it, i) => renderTile(it, i + 1, false, false))}
                </div>
                {wideRight && <div>{renderTile(wideRight, 3, false, true)}</div>}
              </div>
            </div>

            {remainder.length > 0 && (
              <div
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 items-stretch"
                style={{ gap: `${activeConfig.gapPx}px` }}
              >
                {remainder.map((it, i) => renderTile(it, i + 4, false, true))}
              </div>
            )}
          </div>
        ) : (
          <div
            className={`grid grid-cols-1 sm:grid-cols-2 ${colsClass} items-stretch`}
            style={{ gap: `${activeConfig.gapPx}px` }}
          >
            {fieldworkItems.map((it, i) => renderTile(it, i, false, false))}
          </div>
        )}
      </div>

      <FullscreenImageViewer
        items={fieldworkItems}
        activeIndex={viewerIndex}
        onClose={() => setViewerIndex(null)}
        onChangeIndex={setViewerIndex}
      />
    </section>
  );
};
