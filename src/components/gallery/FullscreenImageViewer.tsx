import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

export interface ViewerImageItem {
  id: string;
  url: string;
  title: string;
  category?: string;
  location?: string;
  date?: string;
  caption?: string;
}

interface FullscreenImageViewerProps {
  items: ViewerImageItem[];
  activeIndex: number | null;
  onClose: () => void;
  onChangeIndex: (index: number) => void;
}

export const FullscreenImageViewer: React.FC<FullscreenImageViewerProps> = ({
  items,
  activeIndex,
  onClose,
  onChangeIndex,
}) => {
  const [zoom, setZoom] = useState(1);
  const touchStartX = useRef<number | null>(null);

  const isOpen = activeIndex !== null && items[activeIndex] !== undefined;
  const active = activeIndex !== null ? items[activeIndex] : undefined;

  useEffect(() => {
    setZoom(1);
  }, [activeIndex]);

  useEffect(() => {
    if (!isOpen || activeIndex === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight' && items.length > 1) {
        onChangeIndex((activeIndex + 1) % items.length);
      } else if (e.key === 'ArrowLeft' && items.length > 1) {
        onChangeIndex((activeIndex - 1 + items.length) % items.length);
      } else if (e.key === '+' || e.key === '=') {
        setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))));
      } else if (e.key === '-') {
        setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, activeIndex, items.length, onClose, onChangeIndex]);

  if (!isOpen || !active || activeIndex === null || typeof document === 'undefined') {
    return null;
  }

  const goPrev = () => onChangeIndex((activeIndex - 1 + items.length) % items.length);
  const goNext = () => onChangeIndex((activeIndex + 1) % items.length);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || zoom > 1.05 || items.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) > 48) {
      if (delta < 0) goNext();
      else goPrev();
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Fullscreen image viewer: ${active.title}`}
      className="fixed inset-0 z-[140] flex flex-col bg-black/95 text-white p-4 sm:p-6 select-none"
      onClick={onClose}
    >
      {/* Top Toolbar */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/15"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0">
          <h3 className="font-display text-base sm:text-lg font-bold text-white truncate">
            {active.title}
          </h3>
          <p className="text-xs text-white/70 truncate">
            {[active.category, active.location, active.date].filter(Boolean).join(' · ') || 'Original resolution'}
            {items.length > 1 ? ` · ${activeIndex + 1} / ${items.length}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
            disabled={zoom <= 1}
            aria-label="Zoom out"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white hover:bg-white/20 disabled:opacity-40"
          >
            <ZoomOut className="w-4 h-4" data-keep-color="true" />
          </button>
          <span className="min-w-[3.2rem] text-center text-xs font-semibold tabular-nums text-white/90">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
            disabled={zoom >= 3}
            aria-label="Zoom in"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white hover:bg-white/20 disabled:opacity-40"
          >
            <ZoomIn className="w-4 h-4" data-keep-color="true" />
          </button>
          {zoom > 1 && (
            <button
              type="button"
              onClick={() => setZoom(1)}
              aria-label="Reset zoom"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white hover:bg-white/20"
            >
              <RotateCcw className="w-4 h-4" data-keep-color="true" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close fullscreen image viewer"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/30 bg-white/15 text-white hover:bg-white/25"
          >
            <X className="w-5 h-5" data-keep-color="true" />
          </button>
        </div>
      </div>

      {/* Main Uncropped Viewport */}
      <div
        className="relative flex-1 min-h-0 flex items-center justify-center overflow-auto py-4"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {items.length > 1 && (
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous image"
            className="fixed sm:absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/75 text-white hover:bg-white/20"
          >
            <ChevronLeft className="w-5 h-5" data-keep-color="true" />
          </button>
        )}

        <img
          key={active.id}
          src={active.url}
          alt={active.title}
          referrerPolicy="no-referrer"
          onDoubleClick={() => setZoom((z) => (z > 1 ? 1 : 1.75))}
          style={{
            transform: `scale(${zoom})`,
            transformOrigin: 'center center',
            transition: 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1), opacity 220ms ease',
          }}
          className="max-h-full max-w-full w-auto h-auto object-contain rounded-lg bg-[#0A0C10] shadow-2xl cursor-zoom-in"
        />

        {items.length > 1 && (
          <button
            type="button"
            onClick={goNext}
            aria-label="Next image"
            className="fixed sm:absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/75 text-white hover:bg-white/20 transition-colors"
          >
            <ChevronRight className="w-5 h-5" data-keep-color="true" />
          </button>
        )}
      </div>

      {/* Dedicated Title, Description & Metadata Panel Below Photograph */}
      <div
        className="pt-3 border-t border-white/15 max-w-4xl mx-auto w-full text-center space-y-1"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="font-display text-sm sm:text-base font-bold text-white">
          {active.title}
        </p>
        {active.caption && (
          <p className="text-xs sm:text-sm text-white/80 leading-relaxed max-h-20 overflow-y-auto">
            {active.caption}
          </p>
        )}
        {(active.category || active.location || active.date) && (
          <p className="text-[11px] text-white/60">
            {[active.category, active.location, active.date].filter(Boolean).join(' · ')}
            {items.length > 1 ? ` · ${activeIndex + 1} / ${items.length}` : ''}
          </p>
        )}
      </div>
    </div>,
    document.body
  );
};
