import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Camera,
  ChevronLeft,
  ChevronRight,
  Compass,
  Expand,
  Images,
  Layers,
  LayoutGrid,
  MapPin,
  Rows3,
} from 'lucide-react';
import { fetchPublicGalleryCached, subscribeGalleryCache } from '../lib/galleryCache';
import { PhotoDetailsModal } from '../components/gallery/PhotoDetailsModal';
import type { GalleryCategoryItem, GalleryImageItem } from '../types/platform';

/**
 * Public Visitor Gallery — displays ONLY published photographs uploaded by the team.
 * Strictly zero admin upload controls, edit/delete actions, or admin instructions appear here.
 */
export const GalleryPage: React.FC = () => {
  const [categories, setCategories] = useState<GalleryCategoryItem[]>([]);
  const [images, setImages] = useState<GalleryImageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | 'all'>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'carousel'>('carousel');
  const [modalIdx, setModalIdx] = useState<number | null>(null);

  const stripRef = useRef<HTMLDivElement | null>(null);

  const loadGallery = useCallback(async (force = false) => {
    try {
      const data = await fetchPublicGalleryCached(force, false);
      setCategories(data.categories);
      setImages(data.images);
    } catch {
      // keep empty/cached state cleanly on offline network
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadGallery(false);
    const unsub = subscribeGalleryCache((payload) => {
      setCategories(payload.categories);
      setImages(payload.images);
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

  const galleryImages = useMemo(
    () =>
      images.filter((img) => {
        const placements =
          img.assignedSections && img.assignedSections.length > 0
            ? img.assignedSections
            : ['gallery'];
        return placements.includes('gallery') || placements.includes('field_operations');
      }),
    [images]
  );

  const filteredImages = useMemo(() => {
    if (selectedCategoryId === 'all') return galleryImages;
    return galleryImages.filter((img) => img.categoryId === selectedCategoryId);
  }, [galleryImages, selectedCategoryId]);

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
          <div className="inline-flex items-center gap-2 rounded-lg border border-[#EAD8C5] dark:border-[#168BFF]/30 bg-white dark:bg-[#168BFF]/10 px-3.5 py-1 text-xs font-bold uppercase tracking-widest text-[#B47B1B] dark:text-[#00C8FF]">
            <Camera className="w-3.5 h-3.5" />
            <span>Explore Our Surveying Work</span>
          </div>

          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#181411] dark:text-white max-w-3xl">
            Precision in Every Measurement. Confidence in Every Project.
          </h1>

          <p className="text-base sm:text-lg text-[#6E5A49] dark:text-[#A1A1AA] max-w-2xl leading-relaxed">
            Browse verified field photography across land surveys, boundary demarcations, GNSS/RTK setups, topographic mapping, and construction layout projects.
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] px-4 py-2.5 text-xs font-semibold text-[#181411] dark:text-white hover:border-[#D49B2A] dark:hover:border-[#168BFF] transition-colors"
            >
              <Layers className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#00C8FF]" />
              View Survey Services
            </Link>
          </div>
        </div>
      </section>

      {/* Main Gallery Content */}
      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
        {/* Category Filters & View Switcher */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#EAD8C5] dark:border-[#242424] pb-5">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0 no-scrollbar">
            <button
              type="button"
              onClick={() => setSelectedCategoryId('all')}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap transition-all ${
                selectedCategoryId === 'all'
                  ? 'bg-[#181411] dark:bg-[#168BFF] text-white shadow-sm'
                  : 'bg-white dark:bg-[#0A0A0A] border border-[#EAD8C5] dark:border-[#242424] text-[#6E5A49] dark:text-[#A1A1AA] hover:text-[#181411] dark:hover:text-white hover:border-[#D49B2A] dark:hover:border-[#168BFF]'
              }`}
            >
              All Categories ({galleryImages.length})
            </button>

            {categories.map((cat) => {
              const count = galleryImages.filter((i) => i.categoryId === cat.id).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategoryId(cat.id)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap transition-all ${
                    selectedCategoryId === cat.id
                      ? 'bg-[#181411] dark:bg-[#168BFF] text-white shadow-sm'
                      : 'bg-white dark:bg-[#0A0A0A] border border-[#EAD8C5] dark:border-[#242424] text-[#6E5A49] dark:text-[#A1A1AA] hover:text-[#181411] dark:hover:text-white hover:border-[#D49B2A] dark:hover:border-[#168BFF]'
                  }`}
                >
                  {cat.title} {count > 0 && `(${count})`}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
            <div className="flex items-center gap-2 text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
              <Images className="w-4 h-4 text-[#B47B1B] dark:text-[#168BFF]" />
              <span>
                {filteredImages.length} {filteredImages.length === 1 ? 'Photograph' : 'Photographs'}
              </span>
            </div>

            {filteredImages.length > 0 && (
              <div className="inline-flex items-center rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('carousel')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    viewMode === 'carousel'
                      ? 'bg-[#181411] dark:bg-[#168BFF] text-white'
                      : 'text-[#6E5A49] dark:text-[#A1A1AA]'
                  }`}
                >
                  <Rows3 className="w-3.5 h-3.5" />
                  Carousel
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    viewMode === 'grid'
                      ? 'bg-[#181411] dark:bg-[#168BFF] text-white'
                      : 'text-[#6E5A49] dark:text-[#A1A1AA]'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  Grid
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Neutral Visitor Empty State vs Published Photos */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 space-y-3">
            <div className="h-8 w-8 rounded-full border-2 border-[#181411] dark:border-[#168BFF] border-t-transparent animate-spin" />
            <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">Loading gallery collection…</p>
          </div>
        ) : filteredImages.length === 0 ? (
          <div className="relative rounded-3xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] text-center p-10 sm:p-16 space-y-5 max-w-2xl mx-auto shadow-sm">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#EAD8C5] dark:border-[#168BFF]/40 bg-[#FDF1E6] dark:bg-[#168BFF]/10 text-[#B47B1B] dark:text-[#00C8FF]">
              <Compass className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#181411] dark:text-white">
                Project Gallery
              </h2>
              <p className="text-sm text-[#6E5A49] dark:text-[#A1A1AA] max-w-md mx-auto leading-relaxed">
                Project photographs will appear here once published.
              </p>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/services"
                className="inline-flex items-center gap-2 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-[#168BFF] dark:hover:bg-[#0E74E0] px-5 py-2.5 text-xs font-bold text-white transition-colors"
              >
                Explore Services
              </Link>
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FDF1E6] dark:bg-[#111111] px-5 py-2.5 text-xs font-semibold text-[#181411] dark:text-white hover:border-[#D49B2A] dark:hover:border-[#168BFF] transition-colors"
              >
                Contact Our Team
              </Link>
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
                  className="hidden sm:inline-flex absolute -left-3 top-1/2 -translate-y-1/2 z-10 h-10 w-10 items-center justify-center rounded-full border border-[#EAD8C5] dark:border-[#242424] bg-white/95 dark:bg-[#0A0A0A]/95 text-[#181411] dark:text-white shadow-md hover:border-[#D49B2A] dark:hover:border-[#168BFF]"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollCarousel(1)}
                  aria-label="Scroll next"
                  className="hidden sm:inline-flex absolute -right-3 top-1/2 -translate-y-1/2 z-10 h-10 w-10 items-center justify-center rounded-full border border-[#EAD8C5] dark:border-[#242424] bg-white/95 dark:bg-[#0A0A0A]/95 text-[#181411] dark:text-white shadow-md hover:border-[#D49B2A] dark:hover:border-[#168BFF]"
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
              {filteredImages.map((img, idx) => {
                const cat = catMap.get(img.categoryId);
                return (
                  <article
                    key={img.id}
                    onClick={() => setModalIdx(idx)}
                    className="group snap-start shrink-0 w-[85vw] sm:w-[340px] lg:w-[380px] overflow-hidden rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] hover:border-[#D49B2A] dark:hover:border-[#168BFF] cursor-pointer transition-all duration-300 shadow-sm flex flex-col"
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden bg-[#FDF1E6] dark:bg-[#050505] relative">
                      <img
                        src={img.imageUrl}
                        alt={img.projectTitle}
                        loading="lazy"
                        decoding="async"
                        style={{ objectPosition: img.focalPosition || 'center' }}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                      <span className="absolute top-3 left-3 rounded-lg bg-[#181411]/85 border border-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                        {cat?.title || img.surveyType || 'Survey Work'}
                      </span>
                      <span className="absolute top-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-black/70 text-white border border-white/15">
                        <Expand className="w-3.5 h-3.5" />
                      </span>
                      <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                        <h3 className="font-display font-bold text-base leading-snug truncate">
                          {img.projectTitle}
                        </h3>
                        {img.location && (
                          <div className="flex items-center gap-1 text-[11px] text-white/80 mt-1">
                            <MapPin className="w-3 h-3 shrink-0" />
                            <span className="truncate">{img.location}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between gap-2 text-xs">
                      <p className="text-[#6E5A49] dark:text-[#A1A1AA] line-clamp-2">
                        {img.caption || img.projectName || 'Verified field surveying record.'}
                      </p>
                      <div className="flex items-center justify-between pt-2 border-t border-[#EAD8C5] dark:border-[#242424] text-[11px]">
                        <span className="inline-flex items-center gap-1 text-[#8E7763] dark:text-[#A1A1AA] truncate">
                          {img.dateOfWork ? (
                            <>
                              <Calendar className="w-3 h-3 shrink-0" />
                              {img.dateOfWork}
                            </>
                          ) : (
                            img.equipmentUsed || 'S.R. Associates'
                          )}
                        </span>
                        <span className="font-semibold text-[#B47B1B] dark:text-[#00C8FF]">
                          View Details →
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredImages.map((img, idx) => {
              const cat = catMap.get(img.categoryId);
              return (
                <article
                  key={img.id}
                  onClick={() => setModalIdx(idx)}
                  className="group relative overflow-hidden rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] hover:border-[#D49B2A] dark:hover:border-[#168BFF] cursor-pointer transition-all duration-300 shadow-sm flex flex-col"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[#FDF1E6] dark:bg-[#050505] relative">
                    <img
                      src={img.imageUrl}
                      alt={img.projectTitle}
                      loading="lazy"
                      decoding="async"
                      style={{ objectPosition: img.focalPosition || 'center' }}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                    <span className="absolute top-3 left-3 rounded-lg bg-[#181411]/85 border border-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                      {cat?.title || img.surveyType || 'Survey Work'}
                    </span>
                    <span className="absolute top-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-black/70 text-white border border-white/15">
                      <Expand className="w-3.5 h-3.5" />
                    </span>
                    <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                      <h3 className="font-display font-bold text-sm sm:text-base leading-snug truncate">
                        {img.projectTitle}
                      </h3>
                      {img.location && (
                        <div className="flex items-center gap-1 text-[11px] text-white/80 mt-1">
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span className="truncate">{img.location}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-2 text-xs">
                    <p className="text-[#6E5A49] dark:text-[#A1A1AA] line-clamp-2">
                      {img.caption || img.projectName || 'Verified field surveying record.'}
                    </p>
                    <div className="flex items-center justify-between pt-2 border-t border-[#EAD8C5] dark:border-[#242424] text-[11px]">
                      <span className="text-[#8E7763] dark:text-[#A1A1AA] truncate">
                        {img.dateOfWork || img.equipmentUsed || 'Field Record'}
                      </span>
                      <span className="font-semibold text-[#B47B1B] dark:text-[#00C8FF]">
                        View Details →
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      <PhotoDetailsModal
        items={filteredImages}
        activeIndex={modalIdx}
        categoriesMap={catMap}
        onClose={() => setModalIdx(null)}
        onChangeIndex={setModalIdx}
      />
    </div>
  );
};

export default GalleryPage;
