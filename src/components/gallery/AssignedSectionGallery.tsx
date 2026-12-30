import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { Expand, MapPin } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { fetchPublicGalleryCached, subscribeGalleryCache } from '../../lib/galleryCache';
import { PhotoDetailsModal } from './PhotoDetailsModal';
import type {
  GalleryCategoryItem,
  GalleryImageItem,
  WebsiteSectionPlacement,
} from '../../types/platform';

interface AssignedSectionGalleryProps {
  section: WebsiteSectionPlacement | WebsiteSectionPlacement[];
  eyebrow?: string;
  heading?: string;
  subtitle?: string;
  maxItems?: number;
  className?: string;
}

export const AssignedSectionGallery: React.FC<AssignedSectionGalleryProps> = memo(
  ({ section, eyebrow, heading, subtitle, maxItems, className = '' }) => {
    const { cmsPreviewMode, isAdmin } = useApp();
    const previewDraft = cmsPreviewMode === 'draft' && isAdmin;

    const [categories, setCategories] = useState<GalleryCategoryItem[]>([]);
    const [images, setImages] = useState<GalleryImageItem[]>([]);
    const [modalIdx, setModalIdx] = useState<number | null>(null);

    const applyPayload = useCallback((payload: { categories: GalleryCategoryItem[]; images: GalleryImageItem[] }) => {
      setCategories(payload.categories);
      setImages(payload.images);
    }, []);

    useEffect(() => {
      let active = true;
      void fetchPublicGalleryCached(false, previewDraft)
        .then((payload) => {
          if (active) applyPayload(payload);
        })
        .catch(() => undefined);

      const unsub = subscribeGalleryCache((payload) => {
        if (active) applyPayload(payload);
      });

      return () => {
        active = false;
        unsub();
      };
    }, [previewDraft, applyPayload]);

    const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

    const targetSections = useMemo(
      () => (Array.isArray(section) ? section : [section]),
      [section]
    );

    const sectionImages = useMemo(() => {
      const matched = images.filter((img) => {
        const placements = img.assignedSections && img.assignedSections.length > 0 ? img.assignedSections : ['gallery'];
        return targetSections.some((target) => placements.includes(target));
      });
      return typeof maxItems === 'number' ? matched.slice(0, maxItems) : matched;
    }, [images, targetSections, maxItems]);

    if (sectionImages.length === 0) {
      return null;
    }

    return (
      <section className={`py-10 lg:py-12 border-t border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#000000] ${className}`}>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-5">
          {(eyebrow || heading || subtitle) && (
            <div className="space-y-1">
              {eyebrow && (
                <p className="font-display text-[11px] font-bold uppercase tracking-[0.18em] text-[#B47B1B] dark:text-[#00C8FF]">
                  {eyebrow}
                </p>
              )}
              {heading && (
                <h3 className="font-display text-2xl font-bold text-[#181411] dark:text-white">
                  {heading}
                </h3>
              )}
              {subtitle && (
                <p className="text-xs sm:text-sm text-[#6E5A49] dark:text-[#A1A1AA] max-w-2xl">
                  {subtitle}
                </p>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {sectionImages.map((img, idx) => {
              const cat = catMap.get(img.categoryId);
              return (
                <article
                  key={img.id}
                  onClick={() => setModalIdx(idx)}
                  className="group cursor-pointer overflow-hidden rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFFFFF] dark:bg-[#0A0A0A] hover:border-[#B47B1B] dark:hover:border-[#168BFF] transition-all duration-300 shadow-sm dark:shadow-none"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#EDE3D0] dark:bg-[#050505]">
                    <img
                      src={img.imageUrl}
                      alt={img.projectTitle}
                      loading="lazy"
                      decoding="async"
                      style={{ objectPosition: img.focalPosition || 'center' }}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
                    <span className="absolute top-3 left-3 rounded bg-black/75 border border-white/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
                      {cat?.title || img.surveyType || 'Survey Work'}
                    </span>
                    <span className="absolute top-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-black/70 text-white border border-white/15">
                      <Expand className="w-3.5 h-3.5" />
                    </span>
                    <div className="absolute inset-x-0 bottom-0 p-3.5 text-white">
                      <p className="font-display text-sm font-bold truncate">{img.projectTitle}</p>
                      {img.location && (
                        <p className="inline-flex items-center gap-1 text-[11px] text-white/80 mt-0.5 truncate">
                          <MapPin className="w-3 h-3 shrink-0" /> {img.location}
                        </p>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        <PhotoDetailsModal
          items={sectionImages}
          activeIndex={modalIdx}
          categoriesMap={catMap}
          onClose={() => setModalIdx(null)}
          onChangeIndex={setModalIdx}
        />
      </section>
    );
  }
);

AssignedSectionGallery.displayName = 'AssignedSectionGallery';
