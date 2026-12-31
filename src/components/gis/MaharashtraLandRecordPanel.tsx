import React from 'react';
import { ExternalLink, FileCheck2, Landmark, Map, ShieldAlert } from 'lucide-react';

const EXTERNAL_LAND_SERVICES = [
  {
    id: 'bhumi-abhilekh',
    title: 'Maharashtra Bhumi Abhilekh',
    subtitle: '7/12 Land Record Services',
    description:
      'Access Maharashtra land-record services and search for relevant survey/Gat number information.',
    buttonLabel: 'Open Bhumi Abhilekh',
    url: 'https://bhumiabhilekh.maharashtra.gov.in/Services/View712',
    icon: Landmark,
    accentClasses:
      'bg-amber-100/90 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-300/60 dark:border-amber-500/30',
  },
  {
    id: 'land-report',
    title: 'LandReport',
    subtitle: 'Land and Survey Information',
    description:
      'Open the LandReport platform to explore available land-report and survey-number services.',
    buttonLabel: 'Open LandReport',
    url: 'https://app.landreport.in/?_gl=1*1vrlvjf*_gcl_au*MTU1NDY4OTMxOC4xNzk4NzA2Nzg4LjE2ODU0OTI2NS4xNzk4NzA3MzQx*_ga*MzcyMzMyMTM4LjE3OTg3MDY3ODk.*_ga_8NKVPPMPFB*czE3OTg3MDY3ODgkbzEkZzEkdDE3OTg3MDczNDEkajYwJGwwJGgxODg5NTQ0MTA2',
    icon: Map,
    accentClasses:
      'bg-sky-100/90 dark:bg-sky-500/15 text-sky-800 dark:text-sky-300 border-sky-300/60 dark:border-sky-500/30',
  },
] as const;

/**
 * Clean external land-record resource links for GIS Map Explorer.
 * External services only — never claims direct API access or embedded government records.
 */
export const MaharashtraLandRecordPanel: React.FC = () => {
  return (
    <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 sm:p-6 space-y-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="h-10 w-10 rounded-xl bg-[#FDF1E6] dark:bg-[#168BFF]/15 border border-[#EAD8C5] dark:border-[#168BFF]/40 flex items-center justify-center shrink-0">
            <FileCheck2 className="w-5 h-5 text-[#B47B1B] dark:text-[#00C8FF]" />
          </span>
          <div className="space-y-1">
            <h3 className="font-display text-base sm:text-lg font-bold text-[#181411] dark:text-white">
              External Land Record &amp; Survey Resources
            </h3>
            <p className="text-xs sm:text-sm text-[#6E5A49] dark:text-[#A1A1AA] leading-relaxed max-w-2xl">
              Use these external platforms in a new browser tab to locate your survey/Gat number and access land-record documents.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {EXTERNAL_LAND_SERVICES.map((service) => {
          const Icon = service.icon;
          return (
            <article
              key={service.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] p-5 hover:border-[#D49B2A] dark:hover:border-[#168BFF] transition-colors"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`h-11 w-11 rounded-xl border flex items-center justify-center shrink-0 ${service.accentClasses}`}
                    >
                      <Icon className="w-5 h-5" data-keep-color="true" />
                    </span>
                    <div className="min-w-0">
                      <h4 className="font-display text-sm sm:text-base font-bold text-[#181411] dark:text-white leading-snug">
                        {service.title}
                      </h4>
                      <p className="text-xs font-semibold text-[#B47B1B] dark:text-[#00C8FF]">
                        {service.subtitle}
                      </p>
                    </div>
                  </div>
                  <ExternalLink
                    className="w-4 h-4 text-[#6E5A49] dark:text-[#A1A1AA] shrink-0 mt-1"
                    aria-hidden="true"
                  />
                </div>

                <p className="text-xs sm:text-sm text-[#4A3B2E] dark:text-[#C4C4CC] leading-relaxed">
                  {service.description}
                </p>
              </div>

              <div className="pt-1 flex items-center justify-between gap-3">
                <a
                  href={service.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-sr-accent-btn="true"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-[#168BFF] dark:hover:bg-[#0E74E0] px-4 py-2.5 text-xs font-bold text-white transition-colors w-full sm:w-auto"
                >
                  <span>{service.buttonLabel}</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" data-keep-color="true" />
                </a>
                <span className="hidden sm:inline text-[11px] font-medium text-[#6E5A49] dark:text-[#A1A1AA]">
                  Opens in new tab
                </span>
              </div>
            </article>
          );
        })}
      </div>

      <div className="rounded-xl border border-amber-500/35 bg-amber-50/90 dark:bg-amber-950/25 p-3.5 flex items-start gap-2.5 text-[11px] sm:text-xs text-amber-950 dark:text-amber-200 leading-relaxed">
        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" data-keep-color="true" />
        <span>
          <strong>External Service Notice:</strong> Both links open independent external websites. S.R. Associates does not have direct API access to official land records, does not embed these portals, and cannot verify extracts retrieved externally.
        </span>
      </div>
    </div>
  );
};
