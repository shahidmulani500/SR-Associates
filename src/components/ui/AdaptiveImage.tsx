import React, { useCallback, useState } from 'react';
import { ImageOff } from 'lucide-react';

interface AdaptiveImageProps {
  src: string;
  alt: string;
  /** Optional fallback aspect ratio before image metadata loads (e.g. '4 / 3'). */
  initialAspect?: string;
  /** Minimum width/height ratio clamp to keep ultra-tall portraits manageable. */
  minRatio?: number;
  /** Maximum width/height ratio clamp to keep ultra-wide panoramas balanced. */
  maxRatio?: number;
  /** Optional fixed max height in pixels (e.g. for viewport-capped stages or strips). */
  maxHeightPx?: number;
  /**
   * When true, renders the photograph at exact natural proportions using
   * `width: 100%; height: auto;` so it fills the full card with zero blank space or cropping.
   */
  naturalFlow?: boolean;
  loading?: 'eager' | 'lazy';
  className?: string;
  imgClassName?: string;
  onClick?: () => void;
}

/**
 * Universal zero-crop AdaptiveImage:
 * 1. Reads naturalWidth / naturalHeight on load.
 * 2. In naturalFlow mode, renders full-width `w-full h-auto` with zero blank margins.
 * 3. Otherwise adapts its container aspect ratio proportionally (clamped cleanly)
 *    with `object-fit: contain` + `object-position: center` so nothing is ever cropped or distorted.
 */
export const AdaptiveImage: React.FC<AdaptiveImageProps> = ({
  src,
  alt,
  initialAspect = '4 / 3',
  minRatio = 0.68,
  maxRatio = 2.1,
  maxHeightPx,
  naturalFlow = false,
  loading = 'lazy',
  className = '',
  imgClassName = '',
  onClick,
}) => {
  const [ratio, setRatio] = useState<number | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  const handleLoad = useCallback(
    (e: React.SyntheticEvent<HTMLImageElement>) => {
      const img = e.currentTarget;
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        const raw = img.naturalWidth / img.naturalHeight;
        const clamped = Math.max(minRatio, Math.min(maxRatio, raw));
        setRatio(Number(clamped.toFixed(4)));
      }
      setLoaded(true);
    },
    [maxRatio, minRatio]
  );

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-1.5 bg-[#F2ECE3] dark:bg-[#0D1117] text-[#7D6A57] dark:text-[#94A3B8] p-4 text-center ${className}`}
        style={{ aspectRatio: initialAspect }}
      >
        <ImageOff className="w-6 h-6 opacity-70" />
        <span className="text-[11px] font-medium line-clamp-2">{alt}</span>
      </div>
    );
  }

  if (naturalFlow) {
    return (
      <div
        onClick={onClick}
        className={`relative w-full overflow-hidden bg-transparent ${className}`}
        style={!loaded ? { aspectRatio: initialAspect } : undefined}
      >
        {!loaded && (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[#E9E0D3]/65 dark:bg-[#141A26] animate-pulse"
          />
        )}
        <img
          src={src}
          alt={alt}
          loading={loading}
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={handleLoad}
          onError={() => {
            setFailed(true);
            setLoaded(true);
          }}
          style={maxHeightPx ? { maxHeight: `${maxHeightPx}px` } : undefined}
          className={`block w-full h-auto object-contain object-center transition-opacity duration-300 ${
            loaded ? 'opacity-100' : 'opacity-0'
          } ${imgClassName}`}
        />
      </div>
    );
  }

  return (
    <div
      onClick={onClick}
      className={`relative w-full overflow-hidden flex items-center justify-center bg-[#F4EFE7] dark:bg-[#090D14] ${className}`}
      style={{
        aspectRatio: ratio ? String(ratio) : initialAspect,
        maxHeight: maxHeightPx ? `${maxHeightPx}px` : undefined,
      }}
    >
      {!loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[#E9E0D3]/65 dark:bg-[#141A26] animate-pulse"
        />
      )}
      <img
        src={src}
        alt={alt}
        loading={loading}
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={handleLoad}
        onError={() => {
          setFailed(true);
          setLoaded(true);
        }}
        className={`w-full h-full object-contain object-center transition-opacity duration-300 ${
          loaded ? 'opacity-100' : 'opacity-0'
        } ${imgClassName}`}
      />
    </div>
  );
};
