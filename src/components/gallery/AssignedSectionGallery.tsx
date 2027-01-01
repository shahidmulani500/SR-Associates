import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { useApp } from '../../contexts/AppContext';
import { fetchPublicGalleryCached, subscribeGalleryCache } from '../../lib/galleryCache';
import { useUserDisplayPreferences } from '../../hooks/useUserPreferences';
import { FieldworkImageCard, type FieldworkCardItem } from './FieldworkImageCard';
import { FullscreenImageViewer } from './FullscreenImageViewer';
import { normalizeCategoryLabel } from '../../lib/galleryFirebase';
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
    const { cmsPreviewMode, isAdmin, user } = useApp();
    const { prefs } = useUserDisplayPreferences(user?.uid);
    const previewDraft = cmsPreviewMode === 'draft' && isAdmin;

    const [images, setImages] = useState<GalleryImageItem[]>([]);
    const [modalIdx, setModalIdx] = useState<number | null>(null);

    const applyPayload = useCallback((payload: { categories: GalleryCategoryItem[]; images: GalleryImageItem[] }) => {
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

    const targetSections = useMemo(
      () => (Array.isArray(section) ? section : [section]),
      [section]
    );

    const sectionItems = useMemo<FieldworkCardItem[]>(() => {
      const matched = images.filter((img) => {
        const placements =
          img.assignedSections && img.assignedSections.length > 0 ? img.assignedSections : ['gallery'];
        return targetSections.some((target) => placements.includes(target));
      });
      const sliced = typeof maxItems === 'number' ? matched.slice(0, maxItems) : matched;
      return sliced.map((img) => {
        const cleanTitle = (img.projectTitle || '').trim();
        const rawCaption = (img.caption || '').trim();
        const cleanCaption =
          rawCaption && rawCaption.toLowerCase() !== cleanTitle.toLowerCase() ? rawCaption : undefined;
        return {
          id: String(img.id),
          url: img.imageUrl,
          title: cleanTitle || img.projectTitle,
          category: normalizeCategoryLabel(img.surveyType),
          location: img.location || undefined,
          caption: cleanCaption,
          date: img.dateOfWork || undefined,
          focalPosition: img.focalPosition || 'center',
        };
      });
    }, [images, targetSections, maxItems]);

    if (sectionItems.length === 0) {
      return null;
    }

    const fitMode = prefs.imageFit === 'cover' ? 'cover' : 'contain';

    return (
      <section
        className={`py-12 lg:py-14 border-t border-[#EAD8C5] dark:border-[#1E2532] bg-[#FAF6F0] dark:bg-[#000000] ${className}`}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6">
          {(eyebrow || heading || subtitle) && (
            <div className="space-y-1">
              {eyebrow && (
                <p className="font-display text-xs font-semibold uppercase tracking-[0.14em] text-[#8C6521] dark:text-[#38BDF8]">
                  {eyebrow}
                </p>
              )}
              {heading && (
                <h3 className="font-display text-2xl font-bold text-[#181411] dark:text-white">
                  {heading}
                </h3>
              )}
              {subtitle && (
                <p className="text-xs sm:text-sm text-[#5B4B3D] dark:text-[#94A3B8] max-w-2xl">
                  {subtitle}
                </p>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 items-start">
            {sectionItems.map((item, idx) => (
              <FieldworkImageCard
                key={item.id}
                item={item}
                fitMode={fitMode}
                aspectClass="aspect-[4/3]"
                enable3DTilt={false}
                onOpen={() => setModalIdx(idx)}
              />
            ))}
          </div>
        </div>

        <FullscreenImageViewer
          items={sectionItems}
          activeIndex={modalIdx}
          onClose={() => setModalIdx(null)}
          onChangeIndex={setModalIdx}
        />
      </section>
    );
  }
);

AssignedSectionGallery.displayName = 'AssignedSectionGallery';
