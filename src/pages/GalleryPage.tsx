import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Compass,
  Expand,
  Images,
  MapPin,
  PlusCircle,
  Shield,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
  Layers,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import type { GalleryCategoryItem, GalleryImageItem } from '../types/platform';

export const GalleryPage: React.FC = () => {
  const { isAdmin, openAuthModal, cmsPreviewMode, theme } = useApp();
  const navigate = useNavigate();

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
      // offline fallback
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

  const openLightbox = (idx: number) => {
    setLightboxIdx(idx);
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

  const activeImage =
    lightboxIdx !== null && filteredImages[lightboxIdx] ? filteredImages[lightboxIdx] : null;

  const isLight = theme === 'light';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#000000] text-slate-900 dark:text-white transition-colors duration-200">
      {/* Editorial Page Header */}
      <section className="relative overflow-hidden border-b border-slate-200 dark:border-[#242424] bg-white dark:bg-[#050505] py-14 sm:py-18">
        <div className="pointer-events-none absolute inset-0 bg-coord-grid opacity-25 dark:opacity-40" />
        <div
          className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 h-[340px] w-[680px] rounded-full blur-[130px] opacity-15 dark:opacity-20"
          style={{ background: 'radial-gradient(circle, #168BFF 0%, #00C8FF 40%, transparent 70%)' }}
        />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#168BFF]/30 bg-[#168BFF]/10 px-3.5 py-1 text-xs font-bold uppercase tracking-widest text-[#168BFF] dark:text-[#00C8FF]">
            <Camera className="w-3.5 h-3.5" />
            <span>Our Project Gallery</span>
          </div>

          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-white max-w-3xl">
            Precision in Every Measurement. Excellence in Every Project.
          </h1>

          <p className="text-base sm:text-lg text-slate-600 dark:text-[#A1A1AA] max-w-2xl leading-relaxed">
            Explore our land surveying activities, advanced surveying equipment, field operations and project work through photographs shared by our team.
          </p>

          {/* Quick Header Actions */}
          <div className="pt-2 flex flex-wrap items-center gap-3">
            {isAdmin ? (
              <button
                type="button"
                onClick={() => navigate('/admin')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#168BFF] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#0E74E0] transition-colors"
              >
                <Upload className="w-4 h-4" />
                Upload New Photos (Admin)
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#0A0A0A] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-[#A1A1AA] hover:border-[#168BFF] transition-colors"
              >
                <Shield className="w-3.5 h-3.5 text-[#168BFF]" />
                Team &amp; Admin Sign In
              </button>
            )}

            <Link
              to="/contact"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#0A0A0A] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-white hover:border-[#168BFF] transition-colors"
            >
              Request a Survey Quote
            </Link>
          </div>
        </div>
      </section>

      {/* Main Gallery Content Section */}
      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
        {/* Category Filters Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-[#242424] pb-5">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
            <button
              type="button"
              onClick={() => setSelectedCategoryId('all')}
              className={`rounded-lg px-3.5 py-2 text-xs font-bold whitespace-nowrap transition-all ${
                selectedCategoryId === 'all'
                  ? 'bg-[#168BFF] text-white shadow-sm'
                  : 'bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-[#242424] text-slate-700 dark:text-[#A1A1AA] hover:text-slate-900 dark:hover:text-white hover:border-[#168BFF]'
              }`}
            >
              All Categories ({images.length})
            </button>

            {categories.map((cat) => {
              const count = images.filter((i) => i.categoryId === cat.id).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategoryId(cat.id)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-bold whitespace-nowrap transition-all ${
                    selectedCategoryId === cat.id
                      ? 'bg-[#168BFF] text-white shadow-sm'
                      : 'bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-[#242424] text-slate-700 dark:text-[#A1A1AA] hover:text-slate-900 dark:hover:text-white hover:border-[#168BFF]'
                  }`}
                >
                  {cat.title} {count > 0 && `(${count})`}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-[#A1A1AA] shrink-0">
            <Images className="w-4 h-4 text-[#168BFF]" />
            <span>
              {filteredImages.length} {filteredImages.length === 1 ? 'Photograph' : 'Photographs'}
            </span>
          </div>
        </div>

        {/* Empty State vs Images Grid */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 space-y-3">
            <div className="h-8 w-8 rounded-full border-2 border-[#168BFF] border-t-transparent animate-spin" />
            <p className="text-xs text-slate-500 dark:text-[#A1A1AA]">Loading gallery collection…</p>
          </div>
        ) : filteredImages.length === 0 ? (
          /* EXACT REQUIRED EMPTY STATE UI */
          <div
            className={`relative rounded-3xl border text-center p-8 sm:p-16 space-y-6 max-w-3xl mx-auto transition-all ${
              isLight
                ? 'bg-white border-slate-200 shadow-xl'
                : 'bg-[#0A0A0A] border-[#242424] shadow-instrument'
            }`}
          >
            {/* Visual Icon Badge representing Land Surveying and Precision */}
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl border border-[#168BFF]/40 bg-[#168BFF]/10 text-[#168BFF] dark:text-[#00C8FF] shadow-inner">
              <div className="relative">
                <Compass className="w-10 h-10 animate-spin" style={{ animationDuration: '24s' }} />
                <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold">
                  +
                </span>
              </div>
            </div>

            {/* Exact Required Empty State Text */}
            <div className="space-y-2.5">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                Our Work, Our Precision
              </h2>
              <p className="font-display text-sm sm:text-base font-semibold text-[#168BFF] dark:text-[#00C8FF]">
                Explore our land surveying capabilities, field operations and project achievements.
              </p>
              <p className="text-sm text-slate-600 dark:text-[#A1A1AA] max-w-lg mx-auto leading-relaxed pt-2">
                No project gallery photographs have been published yet. Real field photography will appear here once uploaded and published by the S.R. Associates team.
              </p>
            </div>

            {/* Admin Management Button or Team Shortcut */}
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
              {isAdmin ? (
                <button
                  type="button"
                  onClick={() => navigate('/admin')}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#168BFF] to-[#00C8FF] px-6 py-3.5 text-xs sm:text-sm font-bold text-white shadow-glow hover:opacity-95 transition-opacity"
                >
                  <PlusCircle className="w-4 h-4" />
                  Open Admin Gallery Manager
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#111111] px-5 py-3 text-xs sm:text-sm font-semibold text-slate-800 dark:text-white hover:border-[#168BFF] transition-colors"
                >
                  <Shield className="w-4 h-4 text-[#168BFF]" />
                  Admin Sign In to Upload Photos
                </button>
              )}

              <Link
                to="/services"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#0A0A0A] px-5 py-3 text-xs sm:text-sm font-semibold text-slate-700 dark:text-[#A1A1AA] hover:text-slate-900 dark:hover:text-white hover:border-slate-300 dark:hover:border-[#3A3A3A] transition-colors"
              >
                <Layers className="w-4 h-4" />
                View Survey Services
              </Link>
            </div>

            {/* Predefined Categories Preview */}
            <div className="pt-6 border-t border-slate-100 dark:border-[#242424]">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-600 mb-3">
                Predefined Surveying Categories Awaiting Real Field Records:
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {categories.map((c) => (
                  <span
                    key={c.id}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#050505] px-2.5 py-1 text-[11px] text-slate-600 dark:text-[#A1A1AA]"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-[#168BFF]/70" />
                    {c.title}
                  </span>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* RESPONSIVE EDITORIAL GRID (WHEN REAL PHOTOS EXIST) */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredImages.map((img, idx) => {
              const cat = catMap.get(img.categoryId);
              return (
                <div
                  key={img.id}
                  onClick={() => openLightbox(idx)}
                  className={`group relative overflow-hidden rounded-2xl border cursor-pointer transition-all duration-300 ${
                    isLight
                      ? 'bg-white border-slate-200 hover:border-[#168BFF] shadow-sm hover:shadow-xl'
                      : 'bg-[#0A0A0A] border-[#242424] hover:border-[#168BFF] hover:shadow-instrument'
                  }`}
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-slate-900 relative">
                    <img
                      src={img.imageUrl}
                      alt={img.projectTitle}
                      className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                      loading="lazy"
                    />

                    {/* Gradient overlay on hover */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-4 text-white">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#00C8FF]">
                        {cat?.title || 'Survey Work'}
                      </span>
                      <h3 className="font-display font-bold text-sm sm:text-base leading-snug truncate">
                        {img.projectTitle}
                      </h3>
                      {img.caption && (
                        <p className="text-xs text-[#A1A1AA] line-clamp-2 mt-1">
                          {img.caption}
                        </p>
                      )}
                      {img.location && (
                        <div className="flex items-center gap-1 text-[11px] text-slate-300 mt-2">
                          <MapPin className="w-3 h-3 text-[#168BFF]" />
                          <span className="truncate">{img.location}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="p-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-display font-bold text-xs sm:text-sm text-slate-800 dark:text-white truncate">
                        {img.projectTitle}
                      </h4>
                      <Expand className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#168BFF] shrink-0 transition-colors" />
                    </div>
                    {cat && (
                      <p className="text-[11px] text-[#168BFF] dark:text-[#00C8FF] font-semibold truncate">
                        {cat.title}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Fullscreen Interactive Lightbox Modal */}
      {activeImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 backdrop-blur-md p-4"
          role="dialog"
          aria-modal="true"
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0].clientX;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return;
            const diff = e.changedTouches[0].clientX - touchStartX.current;
            if (diff > 50) prevLightbox();
            else if (diff < -50) nextLightbox();
            touchStartX.current = null;
          }}
        >
          {/* Top Control Bar */}
          <div className="absolute top-4 inset-x-4 flex items-center justify-between text-white z-10">
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-white/10 px-2.5 py-1 text-xs font-bold">
                {lightboxIdx! + 1} / {filteredImages.length}
              </span>
              <span className="text-xs text-[#A1A1AA] hidden sm:inline">
                {catMap.get(activeImage.categoryId)?.title}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setZoomed((z) => !z)}
                title={zoomed ? 'Zoom Out' : 'Zoom In'}
                className="p-2 rounded-lg bg-white/10 hover:bg-white/20 transition-colors"
              >
                {zoomed ? <ZoomOut className="w-5 h-5" /> : <ZoomIn className="w-5 h-5" />}
              </button>
              <button
                type="button"
                onClick={closeLightbox}
                title="Close Lightbox (Esc)"
                className="p-2 rounded-lg bg-white/10 hover:bg-white/20 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Navigation Arrows */}
          <button
            type="button"
            onClick={prevLightbox}
            title="Previous (Left Arrow)"
            className="absolute left-4 p-3 rounded-full bg-black/60 hover:bg-black/90 text-white border border-white/10 transition-colors z-10"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>

          <button
            type="button"
            onClick={nextLightbox}
            title="Next (Right Arrow)"
            className="absolute right-4 p-3 rounded-full bg-black/60 hover:bg-black/90 text-white border border-white/10 transition-colors z-10"
          >
            <ChevronRight className="w-6 h-6" />
          </button>

          {/* Centered Image Viewport */}
          <div className="relative max-h-[85vh] max-w-[90vw] flex flex-col items-center justify-center">
            <img
              src={activeImage.imageUrl}
              alt={activeImage.projectTitle}
              className={`max-h-[75vh] max-w-full object-contain rounded-lg transition-transform duration-300 ${
                zoomed ? 'scale-125 cursor-zoom-out' : 'cursor-zoom-in'
              }`}
              onClick={() => setZoomed((z) => !z)}
            />

            {/* Captions and Details */}
            <div className="mt-4 max-w-xl text-center space-y-1 text-white">
              <h3 className="font-display text-lg font-bold">{activeImage.projectTitle}</h3>
              {activeImage.caption && (
                <p className="text-xs sm:text-sm text-[#A1A1AA]">{activeImage.caption}</p>
              )}
              {activeImage.location && (
                <div className="inline-flex items-center gap-1 text-xs text-[#00C8FF] pt-1">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{activeImage.location}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default GalleryPage;
