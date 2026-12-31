import React from 'react';
import { BUSINESS_CONFIG } from '../../config/business';

interface LogoProps {
  dark?: boolean;
  compact?: boolean;
  logoUrl?: string;
  widthPx?: number;
  heightPx?: number;
  siteName?: string;
  tagline?: string;
}

/** S.R. Associates official logo rendered cleanly without distortion. */
export const Logo: React.FC<LogoProps> = ({
  dark,
  compact = false,
  logoUrl,
  widthPx,
  heightPx,
  siteName,
  tagline,
}) => {
  const textColor =
    dark === true
      ? 'text-white'
      : dark === false
      ? 'text-[#181411]'
      : 'text-[#181411] dark:text-white';
  const subColor =
    dark === true
      ? 'text-[#CBD5E1]'
      : dark === false
      ? 'text-[#5B4B3D]'
      : 'text-[#6E5A49] dark:text-[#A1A1AA]';

  const imgW = widthPx && widthPx >= 24 ? widthPx : 40;
  const imgH = heightPx && heightPx >= 24 ? heightPx : 40;

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <img
        src={logoUrl || BUSINESS_CONFIG.logoSrc}
        alt={`${siteName || BUSINESS_CONFIG.brandName} logo`}
        className="rounded-xl object-contain bg-white p-0.5 border border-[#EAD8C5] dark:border-[#242424] shrink-0 shadow-xs"
        style={{ width: `${imgW}px`, height: `${imgH}px` }}
        width={imgW}
        height={imgH}
      />
      {!compact && (
        <span className="leading-none">
          <span className={`block font-display text-lg font-bold tracking-tight ${textColor}`}>
            {siteName || BUSINESS_CONFIG.brandName}
          </span>
          <span className={`block text-[10px] font-medium uppercase tracking-[0.16em] mt-1 ${subColor}`}>
            {tagline || 'Land Surveying'}
          </span>
        </span>
      )}
    </span>
  );
};
