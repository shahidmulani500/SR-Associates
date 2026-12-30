import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Expand,
  MapPin,
  X,
  ZoomIn,
  ZoomOut,
  Images,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import type { GalleryCategoryItem, GalleryImageItem } from '../../types/platform';

export const WorkGallerySection: React.FC = () => {
  const { cmsConfig, cmsPreviewMode, isAdmin } = useApp();
  const [categories, setCategories] = useState<GalleryCategoryItem[]>([]);
  const [images, setImages] = useState<GalleryImageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | 'all'>('all');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [zoomed, setZoomed] = useState(false);

  const touchStartX = useRef<number | null>(null);

  const loadGallery = useCallback(async () => {
    try {
      const qs = cmsPreviewMode === 'draft' && isAdmin ? '?preview=draft' : '';
      const res = await fetch(`/api/gallery/public${qs}`, { credentials: 'include' });
      if (!res.ok) return;
      const data = (await res.json()) as {
        categories?: GalleryCategoryItem[];
        images?: GalleryImageItem[];
      };
      if (Array.isArray(data.categories)) setCategories(data.categories);
      if (Array.isArray(data.images)) setImages(data.images);
    } catch {
      // ignore offline error cleanly
    } finally {
      setLoading(false);
    }
  }, [cmsPreviewMode, isAdmin]);

  useEffect(() => {
    void loadGallery();
    const onRealtime = () => void loadGallery();
    window.addEventListener('sr:realtime', onRealtime);
    return () => window.removeEventListener('sr:realtime', onRealtime);
  }, [loadGallery]);

  const catMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const filteredImages = useMemo(() => {
    if (selectedCategoryId === 'all') return images;
    return images.filter((img) => img.categoryId === selectedCategoryId);
  }, [images, selectedCategoryId]);

  const openLightbox = (imageId: number) => {
    const idx = filteredImages.findIndex((i) => i.id === imageId);
    setLightboxIdx(idx >= 0 ? idx : 0);
    setZoomed(false);
  };

  const closeLightbox = () => {
    setLightboxIdx(null);
    setZoomed(false);
  };

  const prevLightbox = useCallback(() => {
    setLightboxIdx((prev) => {
      if (prev === null || filteredImages.length === 0) return null;
      return (prev - 1 + filteredImages.length) % filteredImages.length;
    });
    setZoomed(false);
  }, [filteredImages.length]);

  const nextLightbox = useCallback(() => {
    setLightboxIdx((prev) => {
      if (prev === null || filteredImages.length === 0) return null;
      return (prev + 1) % filteredImages.length;
    });
    setZoomed(false);
  }, [filteredImages.length]);

  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeLightbox();
      else if (e.key === 'ArrowLeft') prevLightbox();
      else if (e.key === 'ArrowRight') nextLightbox();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIdx, prevLightbox, nextLightbox]);

  const activeLightboxItem =
    lightboxIdx !== null && filteredImages[lightboxIdx] ? filteredImages[lightboxIdx] : null;

  const hasDemoTemplates = filteredImages.some((i) => i.isDemo);

  return (
    <section
      id="work-gallery"
      className="relative bg-[#000000] border-b border-[#242424] py-14 lg:py-20 overflow-hidden"
    >
      <div
        className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 h-[320px] w-[760px] rounded-full blur-[130px] opacity-20"
        style={{ background: 'radial-gradient(circle, #168BFF 0%, transparent 70%)' }}
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Editorial Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="max-w-2xl space-y-2.5">
            <p className="font-display text-[11px] font-bold uppercase tracking-[0.22em] text-[#00C8FF]">
              3D Surveying Showcase &amp; Gallery
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
              {cmsConfig.galleryTitle || 'Explore Our Surveying Work'}
            </h2>
            <p className="text-sm sm:text-base text-[#A1A1AA] leading-relaxed">
              {cmsConfig.gallerySubtitle ||
                'Discover how precision, technology, and expertise come together in every surveying project.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-[#A1A1AA]">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#242424] bg-[#0A0A0A] px-3 py-2">
              <Images className="w-3.5 h-3.5 text-[#168BFF]" />
              {filteredImages.length} {filteredImages.length === 1 ? 'Visual' : 'Visuals'} across{' '}
              {categories.length} Categories
            </span>
            {hasDemoTemplates && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#242424] bg-[#050505] px-3 py-2 text-[#A1A1AA]">
                <Sparkles className="w-3.5 h-3.5 text-[#00C8FF]" />
                Template visuals clearly marked · Upload real field photos in Admin CMS
              </span>
            )}
          </div>
        </div>

        {/* 9-Category Filter Bar (Sharp minimalist tabs, mobile horizontally scrollable) */}
        <div
          data-no-swipe="true"
          className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-[#242424] scrollbar-none"
          role="tablist"
          aria-label="Surveying work categories"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedCategoryId === 'all'}
            onClick={() => setSelectedCategoryId('all')}
            className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all border ${
              selectedCategoryId === 'all'
                ? 'border-[#168BFF] bg-[#168BFF]/15 text-white'
                : 'border-transparent bg-transparent text-[#A1A1AA] hover:text-white hover:bg-[#0A0A0A]'
            }`}
          >
            All Categories ({images.length})
          </button>

          {categories.map((cat) => {
            const count = images.filter((i) => i.categoryId === cat.id).length;
            const active = selectedCategoryId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategoryId(cat.id)}
                className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all border ${
                  active
                    ? 'border-[#168BFF] bg-[#168BFF]/15 text-white'
                    : 'border-transparent bg-transparent text-[#A1A1AA] hover:text-white hover:bg-[#0A0A0A]'
                }`}
              >
                {cat.title} <span className="text-[10px] opacity-70 tabular-nums">({count})</span>
              </button>
            );
          })}
        </div>

        {/* Selected Category Description */}
        {selectedCategoryId !== 'all' && catMap.get(selectedCategoryId)?.description && (
          <p className="text-xs text-[#A1A1AA] border-l-2 border-[#168BFF] pl-3">
            {catMap.get(selectedCategoryId)?.description}
          </p>
        )}

        {/* Asymmetric 3D Perspective Grid (Desktop Grid / Mobile Swipe Strip) */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[1, 2, 3].map((s) => (
              <div
                key={s}
                className="h-72 rounded-2xl border border-[#242424] bg-[#0A0A0A] animate-pulse"
              />
            ))}
          </div>
        ) : filteredImages.length === 0 ? (
          <div className="rounded-2xl border border-[#242424] bg-[#0A0A0A] p-12 text-center space-y-3">
            <Images className="w-10 h-10 text-[#168BFF] mx-auto" />
            <h3 className="font-display text-xl font-bold text-white">
              Project Gallery – Explore Our Surveying Work
            </h3>
            <p className="text-xs sm:text-sm text-[#A1A1AA] max-w-md mx-auto">
              No project gallery photographs have been published yet. Authorized administrators can upload JPG, JPEG, PNG, or WebP site photos inside Admin Console → Website CMS.
            </p>
            {isAdmin && (
              <Link
                to="/admin"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#168BFF] px-4 py-2.5 text-xs font-semibold text-white mt-2"
              >
                Open Admin CMS to Upload Gallery Photos
              </Link>
            )}
          </div>
        ) : (
          <div className="perspective-stage">
            <div className="flex sm:grid sm:grid-cols-2 lg:grid-cols-12 gap-5 overflow-x-auto sm:overflow-visible snap-x snap-mandatory pb-2 sm:pb-0">
              {filteredImages.map((img, idx) => {
                const cat = catMap.get(img.categoryId);
                const catCount = images.filter((other) => other.categoryId === img.categoryId).length;
                const spanClass =
                  selectedCategoryId === 'all' && (idx === 0 || idx === 3)
                    ? 'lg:col-span-6'
                    : 'lg:col-span-4';

                return (
                  <article
                    key={img.id}
                    className={`gallery-card-3d snap-start shrink-0 w-[85vw] sm:w-auto ${spanClass} group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[#242424] bg-[#0A0A0A] hover:border-[#168BFF]/70`}
                  >
                    <button
                      type="button"
                      onClick={() => openLightbox(img.id)}
                      className="relative aspect-[16/10] w-full overflow-hidden bg-[#050505] text-left focus:outline-none"
                      aria-label={`Inspect ${img.projectTitle}`}
                    >
                      <img
                        src={img.imageUrl}
                        alt={img.projectTitle}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.06]"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#000000]/90 via-transparent to-black/25" />

                      <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-black/75 border border-[#242424] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#00C8FF] backdrop-blur-sm">
                          {cat?.title || 'Survey Work'}
                        </span>
                        {img.isDemo && (
                          <span className="rounded bg-black/75 border border-[#242424] px-2 py-1 text-[10px] font-medium text-[#A1A1AA] backdrop-blur-sm">
                            Sample Visual
                          </span>
                        )}
                      </div>

                      <span className="absolute top-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#242424] bg-black/75 text-white opacity-90 group-hover:border-[#168BFF] group-hover:text-[#00C8FF] transition-colors backdrop-blur-sm">
                        <Expand className="w-3.5 h-3.5" />
                      </span>
                    </button>

                    <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-1.5">
                        <h3 className="font-display text-base sm:text-lg font-bold text-white group-hover:text-[#168BFF] transition-colors">
                          {img.projectTitle}
                        </h3>
                        <p className="text-xs text-[#A1A1AA] line-clamp-2 leading-relaxed">
                          {img.caption}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-[#242424]/80 flex items-center justify-between gap-2 text-[11px]">
                        <span className="inline-flex items-center gap-1 text-[#A1A1AA] truncate">
                          <MapPin className="w-3 h-3 text-[#168BFF] shrink-0" />
                          {img.location}
                        </span>
                        <button
                          type="button"
                          onClick={() => openLightbox(img.id)}
                          className="shrink-0 font-semibold text-[#00C8FF] hover:text-white transition-colors"
                        >
                          {catCount > 1 ? `View More (${catCount})` : 'View Full →'}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Full-Screen Interactive Lightbox Modal */}
      {activeLightboxItem && lightboxIdx !== null && (
        <div
          data-no-swipe="true"
          className="fixed inset-0 z-50 flex flex-col bg-black/95 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label={activeLightboxItem.projectTitle}
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
            const dx = endX - touchStartX.current;
            touchStartX.current = null;
            if (Math.abs(dx) > 48) {
              if (dx < 0) nextLightbox();
              else prevLightbox();
            }
          }}
        >
          {/* Top Bar */}
          <div className="flex items-center justify-between gap-3 border-b border-[#242424] bg-[#050505] px-4 sm:px-6 py-3">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#00C8FF]">
                {catMap.get(activeLightboxItem.categoryId)?.title || 'Gallery'} ·{' '}
                <span className="tabular-nums text-[#A1A1AA]">
                  {lightboxIdx + 1} / {filteredImages.length}
                </span>
              </p>
              <h3 className="font-display text-sm sm:text-base font-bold text-white truncate">
                {activeLightboxItem.projectTitle}
              </h3>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setZoomed((z) => !z)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#242424] bg-[#0A0A0A] px-3 py-1.5 text-xs font-semibold text-white hover:border-[#168BFF]"
                aria-label={zoomed ? 'Reset zoom' : 'Zoom in'}
              >
                {zoomed ? <ZoomOut className="w-3.5 h-3.5" /> : <ZoomIn className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{zoomed ? '100%' : 'Zoom'}</span>
              </button>
              <button
                type="button"
                onClick={closeLightbox}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#242424] bg-[#0A0A0A] text-white hover:border-[#168BFF]"
                aria-label="Close lightbox"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Center Canvas */}
          <div className="relative flex-1 flex items-center justify-center overflow-auto p-4 sm:p-8">
            <button
              type="button"
              onClick={prevLightbox}
              aria-label="Previous image"
              className="absolute left-3 sm:left-6 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#242424] bg-black/80 text-white hover:border-[#168BFF] hover:text-[#00C8FF]"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <img
              src={activeLightboxItem.imageUrl}
              alt={activeLightboxItem.projectTitle}
              className={`max-h-[72vh] rounded-xl border border-[#242424] object-contain transition-transform duration-300 ${
                zoomed ? 'scale-150 cursor-zoom-out' : 'scale-100 cursor-zoom-in'
              }`}
              onClick={() => setZoomed((z) => !z)}
            />

            <button
              type="button"
              onClick={nextLightbox}
              aria-label="Next image"
              className="absolute right-3 sm:right-6 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#242424] bg-black/80 text-white hover:border-[#168BFF] hover:text-[#00C8FF]"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          {/* Bottom Caption Bar */}
          <div className="border-t border-[#242424] bg-[#050505] px-4 sm:px-6 py-3.5 text-xs flex flex-wrap items-center justify-between gap-3">
            <p className="text-[#A1A1AA] max-w-3xl">{activeLightboxItem.caption}</p>
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1 text-white font-medium">
                <MapPin className="w-3.5 h-3.5 text-[#168BFF]" />
                {activeLightboxItem.location}
              </span>
              {activeLightboxItem.isDemo && (
                <span className="rounded border border-[#242424] bg-[#111111] px-2 py-0.5 text-[10px] text-[#A1A1AA]">
                  Sample Visual Template
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
