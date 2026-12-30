import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Compass,
  Expand,
  Images,
  LayoutGrid,
  MapPin,
  Rows3,
} from 'lucide-react';
import { fetchPublicGalleryCached, subscribeGalleryCache } from '../../lib/galleryCache';
import { PhotoDetailsModal } from '../gallery/PhotoDetailsModal';
import type { GalleryCategoryItem, GalleryImageItem } from '../../types/platform';

/**
 * Public Surveying Work Showcase — displays ONLY published images uploaded by the team.
 * Strictly zero admin upload buttons or admin instructions appear in this visitor section.
 */
export const WorkGallerySection: React.FC = () => {
  const [categories, setCategories] = useState<GalleryCategoryItem[]>([]);
  const [images, setImages] = useState<GalleryImageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | 'all'>('all');
  const [viewMode, setViewMode] = useState<'carousel' | 'grid'>('carousel');
  const [modalIdx, setModalIdx] = useState<number | null>(null);

  const carouselRef = useRef<HTMLDivElement | null>(null);

  const loadGallery = useCallback(async (force = false) => {
    try {
      const data = await fetchPublicGalleryCached(force, false);
      setCategories(data.categories);
      setImages(data.images);
    } catch {
      // ignore offline error cleanly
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

  const filteredImages = useMemo(() => {
    const base = images.filter((img) => {
      const placements =
        img.assignedSections && img.assignedSections.length > 0
          ? img.assignedSections
          : ['gallery'];
      return (
        placements.includes('gallery') ||
        placements.includes('field_operations') ||
        placements.includes('homepage')
      );
    });
    if (selectedCategoryId === 'all') return base;
    return base.filter((img) => img.categoryId === selectedCategoryId);
  }, [images, selectedCategoryId]);

  const scrollStrip = (direction: -1 | 1) => {
    const el = carouselRef.current;
    if (!el) return;
    const step = Math.max(300, Math.round(el.clientWidth * 0.78));
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  return (
    <section
      id="work-gallery"
      className="relative bg-[#FFF9F2] dark:bg-[#000000] border-b border-[#EAD8C5] dark:border-[#242424] py-14 lg:py-20 overflow-hidden transition-colors duration-200"
    >
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Editorial Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="max-w-2xl space-y-2.5">
            <p className="font-display text-[11px] font-bold uppercase tracking-[0.22em] text-[#B47B1B] dark:text-[#00C8FF]">
              Field Operations &amp; Portfolio
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#181411] dark:text-white">
              EXPLORE OUR SURVEYING WORK
            </h2>
            <p className="font-display text-sm sm:text-base font-semibold text-[#B47B1B] dark:text-[#00C8FF]">
              Precision in Every Measurement. Confidence in Every Project.
            </p>
            <p className="text-sm text-[#6E5A49] dark:text-[#A1A1AA] leading-relaxed">
              Discover how our engineering precision, modern equipment, and real-world experience come together across every surveying operation.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] px-3 py-2 text-[#6E5A49] dark:text-[#A1A1AA]">
              <Images className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#168BFF]" />
              {filteredImages.length} {filteredImages.length === 1 ? 'Photo' : 'Photos'}
            </span>

            {filteredImages.length > 0 && (
              <div className="inline-flex items-center rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('carousel')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    viewMode === 'carousel'
                      ? 'bg-[#181411] dark:bg-[#168BFF] text-white'
                      : 'text-[#6E5A49] dark:text-[#A1A1AA] hover:text-[#181411] dark:hover:text-white'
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
                      : 'text-[#6E5A49] dark:text-[#A1A1AA] hover:text-[#181411] dark:hover:text-white'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  Grid
                </button>
              </div>
            )}

            <Link
              to="/gallery"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-[#0A0A0A] dark:border dark:border-[#242424] px-4 py-2 font-semibold text-white transition-colors"
            >
              Full Gallery →
            </Link>
          </div>
        </div>

        {/* Category Filter Bar */}
        {categories.length > 0 && (
          <div
            data-no-swipe="true"
            className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-[#EAD8C5] dark:border-[#242424] no-scrollbar"
            role="tablist"
            aria-label="Surveying work categories"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategoryId === 'all'}
              onClick={() => setSelectedCategoryId('all')}
              className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all border ${
                selectedCategoryId === 'all'
                  ? 'border-[#181411] dark:border-[#168BFF] bg-[#181411] dark:bg-[#168BFF]/15 text-white'
                  : 'border-transparent bg-transparent text-[#6E5A49] dark:text-[#A1A1AA] hover:text-[#181411] dark:hover:text-white hover:bg-[#FDF1E6] dark:hover:bg-[#0A0A0A]'
              }`}
            >
              All ({images.length})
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
                  className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all border ${
                    active
                      ? 'border-[#181411] dark:border-[#168BFF] bg-[#181411] dark:bg-[#168BFF]/15 text-white'
                      : 'border-transparent bg-transparent text-[#6E5A49] dark:text-[#A1A1AA] hover:text-[#181411] dark:hover:text-white hover:bg-[#FDF1E6] dark:hover:bg-[#0A0A0A]'
                  }`}
                >
                  {cat.title} {count > 0 && <span className="text-[10px] opacity-75 tabular-nums">({count})</span>}
                </button>
              );
            })}
          </div>
        )}

        {/* Loading, Neutral Visitor Empty State, or Published Gallery */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[1, 2, 3].map((s) => (
              <div
                key={s}
                className="aspect-[4/3] rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] animate-pulse"
              />
            ))}
          </div>
        ) : filteredImages.length === 0 ? (
          <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-8 sm:p-12 text-center space-y-3 shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FDF1E6] dark:bg-[#111111] text-[#B47B1B] dark:text-[#00C8FF]">
              <Compass className="w-7 h-7" />
            </div>
            <h3 className="font-display text-lg font-bold text-[#181411] dark:text-white">
              Verified Field Gallery
            </h3>
            <p className="text-xs sm:text-sm text-[#6E5A49] dark:text-[#A1A1AA] max-w-md mx-auto leading-relaxed">
              Project photographs will appear here once published.
            </p>
          </div>
        ) : viewMode === 'carousel' ? (
          <div className="relative">
            {filteredImages.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => scrollStrip(-1)}
                  aria-label="Scroll previous"
                  className="hidden sm:inline-flex absolute -left-3 top-1/2 -translate-y-1/2 z-10 h-10 w-10 items-center justify-center rounded-full border border-[#EAD8C5] dark:border-[#242424] bg-white/95 dark:bg-[#0A0A0A]/95 text-[#181411] dark:text-white shadow-md hover:border-[#D49B2A] dark:hover:border-[#168BFF]"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollStrip(1)}
                  aria-label="Scroll next"
                  className="hidden sm:inline-flex absolute -right-3 top-1/2 -translate-y-1/2 z-10 h-10 w-10 items-center justify-center rounded-full border border-[#EAD8C5] dark:border-[#242424] bg-white/95 dark:bg-[#0A0A0A]/95 text-[#181411] dark:text-white shadow-md hover:border-[#D49B2A] dark:hover:border-[#168BFF]"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}

            <div
              ref={carouselRef}
              data-no-swipe="true"
              className="flex gap-5 overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar pb-2"
            >
              {filteredImages.map((img, idx) => {
                const cat = catMap.get(img.categoryId);
                return (
                  <article
                    key={img.id}
                    onClick={() => setModalIdx(idx)}
                    className="group snap-start shrink-0 w-[84vw] sm:w-[340px] lg:w-[370px] cursor-pointer overflow-hidden rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] hover:border-[#D49B2A] dark:hover:border-[#168BFF] transition-all duration-300 shadow-sm flex flex-col"
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#FDF1E6] dark:bg-[#050505]">
                      <img
                        src={img.imageUrl}
                        alt={img.projectTitle}
                        loading="lazy"
                        decoding="async"
                        style={{ objectPosition: img.focalPosition || 'center' }}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                      <span className="absolute top-3 left-3 rounded-lg bg-[#181411]/85 border border-white/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-white">
                        {cat?.title || img.surveyType || 'Survey Work'}
                      </span>
                      <span className="absolute top-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-black/70 text-white">
                        <Expand className="w-3.5 h-3.5" />
                      </span>
                      <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                        <h3 className="font-display text-base font-bold leading-snug truncate">
                          {img.projectTitle}
                        </h3>
                        {img.location && (
                          <p className="inline-flex items-center gap-1 text-[11px] text-white/80 mt-0.5 truncate">
                            <MapPin className="w-3 h-3 shrink-0" />
                            {img.location}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between gap-2.5 text-xs">
                      <p className="text-[#6E5A49] dark:text-[#A1A1AA] line-clamp-2 leading-relaxed">
                        {img.caption || img.projectName || 'Verified S.R. Associates field surveying photograph.'}
                      </p>
                      <div className="flex items-center justify-between pt-2 border-t border-[#EAD8C5] dark:border-[#242424] text-[11px]">
                        <span className="inline-flex items-center gap-1 text-[#8E7763] dark:text-[#A1A1AA]">
                          {img.dateOfWork ? (
                            <>
                              <Calendar className="w-3 h-3" /> {img.dateOfWork}
                            </>
                          ) : (
                            img.equipmentUsed || 'Calibrated Survey Gear'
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredImages.map((img, idx) => {
              const cat = catMap.get(img.categoryId);
              return (
                <article
                  key={img.id}
                  onClick={() => setModalIdx(idx)}
                  className="group cursor-pointer overflow-hidden rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] hover:border-[#D49B2A] dark:hover:border-[#168BFF] transition-all duration-300 shadow-sm flex flex-col"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#FDF1E6] dark:bg-[#050505]">
                    <img
                      src={img.imageUrl}
                      alt={img.projectTitle}
                      loading="lazy"
                      decoding="async"
                      style={{ objectPosition: img.focalPosition || 'center' }}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                    <span className="absolute top-3 left-3 rounded-lg bg-[#181411]/85 border border-white/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-white">
                      {cat?.title || img.surveyType || 'Survey Work'}
                    </span>
                    <span className="absolute top-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-black/70 text-white">
                      <Expand className="w-3.5 h-3.5" />
                    </span>
                    <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                      <h3 className="font-display text-base font-bold leading-snug truncate">
                        {img.projectTitle}
                      </h3>
                      {img.location && (
                        <p className="inline-flex items-center gap-1 text-[11px] text-white/80 mt-0.5 truncate">
                          <MapPin className="w-3 h-3 shrink-0" />
                          {img.location}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between gap-2.5 text-xs">
                    <p className="text-[#6E5A49] dark:text-[#A1A1AA] line-clamp-2 leading-relaxed">
                      {img.caption || img.projectName || 'Verified S.R. Associates field surveying photograph.'}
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
      </div>

      <PhotoDetailsModal
        items={filteredImages}
        activeIndex={modalIdx}
        categoriesMap={catMap}
        onClose={() => setModalIdx(null)}
        onChangeIndex={setModalIdx}
      />
    </section>
  );
};
