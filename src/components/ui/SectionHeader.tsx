import React from 'react';

interface SectionHeaderProps {
  eyebrow: string;
  title: string;
  subtitle?: string;
  dark?: boolean;
  rightSlot?: React.ReactNode;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  eyebrow,
  title,
  subtitle,
  dark = false,
  rightSlot,
}) => {
  return (
    <div
      className={`flex flex-col gap-5 md:flex-row md:items-end md:justify-between border-b pb-7 mb-10 ${
        dark ? 'border-white/15' : 'border-[#DCCCB4] dark:border-[#242424]'
      }`}
    >
      <div className="max-w-2xl">
        <p
          className={`font-display text-xs font-semibold uppercase tracking-[0.2em] mb-3 inline-flex items-center gap-2 ${
            dark ? 'text-peg' : 'text-[#8C5828] dark:text-[#00C8FF]'
          }`}
        >
          <span className="inline-block w-2 h-2 rounded-full bg-peg" aria-hidden="true" />
          {eyebrow}
        </p>
        <h2
          className={`font-display text-3xl sm:text-4xl lg:text-[2.65rem] font-bold tracking-tight leading-[1.1] ${
            dark ? 'text-paper' : 'text-navy'
          }`}
        >
          {title}
        </h2>
        {subtitle && (
          <p className={`mt-4 text-base sm:text-lg leading-relaxed ${dark ? 'text-paper/75' : 'text-ink-muted'}`}>
            {subtitle}
          </p>
        )}
      </div>
      {rightSlot && <div className="shrink-0">{rightSlot}</div>}
    </div>
  );
};
