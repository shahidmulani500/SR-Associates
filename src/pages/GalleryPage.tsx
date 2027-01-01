import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Expand,
  Film,
  Images,
  LayoutGrid,
  MapPin,
  Rows3,
  Video,
} from 'lucide-react';
import { fetchPublicGalleryCached, subscribeGalleryCache } from '../lib/galleryCache';
import {
  fetchPublishedFirestoreMedia,
  GALLERY_PORTFOLIO_CATEGORIES,
  isVideoContentType,
  normalizeCategoryLabel,
  type FirebaseGalleryMediaItem,
} from '../lib/galleryFirebase';
import {
  FullscreenImageViewer,
  type ViewerImageItem,
} from '../components/gallery/FullscreenImageViewer';
import { AdaptiveImage } from '../components/ui/AdaptiveImage';
import { useAutoTranslate } from '../lib/autoTranslate';
import { useT } from '../lib/i18n';
import type { GalleryCategoryItem, GalleryImageItem } from '../types/platform';

interface UnifiedGalleryItem {
  id: string;
  url: string;
  title: string;
  category: string;
  location?: string;
  caption?: string;
  date?: string;
  focalPosition?: string;
  featured?: boolean;
  isVideo: boolean;
  contentType?: string;
  sortOrder: number;
}

const PAGE_SIZE = 16;

export const GalleryPage: React.FC = () => {
  const t = useT();
  const [categories, setCategories] = useState<GalleryCategoryItem[]>([]);
  const [apiImages, setApiImages] = useState<GalleryImageItem[]>([]);
  const [fbImages, setFbImages] = useState<FirebaseGalleryMediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('All Work');
  const [viewMode, setViewMode] = useState<'masonry' | 'carousel'>('masonry');
  const [mediaTab, setMediaTab] = useState<'all' | 'images' | 'videos'>('all');
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const stripRef = useRef<HTMLDivElement | null>(null);

  const loadGallery = useCallback(async (force = false) => {
    try {
      const [apiRes, fbRes] = await Promise.allSettled([
        fetchPublicGalleryCached(force, false),
        fetchPublishedFirestoreMedia(force),
      ]);
      if (apiRes.status === 'fulfilled') {
        setCategories(apiRes.value.categories);
        setApiImages(apiRes.value.images);
      }
      if (fbRes.status === 'fulfilled') {
        setFbImages(fbRes.value);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadGallery(false);
    const unsub = subscribeGalleryCache((payload) => {
      setCategories(payload.categories);
      setApiImages(payload.images);
      setLoading(false);
    });
    const onRealtime = () => void loadGallery(true);
    window.addEventListener('sr:realtime', onRealtime);
    return () => {
      unsub();
      window.removeEventListener('sr:realtime', onRealtime);
    };
  }, [loadGallery]);

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  // STRICT: Only admin-uploaded Gallery media (exact sort order synced with Admin → Gallery)
  const allMedia = useMemo<UnifiedGalleryItem[]>(() => {
    const merged: UnifiedGalleryItem[] = [];
    const seenUrls = new Set<string>();

    const sortedFb = [...fbImages].sort((a, b) => a.sortOrder - b.sortOrder);
    for (const item of sortedFb) {
      if (!item.published || item.archived || !item.downloadUrl) continue;
      if (item.section !== 'gallery' && item.section !== 'both') continue;
      if (seenUrls.has(item.downloadUrl)) continue;
      seenUrls.add(item.downloadUrl);
      const cleanTitle = (item.title || '').trim();
      const rawCaption = (item.caption || '').trim();
      const cleanCaption =
        rawCaption && rawCaption.toLowerCase() !== cleanTitle.toLowerCase() ? rawCaption : undefined;
      merged.push({
        id: `fb-${item.id}`,
        url: item.downloadUrl,
        title: cleanTitle || item.title,
        category: normalizeCategoryLabel(item.category),
        location: item.location || undefined,
        caption: cleanCaption,
        date: item.dateOfWork || undefined,
        focalPosition: item.focalPosition || undefined,
        featured: Boolean(item.featured),
        isVideo: isVideoContentType(item.contentType, item.downloadUrl),
        contentType: item.contentType || undefined,
        sortOrder: item.sortOrder,
      });
    }

    const sortedApi = [...apiImages].sort(
      (a, b) =>
        (typeof a.sortOrder === 'number' ? a.sortOrder : a.id) -
        (typeof b.sortOrder === 'number' ? b.sortOrder : b.id)
    );
    for (const img of sortedApi) {
      const placements =
        img.assignedSections && img.assignedSections.length > 0
          ? img.assignedSections
          : ['gallery'];
      if (!placements.includes('gallery')) continue;
      if (!img.imageUrl || seenUrls.has(img.imageUrl)) continue;
      seenUrls.add(img.imageUrl);
      const cleanTitle = (img.projectTitle || '').trim();
      const rawCaption = (img.caption || '').trim();
      const cleanCaption =
        rawCaption && rawCaption.toLowerCase() !== cleanTitle.toLowerCase() ? rawCaption : undefined;
      const catObj = catMap.get(img.categoryId);
      const fallbackCatTitle =
        catObj && catObj.slug !== 'total-station-survey' && catObj.slug !== 'general-gallery'
          ? catObj.title
          : '';
      merged.push({
        id: `api-${img.id}`,
        url: img.imageUrl,
        title: cleanTitle || img.projectTitle,
        category: normalizeCategoryLabel(img.surveyType || fallbackCatTitle),
        location: img.location || undefined,
        caption: cleanCaption,
        date: img.dateOfWork || undefined,
        focalPosition: img.focalPosition || undefined,
        isVideo: isVideoContentType(img.mimeType, img.imageUrl),
        contentType: img.mimeType || undefined,
        sortOrder: 10000 + (typeof img.sortOrder === 'number' ? img.sortOrder : img.id),
      });
    }

    return merged.sort((a, b) => a.sortOrder - b.sortOrder);
  }, [fbImages, apiImages, catMap]);

  const galleryImages = useMemo(() => allMedia.filter((m) => !m.isVideo), [allMedia]);
  const galleryVideos = useMemo(() => allMedia.filter((m) => m.isVideo), [allMedia]);

  const filterTabs = useMemo<string[]>(() => {
    const source = mediaTab === 'videos' ? galleryVideos : mediaTab === 'images' ? galleryImages : allMedia;
    const activeSet = new Set(source.map((m) => (m.category || '').trim()).filter(Boolean));
    const ordered: string[] = GALLERY_PORTFOLIO_CATEGORIES.filter((cat) => activeSet.has(cat));
    activeSet.forEach((cat) => {
      if (!ordered.includes(cat)) ordered.push(cat);
    });
    return ordered.length > 0 ? ['All Work', ...ordered] : ['All Work'];
  }, [allMedia, galleryImages, galleryVideos, mediaTab]);

  useEffect(() => {
    if (selectedCategory !== 'All Work' && !filterTabs.includes(selectedCategory)) {
      setSelectedCategory('All Work');
    }
  }, [filterTabs, selectedCategory]);

  const filteredImages = useMemo(() => {
    if (selectedCategory === 'All Work') return galleryImages;
    return galleryImages.filter((img) => img.category === selectedCategory);
  }, [galleryImages, selectedCategory]);

  const filteredVideos = useMemo(() => {
    if (selectedCategory === 'All Work') return galleryVideos;
    return galleryVideos.filter((v) => v.category === selectedCategory);
  }, [galleryVideos, selectedCategory]);

  const shownImages = useMemo(
    () => filteredImages.slice(0, visibleCount),
    [filteredImages, visibleCount]
  );

  // Automatic translation for all dynamic gallery text
  const textsToTranslate = useMemo(() => {
    const arr: string[] = [];
    allMedia.forEach((item) => {
      arr.push(item.title);
      if (item.category) arr.push(item.category);
      if (item.caption) arr.push(item.caption);
      if (item.location) arr.push(item.location);
    });
    return arr;
  }, [allMedia]);
  const tr = useAutoTranslate(textsToTranslate);

  const viewerItems = useMemo<ViewerImageItem[]>(
    () =>
      filteredImages.map((item) => ({
        id: item.id,
        url: item.url,
        title: tr(item.title),
        category: item.category ? tr(item.category) : undefined,
        location: item.location ? tr(item.location) : undefined,
        date: item.date,
        caption: item.caption ? tr(item.caption) : undefined,
      })),
    [filteredImages, tr]
  );

  const scrollCarousel = useCallback((direction: -1 | 1) => {
    const el = stripRef.current;
    if (!el) return;
    const distance = Math.max(280, Math.round(el.clientWidth * 0.78));
    el.scrollBy({ left: direction * distance, behavior: 'smooth' });
  }, []);

  const renderEditorialPhotoCard = (
    item: UnifiedGalleryItem,
    idx: number,
    isCarousel = false
  ) => {
    // Architectural masonry rhythm: alternate subtle aspect guidance before natural ratio loads
    const initialAspect = idx % 5 === 0 ? '4 / 5' : idx % 3 === 0 ? '3 / 2' : '4 / 3';
    return (
      <figure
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
        onMouseMove={(e) => {
          if (typeof window !== 'undefined' && window.matchMedia('(hover: none)').matches) return;
          const r = e.currentTarget.getBoundingClientRect();
          const px = (e.clientX - r.left) / r.width - 0.5;
          const py = (e.clientY - r.top) / r.height - 0.5;
          e.currentTarget.style.transform = `perspective(950px) rotateX(${(-py * 3.5).toFixed(2)}deg) rotateY(${(px * 3.5).toFixed(2)}deg) translateY(-3px)`;
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.transform =
            'perspective(950px) rotateX(0deg) rotateY(0deg) translateY(0px)';
        }}
        style={{
          transition:
            'transform 260ms cubic-bezier(0.16, 1, 0.3, 1), border-color 240ms ease, box-shadow 260ms ease',
        }}
        className={`group cursor-pointer overflow-hidden border border-[#E4D8C6] dark:border-[#1E2430] bg-white dark:bg-[#0B0F17] hover:border-[#B88435] dark:hover:border-[#38BDF8] shadow-[0_6px_24px_-14px_rgba(24,20,17,0.18)] hover:shadow-[0_18px_40px_-18px_rgba(24,20,17,0.34)] dark:hover:shadow-[0_18px_44px_-18px_rgba(14,165,233,0.22)] rounded-2xl ${
          isCarousel
            ? 'snap-start shrink-0 w-[82vw] sm:w-[300px] lg:w-[340px] flex flex-col'
            : 'break-inside-avoid mb-5 inline-block w-full align-top'
        }`}
      >
        <div className="relative overflow-hidden bg-[#F3EDE3] dark:bg-[#070A10]">
          <AdaptiveImage
            src={item.url}
            alt={tr(item.title)}
            initialAspect={isCarousel ? '4 / 3' : initialAspect}
            minRatio={0.68}
            maxRatio={2.05}
            naturalFlow={!isCarousel}
            maxHeightPx={isCarousel ? 280 : 480}
            loading={idx < 6 ? 'eager' : 'lazy'}
            imgClassName="transition-transform duration-500 ease-out group-hover:scale-[1.025]"
          />
          <span
            aria-hidden="true"
            className="absolute top-3 right-3 h-8 w-8 rounded-full bg-[#181411]/70 dark:bg-black/70 text-white border border-white/20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200 backdrop-blur-sm"
          >
            <Expand className="w-3.5 h-3.5" />
          </span>
        </div>

        <figcaption className="px-4 py-3.5 border-t border-[#EEE4D5] dark:border-[#1A202D] space-y-1.5">
          <h3 className="font-display text-[15px] font-bold tracking-tight text-[#181411] dark:text-white leading-snug">
            {tr(item.title)}
          </h3>
          {item.caption &&
            item.caption.trim() &&
            item.caption.trim().toLowerCase() !== item.title.trim().toLowerCase() && (
              <p className="text-xs text-[#64513F] dark:text-[#94A3B8] leading-relaxed">
                {tr(item.caption)}
              </p>
            )}
          {(item.category?.trim() || item.date) && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#966B22] dark:text-[#38BDF8] pt-0.5">
              {item.category?.trim() ? <span className="truncate">{tr(item.category)}</span> : <span />}
              {item.date && (
                <span className="shrink-0 font-mono text-[10px] font-normal text-[#8E7763] dark:text-[#64748B]">
                  {item.date}
                </span>
              )}
            </div>
          )}
          {item.location && item.location.trim() && (
            <p className="inline-flex items-center gap-1 text-[11px] text-[#64513F] dark:text-[#94A3B8] pt-0.5">
              <MapPin className="w-3 h-3 shrink-0 text-[#966B22] dark:text-[#38BDF8]" />
              <span className="truncate">{tr(item.location)}</span>
            </p>
          )}
        </figcaption>
      </figure>
    );
  };

  const renderVideoCard = (vid: UnifiedGalleryItem, idx: number) => (
    <article
      key={vid.id}
      className="group overflow-hidden rounded-2xl border border-[#D8CBB8] dark:border-[#1F2736] bg-[#141210] dark:bg-[#070B12] text-white shadow-[0_14px_34px_-18px_rgba(0,0,0,0.55)] hover:border-[#C5923C] dark:hover:border-[#38BDF8] transition-colors flex flex-col"
    >
      <div className="relative aspect-video w-full bg-black flex items-center justify-center overflow-hidden">
        <video
          src={vid.url}
          controls
          preload={idx < 2 ? 'metadata' : 'none'}
          playsInline
          className="h-full w-full object-contain"
        />
      </div>
      <div className="p-4 space-y-1.5 border-t border-white/10">
        <h3 className="font-display text-sm sm:text-[15px] font-bold leading-snug">
          {tr(vid.title)}
        </h3>
        {vid.caption &&
          vid.caption.trim() &&
          vid.caption.trim().toLowerCase() !== vid.title.trim().toLowerCase() && (
            <p className="text-xs text-white/70 leading-relaxed">{tr(vid.caption)}</p>
          )}
        {vid.category?.trim() && (
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#E6B85C] dark:text-[#38BDF8] flex items-center gap-1.5 pt-0.5">
            <Film className="w-3 h-3 shrink-0" />
            <span className="truncate">{tr(vid.category)}</span>
          </p>
        )}
        {vid.location && vid.location.trim() && (
          <p className="inline-flex items-center gap-1 text-[11px] text-white/70 pt-0.5">
            <MapPin className="w-3 h-3 shrink-0 text-[#E6B85C] dark:text-[#38BDF8]" />
            <span className="truncate">{tr(vid.location)}</span>
          </p>
        )}
      </div>
    </article>
  );

  const showPhotos = mediaTab === 'all' || mediaTab === 'images';
  const showVideos = mediaTab === 'all' || mediaTab === 'videos';
  const hasAnyMedia = filteredImages.length > 0 || filteredVideos.length > 0;

  return (
    <div className="min-h-screen bg-[#F9F6F0] dark:bg-[#05070C] text-[#181411] dark:text-white transition-colors duration-200">
      <main className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-7">
        {/* Clean Minimal Portfolio Toolbar — Zero introductory headings */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4D8C6] dark:border-[#1E2430] pb-4">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Gallery media filter">
            {(
              [
                { id: 'all' as const, label: t('gallery.all'), count: allMedia.length, icon: Compass },
                { id: 'images' as const, label: t('gallery.photos'), count: galleryImages.length, icon: Images },
                { id: 'videos' as const, label: t('gallery.videos'), count: galleryVideos.length, icon: Video },
              ]
            ).map((tab) => {
              const Icon = tab.icon;
              const active = mediaTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setMediaTab(tab.id);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition-all whitespace-nowrap ${
                    active
                      ? 'border-[#181411] dark:border-[#0EA5E9] bg-[#181411] dark:bg-[#0EA5E9] text-white shadow-sm'
                      : 'border-[#E4D8C6] dark:border-[#1E2430] bg-white dark:bg-[#0B0F17] text-[#3E3227] dark:text-zinc-300 hover:border-[#B88435] dark:hover:border-[#38BDF8]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  <span className="tabular-nums opacity-70">{tab.count}</span>
                </button>
              );
            })}
          </div>

          {showPhotos && filteredImages.length > 0 && (
            <div className="inline-flex items-center rounded-xl border border-[#E4D8C6] dark:border-[#1E2430] bg-white dark:bg-[#0B0F17] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('masonry')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  viewMode === 'masonry'
                    ? 'bg-[#181411] dark:bg-[#0EA5E9] text-white'
                    : 'text-[#5B4B3D] dark:text-[#94A3B8]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                {t('gallery.grid')}
              </button>
              <button
                type="button"
                onClick={() => setViewMode('carousel')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  viewMode === 'carousel'
                    ? 'bg-[#181411] dark:bg-[#0EA5E9] text-white'
                    : 'text-[#5B4B3D] dark:text-[#94A3B8]'
                }`}
              >
                <Rows3 className="w-3.5 h-3.5" />
                {t('gallery.carousel')}
              </button>
            </div>
          )}
        </div>

        {/* Category Filter Strip (Only shown when > 1 category present) */}
        {filterTabs.length > 1 && (
          <div
            className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar"
            role="tablist"
            aria-label="Filter gallery by category"
          >
            {filterTabs.map((tab) => {
              const source =
                mediaTab === 'videos' ? galleryVideos : mediaTab === 'images' ? galleryImages : allMedia;
              const count = tab === 'All Work' ? source.length : source.filter((i) => i.category === tab).length;
              const active = selectedCategory === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setSelectedCategory(tab);
                    setViewerIndex(null);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className={`whitespace-nowrap px-3.5 py-1.5 text-xs font-semibold rounded-lg border-b-2 transition-colors ${
                    active
                      ? 'border-[#B88435] dark:border-[#38BDF8] text-[#181411] dark:text-white'
                      : 'border-transparent text-[#6A5746] dark:text-[#94A3B8] hover:text-[#181411] dark:hover:text-white'
                  }`}
                >
                  {tab === 'All Work' ? t('common.all') : tr(tab)}{' '}
                  <span className="opacity-60 tabular-nums text-[11px]">{count}</span>
                </button>
              );
            })}
          </div>
        )}

        {loading ? (
          <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-5">
            {[220, 290, 195, 250, 240, 180, 280, 220].map((h, i) => (
              <div
                key={i}
                className="break-inside-avoid mb-5 rounded-2xl border border-[#E4D8C6] dark:border-[#1E2430] bg-white dark:bg-[#0B0F17] overflow-hidden"
              >
                <div
                  className="bg-[#EFE6D8]/70 dark:bg-[#141A26] animate-pulse"
                  style={{ height: `${h}px` }}
                />
                <div className="p-4 space-y-2">
                  <div className="h-2.5 w-20 rounded bg-[#EFE6D8] dark:bg-[#1E2430]" />
                  <div className="h-4 w-3/4 rounded bg-[#EFE6D8] dark:bg-[#1E2430]" />
                </div>
              </div>
            ))}
          </div>
        ) : !hasAnyMedia ? (
          <div className="rounded-3xl border border-[#E4D8C6] dark:border-[#1E2430] bg-white dark:bg-[#0B0F17] text-center p-10 sm:p-16 space-y-5 max-w-2xl mx-auto shadow-sm">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#E4D8C6] dark:border-[#0EA5E9]/40 bg-[#F3EDE3] dark:bg-[#0EA5E9]/10 text-[#966B22] dark:text-[#38BDF8]">
              {mediaTab === 'videos' ? <Video className="w-8 h-8" /> : <Compass className="w-8 h-8" />}
            </div>
            <div className="space-y-2">
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#181411] dark:text-white">
                {mediaTab === 'videos' ? t('gallery.noVideosTitle') : t('gallery.emptyTitle')}
              </h2>
              <p className="text-sm text-[#6A5746] dark:text-[#94A3B8] max-w-md mx-auto leading-relaxed">
                {mediaTab === 'videos' ? t('gallery.noVideosDesc') : t('gallery.emptyDesc')}
              </p>
            </div>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              {mediaTab === 'videos' && galleryImages.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setMediaTab('images')}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#181411] dark:bg-[#0EA5E9] px-5 py-2.5 text-xs font-bold text-white"
                >
                  <Images className="w-3.5 h-3.5" />
                  {t('gallery.browsePhotos')}
                </button>
              ) : (
                <>
                  <Link
                    to="/projects"
                    className="inline-flex items-center gap-2 rounded-xl bg-[#181411] dark:bg-[#0EA5E9] px-5 py-2.5 text-xs font-bold text-white"
                  >
                    {t('nav.projects')}
                  </Link>
                  <Link
                    to="/contact"
                    className="inline-flex items-center gap-2 rounded-xl border border-[#E4D8C6] dark:border-[#1E2430] bg-[#F9F6F0] dark:bg-[#111827] px-5 py-2.5 text-xs font-semibold text-[#181411] dark:text-white"
                  >
                    {t('nav.contact')}
                  </Link>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-12">
            {/* Photographs — Asymmetric Editorial Masonry Portfolio */}
            {showPhotos && filteredImages.length > 0 && (
              <section aria-label={t('gallery.photos')} className="space-y-5">
                {mediaTab === 'all' && filteredVideos.length > 0 && (
                  <div className="flex items-baseline justify-between border-b border-[#E4D8C6]/70 dark:border-[#1E2430] pb-2">
                    <h2 className="font-display text-sm font-bold uppercase tracking-[0.18em] text-[#5B4B3D] dark:text-[#94A3B8] inline-flex items-center gap-2">
                      <Images className="w-4 h-4 text-[#B88435] dark:text-[#38BDF8]" />
                      {t('gallery.photos')}
                    </h2>
                    <span className="text-xs font-mono text-[#8E7763] dark:text-[#64748B]">
                      {filteredImages.length}
                    </span>
                  </div>
                )}

                {viewMode === 'carousel' ? (
                  <div className="relative">
                    {filteredImages.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() => scrollCarousel(-1)}
                          aria-label="Scroll previous"
                          className="hidden sm:inline-flex absolute -left-3 top-1/2 -translate-y-1/2 z-10 h-10 w-10 items-center justify-center rounded-full border border-[#E4D8C6] dark:border-[#1E2430] bg-white/95 dark:bg-[#0B0F17]/95 text-[#181411] dark:text-white shadow-md"
                        >
                          <ChevronLeft className="w-5 h-5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => scrollCarousel(1)}
                          aria-label="Scroll next"
                          className="hidden sm:inline-flex absolute -right-3 top-1/2 -translate-y-1/2 z-10 h-10 w-10 items-center justify-center rounded-full border border-[#E4D8C6] dark:border-[#1E2430] bg-white/95 dark:bg-[#0B0F17]/95 text-[#181411] dark:text-white shadow-md"
                        >
                          <ChevronRight className="w-5 h-5" />
                        </button>
                      </>
                    )}
                    <div
                      ref={stripRef}
                      data-no-swipe="true"
                      className="flex gap-5 overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar pb-2 items-start"
                    >
                      {filteredImages.map((item, idx) => renderEditorialPhotoCard(item, idx, true))}
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-5">
                      {shownImages.map((item, idx) => renderEditorialPhotoCard(item, idx, false))}
                    </div>
                    {filteredImages.length > visibleCount && (
                      <div className="flex justify-center pt-2">
                        <button
                          type="button"
                          onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                          className="rounded-xl bg-[#181411] dark:bg-[#0EA5E9] px-7 py-2.5 text-xs font-bold text-white hover:opacity-90"
                        >
                          {t('common.loadMore')}
                        </button>
                      </div>
                    )}
                  </>
                )}
              </section>
            )}

            {/* Field Videos — Visually Distinct Cinema Strip */}
            {showVideos && filteredVideos.length > 0 && (
              <section aria-label={t('gallery.videos')} className="space-y-5">
                {mediaTab === 'all' && filteredImages.length > 0 && (
                  <div className="flex items-baseline justify-between border-b border-[#E4D8C6]/70 dark:border-[#1E2430] pb-2">
                    <h2 className="font-display text-sm font-bold uppercase tracking-[0.18em] text-[#5B4B3D] dark:text-[#94A3B8] inline-flex items-center gap-2">
                      <Video className="w-4 h-4 text-[#B88435] dark:text-[#38BDF8]" />
                      {t('gallery.videos')}
                    </h2>
                    <span className="text-xs font-mono text-[#8E7763] dark:text-[#64748B]">
                      {filteredVideos.length}
                    </span>
                  </div>
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filteredVideos.map((vid, idx) => renderVideoCard(vid, idx))}
                </div>
              </section>
            )}
          </div>
        )}
      </main>

      <FullscreenImageViewer
        items={viewerItems}
        activeIndex={viewerIndex}
        onClose={() => setViewerIndex(null)}
        onChangeIndex={setViewerIndex}
      />
    </div>
  );
};

export default GalleryPage;
