import React, { memo, useRef, useState } from 'react';
import { Expand, ImageOff, MapPin } from 'lucide-react';

export interface FieldworkCardItem {
  id: string;
  url: string;
  title: string;
  category: string;
  location?: string;
  caption?: string;
  date?: string;
  focalPosition?: string;
}

interface FieldworkImageCardProps {
  item: FieldworkCardItem;
  onOpen: () => void;
  fitMode?: 'cover' | 'contain';
  aspectClass?: string;
  captionPosition?: 'overlay' | 'below';
  showCaption?: boolean;
  featured?: boolean;
  enable3DTilt?: boolean;
  eager?: boolean;
  className?: string;
}

/**
 * Reusable full-bleed edge-to-edge card for Real Fieldwork and Portfolio Galleries.
 * Renders images completely inside clean containers with zero nested padding gaps,
 * subtle CSS 3D depth on hover, reduced-motion respect, and overlay or below captions.
 */
export const FieldworkImageCard: React.FC<FieldworkImageCardProps> = memo(({
  item,
  onOpen,
  fitMode = 'contain',
  aspectClass = 'aspect-[4/3]',
  captionPosition = 'below',
  showCaption = true,
  featured = false,
  enable3DTilt = true,
  eager = false,
  className = '',
}) => {
  const cardRef = useRef<HTMLElement | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, active: false });

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    if (!enable3DTilt) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const maxDeg = featured ? 3.2 : 4.5;
    setTilt({
      rx: Number(((0.5 - py) * maxDeg * 2).toFixed(2)),
      ry: Number(((px - 0.5) * maxDeg * 2).toFixed(2)),
      active: true,
    });
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0, active: false });
  };

  const isOverlay = captionPosition === 'overlay';

  return (
    <article
      ref={cardRef}
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen();
        }
      }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transform: tilt.active
          ? `perspective(950px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateZ(6px)`
          : 'perspective(950px) rotateX(0deg) rotateY(0deg) translateZ(0px)',
        transition: tilt.active
          ? 'transform 90ms ease-out, box-shadow 200ms ease, border-color 200ms ease'
          : 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1), box-shadow 260ms ease, border-color 200ms ease',
        willChange: tilt.active ? 'transform' : 'auto',
      }}
      className={`group relative flex flex-col h-full cursor-pointer rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0B0E14] overflow-hidden shadow-sm hover:shadow-xl hover:border-[#C48A3A] dark:hover:border-[#0E7490] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7490] ${className}`}
    >
      {/* Edge-to-Edge Media Frame */}
      <div
        className={`relative w-full ${isOverlay ? `h-full flex-1 ${aspectClass}` : fitMode === 'contain' ? '' : aspectClass} bg-[#EAE3D8] dark:bg-[#111620] overflow-hidden flex items-center justify-center`}
      >
        {!imgFailed ? (
          <img
            src={item.url}
            alt={item.title}
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
            referrerPolicy="no-referrer"
            onLoad={() => setImgLoaded(true)}
            onError={() => setImgFailed(true)}
            style={{ objectPosition: item.focalPosition || 'center' }}
            className={`transition-[opacity,transform] duration-300 ease-out group-hover:scale-[1.02] ${
              imgLoaded ? 'opacity-100' : 'opacity-0'
            } ${fitMode === 'contain' && !isOverlay ? 'block w-full h-auto object-contain' : fitMode === 'contain' ? 'h-full w-full object-contain' : 'h-full w-full object-cover'}`}
          />
        ) : (
          <div className="flex flex-col items-center justify-center gap-2 p-6 text-center text-[#6E5A49] dark:text-[#94A3B8]">
            <ImageOff className="w-7 h-7 opacity-70" />
            <span className="text-xs font-medium">{item.title}</span>
          </div>
        )}

        {/* Overlay Scrim Mode: Crisp edge-to-edge full image with anchored bottom caption */}
        {isOverlay && showCaption && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/55 to-transparent p-4 sm:p-5 pt-14 flex flex-col justify-end gap-1 text-white">
            {(item.category?.trim() || item.date) && (
              <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider uppercase text-amber-300 dark:text-sky-300 truncate">
                {item.category?.trim() && <span>{item.category}</span>}
                {item.category?.trim() && item.date && <span aria-hidden="true">·</span>}
                {item.date && <span className="text-white/75 tabular-nums">{item.date}</span>}
              </div>
            )}
            <h3
              className={`font-display font-bold leading-snug line-clamp-2 ${
                featured ? 'text-lg sm:text-2xl' : 'text-sm sm:text-base'
              }`}
            >
              {item.title}
            </h3>
            {item.caption &&
              item.caption.trim() &&
              item.caption.trim().toLowerCase() !== item.title.trim().toLowerCase() && (
                <p className="text-xs text-white/85 line-clamp-2 leading-relaxed">
                  {item.caption}
                </p>
              )}
            {item.location && (
              <p className="inline-flex items-center gap-1 text-[11px] text-white/75 pt-0.5 truncate">
                <MapPin className="w-3 h-3 shrink-0" />
                <span className="truncate">{item.location}</span>
              </p>
            )}
          </div>
        )}

        {/* Below-Caption clean description (no hover overlap) */}
        {/* Clean Expand Affordance */}
        <span
          aria-hidden="true"
          className="absolute top-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-black/10 dark:border-white/15 bg-white/90 dark:bg-black/75 text-[#181411] dark:text-white opacity-85 group-hover:opacity-100 transition-opacity"
        >
          <Expand className="w-3.5 h-3.5" />
        </span>
      </div>

      {/* Aligned Below-Image Footer */}
      {!isOverlay && showCaption && (
        <div className="flex-1 flex flex-col justify-between gap-2 p-4 border-t border-[#EAD8C5]/80 dark:border-[#1E2532]">
          <div className="space-y-1">
            <h3
              className={`font-display font-bold text-[#181411] dark:text-white leading-snug ${
                featured ? 'text-lg sm:text-xl' : 'text-sm sm:text-base'
              }`}
            >
              {item.title}
            </h3>
            {item.caption &&
              item.caption.trim() &&
              item.caption.trim().toLowerCase() !== item.title.trim().toLowerCase() && (
                <p className="text-xs sm:text-[13px] text-[#5B4B3D] dark:text-[#94A3B8] leading-relaxed">
                  {item.caption}
                </p>
              )}
            {(item.category?.trim() || item.date) && (
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#8C6521] dark:text-[#38BDF8] truncate pt-0.5">
                {item.category?.trim() && <span>{item.category}</span>}
                {item.category?.trim() && item.date && <span aria-hidden="true">·</span>}
                {item.date && (
                  <span className="text-[#6E5A49] dark:text-[#94A3B8] tabular-nums">{item.date}</span>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 text-[11px] text-[#6E5A49] dark:text-[#94A3B8]">
            {item.location && item.location.trim() ? (
              <span className="inline-flex items-center gap-1 min-w-0 truncate">
                <MapPin className="w-3 h-3 shrink-0" />
                <span className="truncate">{item.location}</span>
              </span>
            ) : (
              <span />
            )}
            <span className="font-semibold text-[#181411] dark:text-[#E2E8F0] whitespace-nowrap shrink-0">
              View
            </span>
          </div>
        </div>
      )}
    </article>
  );
});

FieldworkImageCard.displayName = 'FieldworkImageCard';
