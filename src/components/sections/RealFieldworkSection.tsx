import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Expand, MapPin } from 'lucide-react';
import { fetchPublicGalleryCached, subscribeGalleryCache } from '../../lib/galleryCache';
import { fetchPublishedFirestoreMedia, normalizeCategoryLabel } from '../../lib/galleryFirebase';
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
import { AdaptiveImage } from '../ui/AdaptiveImage';
import type { FieldworkCardItem } from '../gallery/FieldworkImageCard';
import type { GalleryImageItem } from '../../types/platform';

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
  const [apiImages, setApiImages] = useState<GalleryImageItem[]>([]);
  const [fsItems, setFsItems] = useState<RenderedFieldworkCard[]>([]);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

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
      setApiImages(payload.images);
    });
    const unsubControl = subscribeControlUpdates((key) => {
      if (!previewFullConfig && (key === 'fieldwork' || key === 'fieldwork_config' || key === 'all')) {
        void fetchControlModule('fieldwork', { mode, force: true }).then((next) => {
          setFullConfig(next);
        });
      }
    });
    const onRealtime = () => void loadData(true);
    window.addEventListener('sr:realtime', onRealtime);
    return () => {
      unsubCache();
      unsubControl();
      window.removeEventListener('sr:realtime', onRealtime);
    };
  }, [loadData, mode, previewFullConfig]);


  const fieldworkItems = useMemo<RenderedFieldworkCard[]>(() => {
    // 1. All items configured inside Real Fieldwork Manager (archived or unpublished URLs act as explicit exclusions too)
    const managedAll = [...(activeConfig.items || [])].sort((a, b) => a.sortOrder - b.sortOrder);
    const managedUrlSet = new Set(managedAll.map((i) => i.url));

    const activeManaged: RenderedFieldworkCard[] = managedAll
      .filter((i) => !i.archived && i.published !== false)
      .map((i) => {
        const cleanTitle = (i.title || '').trim();
        const rawCaption = (i.caption || '').trim();
        const cleanCaption =
          rawCaption && rawCaption.toLowerCase() !== cleanTitle.toLowerCase() ? rawCaption : undefined;
        return {
          id: i.id,
          url: i.url,
          title: cleanTitle || i.title,
          category: normalizeCategoryLabel(i.category),
          location: i.location || undefined,
          caption: cleanCaption,
          date: i.date || undefined,
          focalPosition: i.focalPosition || 'center',
          altText: i.altText || i.title,
          style: i.style || DEFAULT_PER_IMAGE_STYLE,
        };
      });

    // 2. Append any dynamic Firestore/API field_operations uploads that aren't already in managedAll
    const fromApi: RenderedFieldworkCard[] = apiImages
      .filter((img) => (img.assignedSections || []).includes('field_operations'))
      .map((img) => {
        const cleanTitle = (img.projectTitle || '').trim();
        const rawCaption = (img.caption || '').trim();
        const cleanCaption =
          rawCaption && rawCaption.toLowerCase() !== cleanTitle.toLowerCase() ? rawCaption : undefined;
        return {
          id: `api-${img.id}`,
          url: img.imageUrl,
          title: cleanTitle || img.projectTitle,
          category: normalizeCategoryLabel(img.surveyType),
          location: img.location || undefined,
          caption: cleanCaption,
          date: img.dateOfWork || undefined,
          focalPosition: img.focalPosition || 'center',
          altText: img.projectTitle,
          style: { ...DEFAULT_PER_IMAGE_STYLE },
        };
      });

    const seen = new Set<string>(managedAll.map((i) => i.url));
    const extras: RenderedFieldworkCard[] = [];
    for (const entry of [...fsItems, ...fromApi]) {
      if (!entry.url || seen.has(entry.url) || managedUrlSet.has(entry.url)) continue;
      seen.add(entry.url);
      extras.push(entry);
    }

    return [...activeManaged, ...extras];
  }, [activeConfig.items, apiImages, fsItems]);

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

  const renderTile = (item: RenderedFieldworkCard, idx: number, _tall = false, _horizontal = false) => {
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
    const shadowAlpha = st.shadowIntensity ?? activeConfig.hoverShadowIntensity ?? 0.2;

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
          boxShadow: shadowAlpha > 0 ? `0 10px 26px -14px rgba(0, 0, 0, ${shadowAlpha})` : undefined,
        }}
        className={`group overflow-hidden border transition-all cursor-pointer flex flex-col hover:border-[#B88435] dark:hover:border-[#38BDF8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B88435] ${alignMargin}`}
      >
        {/* Full-width zero-crop photograph container */}
        <div
          className="relative w-full overflow-hidden"
          style={{
            padding: imgPadding,
            backgroundColor: resolvedTheme === 'light' ? '#EFE8DC' : '#0E131D',
          }}
        >
          <AdaptiveImage
            src={item.url}
            alt={item.altText || item.title}
            initialAspect="4 / 3"
            naturalFlow
            loading={idx < 4 ? 'eager' : 'lazy'}
            className="w-full"
            imgClassName="transition-transform duration-300 ease-out group-hover:scale-[1.02]"
          />

          <span
            aria-hidden="true"
            className="absolute top-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white border border-white/15 opacity-85 group-hover:opacity-100 transition-opacity"
          >
            <Expand className="w-3.5 h-3.5" data-keep-color="true" />
          </span>
        </div>

        {/* Clean stacked title, description, optional category & optional location strictly BELOW the photograph */}
        {st.showCaption !== false && (
          <div
            className="px-4 py-4 sm:px-5 flex flex-col gap-1.5 border-t"
            style={{ borderColor: pal.cardBorder }}
          >
            <h3
              className="font-display text-base sm:text-lg font-bold leading-snug"
              style={{ color: pal.headingColor }}
            >
              {item.title}
            </h3>
            {activeConfig.showCaptions &&
              item.caption &&
              item.caption.trim() &&
              item.caption.trim().toLowerCase() !== item.title.trim().toLowerCase() && (
                <p
                  className="text-xs sm:text-sm leading-relaxed"
                  style={{ color: pal.descriptionColor }}
                >
                  {item.caption}
                </p>
              )}
            {item.category && item.category.trim() && (
              <p
                className="text-[10px] font-semibold uppercase tracking-wider pt-0.5"
                style={{ color: pal.eyebrowColor }}
              >
                {item.category}
              </p>
            )}
            {activeConfig.showLocations && item.location && item.location.trim() && (
              <p
                className="inline-flex items-center gap-1 text-[11px] font-medium pt-0.5"
                style={{ color: pal.descriptionColor }}
              >
                <MapPin className="w-3 h-3 shrink-0" style={{ color: pal.eyebrowColor }} />
                <span>{item.location}</span>
              </p>
            )}
          </div>
        )}
      </article>
    );
  };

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
        ) : (
          <div
            className={`grid grid-cols-1 sm:grid-cols-2 ${colsClass} items-start`}
            style={{ gap: `${Math.max(16, activeConfig.gapPx || 20)}px` }}
          >
            {fieldworkItems.map((it, i) => renderTile(it, i))}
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
