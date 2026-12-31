import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Compass,
  Images,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  Rows3,
  Video,
} from 'lucide-react';
import { fetchPublicGalleryCached, subscribeGalleryCache } from '../lib/galleryCache';
import {
  fetchPublishedFirestoreMedia,
  GALLERY_PORTFOLIO_CATEGORIES,
  normalizeCategoryLabel,
  type FirebaseGalleryMediaItem,
  type GalleryPortfolioCategory,
} from '../lib/galleryFirebase';
import { FieldworkImageCard } from '../components/gallery/FieldworkImageCard';
import {
  FullscreenImageViewer,
  type ViewerImageItem,
} from '../components/gallery/FullscreenImageViewer';
import type { GalleryCategoryItem, GalleryImageItem } from '../types/platform';

interface UnifiedGalleryItem {
  id: string;
  url: string;
  title: string;
  category: GalleryPortfolioCategory;
  location?: string;
  caption?: string;
  date?: string;
  focalPosition?: string;
  featured?: boolean;
  sortOrder: number;
}

/**
 * Public Visitor Gallery — dynamically combines published records from Firebase
 * Cloud Storage / Firestore (`gallery_media`) and `/api/gallery/public`.
 * Strictly separates still photography from field videos and displays edge-to-edge images.
 */
export const GalleryPage: React.FC = () => {
  const [categories, setCategories] = useState<GalleryCategoryItem[]>([]);
  const [apiImages, setApiImages] = useState<GalleryImageItem[]>([]);
  const [fbImages, setFbImages] = useState<FirebaseGalleryMediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<'All Work' | GalleryPortfolioCategory>('All Work');
  const [viewMode, setViewMode] = useState<'editorial' | 'grid' | 'carousel'>('editorial');
  const [mediaTab, setMediaTab] = useState<'images' | 'videos'>('images');
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  const stripRef = useRef<HTMLDivElement | null>(null);

  const loadGallery = useCallback(async (force = false) => {
    try {
      const [apiRes, fbRes] = await Promise.allSettled([
        fetchPublicGalleryCached(force, false),
        fetchPublishedFirestoreMedia(),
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

  const catMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const galleryImages = useMemo<UnifiedGalleryItem[]>(() => {
    const merged: UnifiedGalleryItem[] = [];
    const seenUrls = new Set<string>();

    for (const item of fbImages) {
      if (!item.published || !item.downloadUrl) continue;
      if (seenUrls.has(item.downloadUrl)) continue;
      seenUrls.add(item.downloadUrl);
      merged.push({
        id: `fb-${item.id}`,
        url: item.downloadUrl,
        title: item.title,
        category: item.category,
        location: item.location || undefined,
        caption: item.caption || undefined,
        date: item.dateOfWork || undefined,
        focalPosition: item.focalPosition || undefined,
        featured: Boolean(item.featured),
        sortOrder: item.sortOrder,
      });
    }

    for (const img of apiImages) {
      const placements =
        img.assignedSections && img.assignedSections.length > 0
          ? img.assignedSections
          : ['gallery'];
      if (!placements.includes('gallery') && !placements.includes('field_operations')) continue;
      if (!img.imageUrl || seenUrls.has(img.imageUrl)) continue;
      seenUrls.add(img.imageUrl);
      const rawCat = catMap.get(img.categoryId)?.title || img.surveyType || '';
      merged.push({
        id: `api-${img.id}`,
        url: img.imageUrl,
        title: img.projectTitle,
        category: normalizeCategoryLabel(rawCat),
        location: img.location || undefined,
        caption: img.caption || img.projectName || undefined,
        date: img.dateOfWork || undefined,
        focalPosition: img.focalPosition || undefined,
        sortOrder: 500 + (typeof img.sortOrder === 'number' ? img.sortOrder : img.id),
      });
    }

    return merged.sort((a, b) => a.sortOrder - b.sortOrder);
  }, [fbImages, apiImages, catMap]);

  const filteredImages = useMemo(() => {
    if (selectedCategory === 'All Work') return galleryImages;
    return galleryImages.filter((img) => img.category === selectedCategory);
  }, [galleryImages, selectedCategory]);

  const viewerItems = useMemo<ViewerImageItem[]>(
    () =>
      filteredImages.map((item) => ({
        id: item.id,
        url: item.url,
        title: item.title,
        category: item.category,
        location: item.location,
        date: item.date,
        caption: item.caption,
      })),
    [filteredImages]
  );

  const filterTabs: Array<'All Work' | GalleryPortfolioCategory> = [
    'All Work',
    ...GALLERY_PORTFOLIO_CATEGORIES,
  ];

  const scrollCarousel = (direction: -1 | 1) => {
    const el = stripRef.current;
    if (!el) return;
    const distance = Math.max(300, Math.round(el.clientWidth * 0.8));
    el.scrollBy({ left: direction * distance, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#FFF9F2] dark:bg-[#000000] text-[#1C1612] dark:text-white transition-colors duration-200">
      {/* Editorial Page Header */}
      <section className="relative overflow-hidden border-b border-[#EAD8C5] dark:border-[#242424] bg-[#FDF1E6]/70 dark:bg-[#050505] py-14 sm:py-16">
        <div className="pointer-events-none absolute inset-0 bg-coord-grid opacity-30 dark:opacity-40" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-4">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#8C6521] dark:text-[#38BDF8]">
            <Camera className="w-3.5 h-3.5" />
            <span>Explore Our Surveying Work</span>
          </div>

          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#181411] dark:text-white max-w-3xl">
            Precision in Every Measurement. Confidence in Every Project.
          </h1>

          <p className="text-base sm:text-lg text-[#5B4B3D] dark:text-[#A1A1AA] max-w-2xl leading-relaxed">
            Browse verified field photography across total station setups, DGPS/GNSS baselines, land demarcation, topographical surveys, equipment, and site operations.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <Link
              to="/contact"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-[#168BFF] dark:hover:bg-[#0E74E0] px-5 py-2.5 text-xs font-bold text-white shadow-sm transition-colors"
            >
              Request a Survey Quote
            </Link>
            <Link
              to="/services"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] px-4 py-2.5 text-xs font-semibold text-[#181411] dark:text-white hover:border-[#C48A3A] dark:hover:border-[#0E7490] transition-colors"
            >
              <Layers className="w-3.5 h-3.5 text-[#8C6521] dark:text-[#38BDF8]" />
              View Survey Services
            </Link>
          </div>

          {/* Strict Separation: Image Gallery vs Video Gallery */}
          <div className="pt-3 flex flex-wrap items-center gap-2" role="tablist" aria-label="Gallery media type">
            <button
              type="button"
              role="tab"
              aria-selected={mediaTab === 'images'}
              onClick={() => setMediaTab('images')}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition-colors ${
                mediaTab === 'images'
                  ? 'border-[#181411] dark:border-[#168BFF] bg-[#181411] dark:bg-[#168BFF] text-white shadow-sm'
                  : 'border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] text-[#181411] dark:text-zinc-300 hover:border-[#C48A3A]'
              }`}
            >
              <Images className="w-3.5 h-3.5" />
              Image Gallery ({galleryImages.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mediaTab === 'videos'}
              onClick={() => setMediaTab('videos')}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition-colors ${
                mediaTab === 'videos'
                  ? 'border-[#181411] dark:border-[#168BFF] bg-[#181411] dark:bg-[#168BFF] text-white shadow-sm'
                  : 'border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] text-[#181411] dark:text-zinc-300 hover:border-[#C48A3A]'
              }`}
            >
              <Video className="w-3.5 h-3.5" />
              Video Gallery
            </button>
          </div>
        </div>
      </section>

      {mediaTab === 'videos' ? (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
          <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-8 sm:p-12 text-center space-y-3 shadow-sm">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FDF1E6] dark:bg-[#168BFF]/15 border border-[#EAD8C5] dark:border-[#168BFF]/30">
              <Video className="w-6 h-6 text-[#8C6521] dark:text-[#38BDF8]" />
            </span>
            <h2 className="font-display text-lg font-bold text-[#181411] dark:text-white">
              Field Video Gallery
            </h2>
            <p className="text-sm text-[#5B4B3D] dark:text-[#A1A1AA] max-w-xl mx-auto leading-relaxed">
              Field videos are kept separate from still photographs so media never mixes in one view. Verified surveying videos uploaded by S.R. Associates will appear here with muted preview and full-screen player controls.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setMediaTab('images')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#181411] dark:bg-[#168BFF] px-4 py-2 text-xs font-bold text-white"
              >
                <Images className="w-3.5 h-3.5" />
                Browse Image Gallery
              </button>
            </div>
          </div>
        </section>
      ) : (
        <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
          {/* 7 Portfolio Category Filters & View Switcher */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#EAD8C5] dark:border-[#242424] pb-4">
            <div
              className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0 no-scrollbar"
              role="tablist"
              aria-label="Filter gallery by survey category"
            >
              {filterTabs.map((tab) => {
                const count =
                  tab === 'All Work'
                    ? galleryImages.length
                    : galleryImages.filter((i) => i.category === tab).length;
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
                    }}
                    className={`whitespace-nowrap px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                      active
                        ? 'border-[#181411] dark:border-[#168BFF] bg-[#181411] dark:bg-[#168BFF] text-white'
                        : 'border-transparent text-[#5B4B3D] dark:text-[#A1A1AA] hover:text-[#181411] dark:hover:text-white hover:bg-[#F5EFE6] dark:hover:bg-[#111620]'
                    }`}
                  >
                    {tab}
                    {count > 0 && <span className="ml-1.5 opacity-75 tabular-nums">({count})</span>}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
              <div className="flex items-center gap-2 text-xs text-[#5B4B3D] dark:text-[#A1A1AA] tabular-nums">
                <Images className="w-4 h-4 text-[#8C6521] dark:text-[#38BDF8]" />
                <span>
                  {filteredImages.length} {filteredImages.length === 1 ? 'Photograph' : 'Photographs'}
                </span>
              </div>

              {filteredImages.length > 0 && (
                <div className="inline-flex items-center rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('editorial')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      viewMode === 'editorial'
                        ? 'bg-[#181411] dark:bg-[#168BFF] text-white'
                        : 'text-[#5B4B3D] dark:text-[#A1A1AA]'
                    }`}
                  >
                    <LayoutDashboard className="w-3.5 h-3.5" />
                    Editorial
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      viewMode === 'grid'
                        ? 'bg-[#181411] dark:bg-[#168BFF] text-white'
                        : 'text-[#5B4B3D] dark:text-[#A1A1AA]'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    Grid
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('carousel')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      viewMode === 'carousel'
                        ? 'bg-[#181411] dark:bg-[#168BFF] text-white'
                        : 'text-[#5B4B3D] dark:text-[#A1A1AA]'
                    }`}
                  >
                    <Rows3 className="w-3.5 h-3.5" />
                    Carousel
                  </button>
                </div>
              )}
            </div>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center py-24 space-y-3">
              <div className="h-8 w-8 rounded-full border-2 border-[#181411] dark:border-[#168BFF] border-t-transparent animate-spin" />
              <p className="text-xs text-[#5B4B3D] dark:text-[#A1A1AA]">Loading gallery collection…</p>
            </div>
          ) : filteredImages.length === 0 ? (
            <div className="relative rounded-3xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] text-center p-10 sm:p-16 space-y-5 max-w-2xl mx-auto shadow-sm">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#EAD8C5] dark:border-[#168BFF]/40 bg-[#FDF1E6] dark:bg-[#168BFF]/10 text-[#8C6521] dark:text-[#38BDF8]">
                <Compass className="w-8 h-8" />
              </div>

              <div className="space-y-2">
                <h2 className="font-display text-2xl font-bold tracking-tight text-[#181411] dark:text-white">
                  {selectedCategory === 'All Work'
                    ? 'Project Gallery'
                    : `No ${selectedCategory} Photos Yet`}
                </h2>
                <p className="text-sm text-[#5B4B3D] dark:text-[#A1A1AA] max-w-md mx-auto leading-relaxed">
                  Published surveying photographs uploaded by the S.R. Associates team will appear here automatically.
                </p>
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                {selectedCategory !== 'All Work' && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('All Work')}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FDF1E6] dark:bg-[#111111] px-5 py-2.5 text-xs font-semibold text-[#181411] dark:text-white"
                  >
                    View All Categories
                  </button>
                )}
                <Link
                  to="/services"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-[#168BFF] dark:hover:bg-[#0E74E0] px-5 py-2.5 text-xs font-bold text-white transition-colors"
                >
                  Explore Services
                </Link>
                <Link
                  to="/contact"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FDF1E6] dark:bg-[#111111] px-5 py-2.5 text-xs font-semibold text-[#181411] dark:text-white hover:border-[#C48A3A] dark:hover:border-[#0E7490] transition-colors"
                >
                  Contact Our Team
                </Link>
              </div>
            </div>
          ) : viewMode === 'editorial' ? (
            <div className="space-y-6">
              {filteredImages.length >= 3 ? (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                  <div className="lg:col-span-7 min-h-[300px] sm:min-h-[420px]">
                    <FieldworkImageCard
                      item={filteredImages[0]}
                      onOpen={() => setViewerIndex(0)}
                      fitMode="cover"
                      captionPosition="overlay"
                      aspectClass="aspect-[4/3] lg:aspect-auto lg:h-full"
                      featured
                      enable3DTilt
                      eager
                    />
                  </div>
                  <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-5">
                    {filteredImages.slice(1, 3).map((item, offset) => (
                      <FieldworkImageCard
                        key={item.id}
                        item={item}
                        onOpen={() => setViewerIndex(offset + 1)}
                        fitMode="cover"
                        captionPosition="overlay"
                        aspectClass="aspect-[16/10]"
                        enable3DTilt
                        eager
                      />
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {(filteredImages.length >= 3 ? filteredImages.slice(3) : filteredImages).map(
                  (item, offset) => {
                    const realIdx = filteredImages.length >= 3 ? offset + 3 : offset;
                    const isWideFeature = offset % 5 === 0 && filteredImages.length > 6;
                    return (
                      <div
                        key={item.id}
                        className={isWideFeature ? 'sm:col-span-2 lg:col-span-2' : ''}
                      >
                        <FieldworkImageCard
                          item={item}
                          onOpen={() => setViewerIndex(realIdx)}
                          fitMode="cover"
                          captionPosition="overlay"
                          aspectClass={isWideFeature ? 'aspect-[16/9]' : 'aspect-[4/3]'}
                          enable3DTilt
                          eager={realIdx < 6}
                        />
                      </div>
                    );
                  }
                )}
              </div>
            </div>
          ) : viewMode === 'carousel' ? (
            <div className="relative">
              {filteredImages.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => scrollCarousel(-1)}
                    aria-label="Scroll previous"
                    className="hidden sm:inline-flex absolute -left-3 top-1/2 -translate-y-1/2 z-10 h-10 w-10 items-center justify-center rounded-full border border-[#EAD8C5] dark:border-[#242424] bg-white/95 dark:bg-[#0A0A0A]/95 text-[#181411] dark:text-white shadow-md hover:border-[#C48A3A] dark:hover:border-[#0E7490]"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollCarousel(1)}
                    aria-label="Scroll next"
                    className="hidden sm:inline-flex absolute -right-3 top-1/2 -translate-y-1/2 z-10 h-10 w-10 items-center justify-center rounded-full border border-[#EAD8C5] dark:border-[#242424] bg-white/95 dark:bg-[#0A0A0A]/95 text-[#181411] dark:text-white shadow-md hover:border-[#C48A3A] dark:hover:border-[#0E7490]"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}

              <div
                ref={stripRef}
                data-no-swipe="true"
                className="flex gap-5 overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar pb-2"
              >
                {filteredImages.map((item, idx) => (
                  <div
                    key={item.id}
                    className="snap-start shrink-0 w-[85vw] sm:w-[340px] lg:w-[380px]"
                  >
                    <FieldworkImageCard
                      item={item}
                      onOpen={() => setViewerIndex(idx)}
                      fitMode="contain"
                      captionPosition="overlay"
                      aspectClass="aspect-[4/3]"
                      enable3DTilt
                      eager={idx < 3}
                    />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredImages.map((item, idx) => (
                <FieldworkImageCard
                  key={item.id}
                  item={item}
                  onOpen={() => setViewerIndex(idx)}
                  fitMode="cover"
                  captionPosition="below"
                  aspectClass="aspect-[4/3]"
                  enable3DTilt
                  eager={idx < 6}
                />
              ))}
            </div>
          )}
        </main>
      )}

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
