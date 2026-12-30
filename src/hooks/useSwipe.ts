import { useRef, useState, type CSSProperties, type TouchEvent } from 'react';

interface UseSwipeOptions {
  enabled?: boolean;
  threshold?: number;
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
}

/**
 * Smooth two-direction horizontal swipe hook with elastic resistance, snap-back cancel,
 * and strict exclusion of Google Maps, modals, carousels, forms, inputs, and tables.
 */
export function useSwipe({
  enabled = true,
  threshold = 58,
  onSwipeLeft,
  onSwipeRight,
}: UseSwipeOptions) {
  const startX = useRef<number | null>(null);
  const startY = useRef<number | null>(null);
  const blocked = useRef(false);
  const horizontalLocked = useRef<boolean | null>(null);
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const shouldIgnore = (target: EventTarget | null): boolean => {
    if (!(target instanceof Element)) return false;
    return Boolean(
      target.closest(
        'input, textarea, select, option, button, a, form, [role="dialog"], [role="tablist"], .gm-style, .leaflet-container, table, [data-no-swipe="true"]'
      )
    );
  };

  const onTouchStart = (e: TouchEvent) => {
    if (!enabled || e.touches.length !== 1) return;
    blocked.current = shouldIgnore(e.target);
    if (blocked.current) return;
    startX.current = e.touches[0].clientX;
    startY.current = e.touches[0].clientY;
    horizontalLocked.current = null;
    setIsDragging(true);
  };

  const onTouchMove = (e: TouchEvent) => {
    if (!enabled || blocked.current || startX.current === null || startY.current === null) return;
    const dx = e.touches[0].clientX - startX.current;
    const dy = e.touches[0].clientY - startY.current;
    if (horizontalLocked.current === null && (Math.abs(dx) > 12 || Math.abs(dy) > 12)) {
      horizontalLocked.current = Math.abs(dx) > Math.abs(dy) * 1.35;
    }
    if (horizontalLocked.current && !reducedMotion) {
      // Smooth elastic resistance capped at ±56px
      const sign = dx < 0 ? -1 : 1;
      const elastic = sign * Math.min(56, Math.pow(Math.abs(dx), 0.78));
      setDragX(elastic);
    }
  };

  const onTouchEnd = (e: TouchEvent) => {
    setIsDragging(false);
    setDragX(0);
    if (!enabled || blocked.current || startX.current === null || startY.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? startX.current;
    const endY = e.changedTouches[0]?.clientY ?? startY.current;
    const dx = endX - startX.current;
    const dy = endY - startY.current;
    startX.current = null;
    startY.current = null;
    horizontalLocked.current = null;

    if (Math.abs(dx) < threshold || Math.abs(dx) < Math.abs(dy) * 1.45) return;
    if (dx < 0 && onSwipeLeft) onSwipeLeft();
    else if (dx > 0 && onSwipeRight) onSwipeRight();
  };

  const swipeStyle: CSSProperties = reducedMotion
    ? {}
    : {
        transform: dragX !== 0 ? `translate3d(${dragX}px, 0, 0)` : undefined,
        opacity: dragX !== 0 ? Math.max(0.88, 1 - Math.abs(dragX) / 280) : 1,
        transition: isDragging
          ? 'none'
          : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease',
      };

  return { onTouchStart, onTouchMove, onTouchEnd, swipeStyle, isSwiping: Math.abs(dragX) > 4 };
}
