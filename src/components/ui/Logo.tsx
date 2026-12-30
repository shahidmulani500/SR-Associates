import React from 'react';
import { BUSINESS_CONFIG } from '../../config/business';

interface LogoProps {
  dark?: boolean;
  compact?: boolean;
}

/** S.R. Associates official logo rendered cleanly without distortion. */
export const Logo: React.FC<LogoProps> = ({ dark, compact = false }) => {
  const textColor = dark === true ? 'text-white' : dark === false ? 'text-[#181411]' : 'text-[#181411] dark:text-white';
  const subColor = dark === true ? 'text-[#A1A1AA]' : dark === false ? 'text-[#6E5A49]' : 'text-[#6E5A49] dark:text-[#A1A1AA]';

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <img
        src={BUSINESS_CONFIG.logoSrc}
        alt="S.R. Associates logo"
        className="h-10 w-10 rounded-xl object-contain bg-white p-0.5 border border-[#EAD8C5] dark:border-[#242424] shrink-0 shadow-xs"
        width={40}
        height={40}
      />
      {!compact && (
        <span className="leading-none">
          <span className={`block font-display text-lg font-bold tracking-tight ${textColor}`}>
            {BUSINESS_CONFIG.brandName}
          </span>
          <span className={`block text-[10px] font-medium uppercase tracking-[0.16em] mt-1 ${subColor}`}>
            Land Surveying
          </span>
        </span>
      )}
    </span>
  );
};
