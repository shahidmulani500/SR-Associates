import React, { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Compass,
  FileText,
  Layers,
  MapPin,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { GalleryCategoryItem, GalleryImageItem } from '../../types/platform';

interface PhotoDetailsModalProps {
  items: GalleryImageItem[];
  activeIndex: number | null;
  categoriesMap?: Map<number, GalleryCategoryItem>;
  onClose: () => void;
  onChangeIndex: (nextIndex: number) => void;
}

export const PhotoDetailsModal: React.FC<PhotoDetailsModalProps> = ({
  items,
  activeIndex,
  categoriesMap,
  onClose,
  onChangeIndex,
}) => {
  const [zoomed, setZoomed] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const activeItem =
    activeIndex !== null && activeIndex >= 0 && activeIndex < items.length
      ? items[activeIndex]
      : null;

  useEffect(() => {
    setZoomed(false);
  }, [activeIndex]);

  useEffect(() => {
    if (activeIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && items.length > 1) {
        onChangeIndex((activeIndex - 1 + items.length) % items.length);
      } else if (e.key === 'ArrowRight' && items.length > 1) {
        onChangeIndex((activeIndex + 1) % items.length);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeIndex, items.length, onClose, onChangeIndex]);

  if (!activeItem || activeIndex === null) return null;

  const category = categoriesMap?.get(activeItem.categoryId);

  const goPrev = () => {
    if (items.length <= 1) return;
    onChangeIndex((activeIndex - 1 + items.length) % items.length);
  };

  const goNext = () => {
    if (items.length <= 1) return;
    onChangeIndex((activeIndex + 1) % items.length);
  };

  return (
    <div
      data-no-swipe="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={activeItem.projectTitle}
      onClick={onClose}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null || items.length <= 1) return;
        const dx = (e.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
        touchStartX.current = null;
        if (dx > 50) goPrev();
        else if (dx < -50) goNext();
      }}
    >
      <div
        className="w-full max-w-5xl max-h-[92vh] rounded-2xl border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#0A0A0A] text-[#241A12] dark:text-white shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-[#DCCCB4] dark:border-[#242424] bg-[#EDE3D0] dark:bg-[#050505]">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#8C5828] dark:text-[#00C8FF] truncate">
              {category?.title || activeItem.surveyType || 'Surveying Work'}{' '}
              {items.length > 1 && (
                <span className="tabular-nums text-[#614F3D] dark:text-[#A1A1AA]">
                  · {activeIndex + 1} / {items.length}
                </span>
              )}
            </p>
            <h3 className="font-display text-base sm:text-lg font-bold text-[#241A12] dark:text-white truncate">
              {activeItem.projectTitle}
            </h3>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setZoomed((z) => !z)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#111111] px-3 py-1.5 text-xs font-semibold text-[#241A12] dark:text-white hover:border-[#8C5828] dark:hover:border-[#168BFF]"
              aria-label={zoomed ? 'Reset zoom' : 'Zoom in'}
            >
              {zoomed ? <ZoomOut className="w-3.5 h-3.5" /> : <ZoomIn className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{zoomed ? 'Reset' : 'Zoom'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#111111] text-[#241A12] dark:text-white hover:border-[#8C5828] dark:hover:border-[#168BFF]"
              aria-label="Close photo details"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main Content Grid: Full Photograph + Complete Field Metadata */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
          {/* Full Image Viewer */}
          <div className="lg:col-span-7 relative bg-[#EDE3D0]/65 dark:bg-[#000000] flex items-center justify-center p-4 min-h-[280px] sm:min-h-[380px] overflow-auto border-b lg:border-b-0 lg:border-r border-[#DCCCB4] dark:border-[#242424]">
            {items.length > 1 && (
              <button
                type="button"
                onClick={goPrev}
                aria-label="Previous photo"
                className="absolute left-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0]/90 dark:bg-black/80 text-[#241A12] dark:text-white hover:border-[#8C5828] dark:hover:border-[#168BFF] shadow-md"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}

            <img
              src={activeItem.imageUrl}
              alt={activeItem.projectTitle}
              onClick={() => setZoomed((z) => !z)}
              className={`max-h-[62vh] w-auto max-w-full rounded-xl object-contain transition-transform duration-300 ${
                zoomed ? 'scale-125 cursor-zoom-out' : 'cursor-zoom-in'
              }`}
            />

            {items.length > 1 && (
              <button
                type="button"
                onClick={goNext}
                aria-label="Next photo"
                className="absolute right-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0]/90 dark:bg-black/80 text-[#241A12] dark:text-white hover:border-[#8C5828] dark:hover:border-[#168BFF] shadow-md"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Complete Surveying Metadata Panel */}
          <div className="lg:col-span-5 p-5 sm:p-6 space-y-4 bg-[#FCF8F0] dark:bg-[#0A0A0A]">
            <div className="space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#8C5828] dark:text-[#00C8FF]">
                Field Operation Details
              </p>
              <h4 className="font-display text-lg font-bold text-[#241A12] dark:text-white">
                {activeItem.projectName || activeItem.projectTitle}
              </h4>
            </div>

            {activeItem.caption && (
              <p className="text-xs sm:text-sm text-[#2E2218] dark:text-[#E4E4E7] leading-relaxed">
                {activeItem.caption}
              </p>
            )}

            <dl className="grid grid-cols-1 gap-2.5 pt-2 border-t border-[#DCCCB4] dark:border-[#242424] text-xs">
              <div className="rounded-lg border border-[#DCCCB4] dark:border-[#242424] bg-[#F6EFE2] dark:bg-[#050505] p-3 flex items-start gap-2.5">
                <Layers className="w-4 h-4 text-[#8C5828] dark:text-[#168BFF] shrink-0 mt-0.5" />
                <div>
                  <dt className="text-[10px] font-bold uppercase tracking-wider text-[#85705B] dark:text-[#71717A]">
                    Survey Type / Category
                  </dt>
                  <dd className="font-semibold text-[#241A12] dark:text-white mt-0.5">
                    {activeItem.surveyType || category?.title || 'Land Surveying'}
                  </dd>
                </div>
              </div>

              {activeItem.location && (
                <div className="rounded-lg border border-[#DCCCB4] dark:border-[#242424] bg-[#F6EFE2] dark:bg-[#050505] p-3 flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#8C5828] dark:text-[#00C8FF] shrink-0 mt-0.5" />
                  <div>
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-[#85705B] dark:text-[#71717A]">
                      Site Location
                    </dt>
                    <dd className="font-semibold text-[#241A12] dark:text-white mt-0.5">
                      {activeItem.location}
                    </dd>
                  </div>
                </div>
              )}

              {activeItem.dateOfWork && (
                <div className="rounded-lg border border-[#DCCCB4] dark:border-[#242424] bg-[#F6EFE2] dark:bg-[#050505] p-3 flex items-start gap-2.5">
                  <Calendar className="w-4 h-4 text-[#8C5828] dark:text-[#168BFF] shrink-0 mt-0.5" />
                  <div>
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-[#85705B] dark:text-[#71717A]">
                      Date of Work
                    </dt>
                    <dd className="font-semibold text-[#241A12] dark:text-white mt-0.5">
                      {activeItem.dateOfWork}
                    </dd>
                  </div>
                </div>
              )}

              {activeItem.equipmentUsed && (
                <div className="rounded-lg border border-[#DCCCB4] dark:border-[#242424] bg-[#F6EFE2] dark:bg-[#050505] p-3 flex items-start gap-2.5">
                  <Compass className="w-4 h-4 text-[#8C5828] dark:text-[#00C8FF] shrink-0 mt-0.5" />
                  <div>
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-[#85705B] dark:text-[#71717A]">
                      Equipment Used
                    </dt>
                    <dd className="font-semibold text-[#241A12] dark:text-white mt-0.5">
                      {activeItem.equipmentUsed}
                    </dd>
                  </div>
                </div>
              )}

              {activeItem.additionalInfo && (
                <div className="rounded-lg border border-[#DCCCB4] dark:border-[#242424] bg-[#F6EFE2] dark:bg-[#050505] p-3 flex items-start gap-2.5">
                  <FileText className="w-4 h-4 text-[#8C5828] dark:text-[#168BFF] shrink-0 mt-0.5" />
                  <div>
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-[#85705B] dark:text-[#71717A]">
                      Additional Information
                    </dt>
                    <dd className="text-[#2E2218] dark:text-[#D4D4D8] mt-0.5 whitespace-pre-line leading-relaxed">
                      {activeItem.additionalInfo}
                    </dd>
                  </div>
                </div>
              )}
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
};
