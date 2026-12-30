import React from 'react';
import { BUSINESS_CONFIG } from '../../config/business';

interface LogoProps {
  dark?: boolean;
  compact?: boolean;
}

/** S.R. Associates official logo rendered without distortion. */
export const Logo: React.FC<LogoProps> = ({ dark = true, compact = false }) => {
  const textColor = dark ? 'text-white' : 'text-white';
  const subColor = dark ? 'text-[#A1A1AA]' : 'text-[#A1A1AA]';

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <img
        src={BUSINESS_CONFIG.logoSrc}
        alt="S.R. Associates logo"
        className="h-10 w-10 rounded-lg object-contain bg-[#0A0A0A] p-0.5 border border-[#242424] shrink-0"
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
