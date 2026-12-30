import React from 'react';
import { Phone, MessageCircle, FileWarning, MessageSquareDashed } from 'lucide-react';
import { SectionHeader } from '../ui/SectionHeader';
import { CopyButton } from '../ui/CopyButton';
import { BUSINESS_CONFIG, buildWhatsAppLink } from '../../config/business';
import { trackEvent } from '../../lib/analytics';
import type { LocaleBundle } from '../../content';

interface PeopleSectionProps {
  content: LocaleBundle;
}

export const PeopleSection: React.FC<PeopleSectionProps> = ({ content }) => {
  return (
    <section id="people" className="bg-paper border-t border-gridline py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader
          eyebrow={content.people.eyebrow}
          title={content.people.title}
          subtitle={content.people.subtitle}
        />

        {/* Team roster — ruled list */}
        <div className="mb-16">
          <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2 mb-5">
            <h3 className="font-display text-2xl font-bold text-navy">{content.people.teamHeading}</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-gridline divide-y sm:divide-y-0 sm:divide-x divide-gridline bg-paper-pure">
            {content.people.team.map((member) => (
              <div key={member.id} className="p-6 flex flex-col justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div
                    className={`h-12 w-12 shrink-0 rounded-md font-display font-bold text-base flex items-center justify-center ${
                      member.isOwner
                        ? 'bg-navy text-paper border-b-2 border-peg'
                        : 'bg-paper-warm text-navy border border-gridline'
                    }`}
                  >
                    {member.initials}
                  </div>
                  <div className="min-w-0">
                    <p className="font-display text-lg font-bold text-navy truncate">{member.name}</p>
                    <p className="text-xs mt-0.5 text-contour font-semibold">{member.role}</p>
                  </div>
                </div>
                {member.phoneDisplay && (
                  <div className="space-y-2 pt-2 border-t border-gridline">
                    <div className="flex items-center justify-between gap-2">
                      <a
                        href={member.phoneHref}
                        onClick={() => trackEvent('call_tap', `team_${member.id}`)}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-peg hover:text-peg-hover tabular-nums"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        {member.phoneDisplay}
                      </a>
                      <CopyButton text={member.phoneDisplay} />
                    </div>
                    <a
                      href={buildWhatsAppLink(
                        member.phoneDisplay.replace(/\D/g, ''),
                        BUSINESS_CONFIG.whatsappPrefill
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackEvent('whatsapp_tap', `team_${member.id}`)}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded bg-contour px-3 py-1.5 text-xs font-semibold text-white hover:bg-contour-light transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      WhatsApp {member.name.split(' ')[0]}
                    </a>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Projects placeholder table */}
        <div className="mb-16">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
            <h3 className="font-display text-2xl font-bold text-navy">
              {content.people.projectsHeading}
            </h3>
            <span className="inline-flex items-center gap-1.5 rounded-sm bg-peg-pale border border-peg/30 px-3 py-1 text-xs font-semibold text-peg w-fit">
              <FileWarning className="w-3.5 h-3.5" />
              {content.people.projectsBadge}
            </span>
          </div>

          <div className="border border-gridline bg-paper-pure divide-y divide-gridline">
            {content.people.projects.map((proj) => (
              <div
                key={proj.id}
                className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-6 items-start"
              >
                <div className="md:col-span-3">
                  <span className="font-display text-xs font-bold uppercase tracking-[0.16em] text-ink-subtle tabular-nums">
                    {proj.code}
                  </span>
                  <span className="block text-xs text-contour font-semibold mt-1">{proj.surveyType}</span>
                </div>
                <div className="md:col-span-9">
                  <p className="font-display text-base font-bold text-navy">{proj.title}</p>
                  <p className="text-sm text-ink-muted mt-1 leading-relaxed">{proj.summary}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Commitment / Client Standards */}
        <div className="border border-gridline bg-paper-warm/70 p-6 sm:p-8 flex flex-col sm:flex-row items-start gap-5">
          <div className="h-11 w-11 shrink-0 rounded-md bg-paper-pure border border-gridline flex items-center justify-center text-contour">
            <MessageSquareDashed className="w-5 h-5" />
          </div>
          <div>
            <p className="font-display text-xs font-semibold uppercase tracking-[0.18em] text-contour mb-1">
              {content.people.testimonialsHeading}
            </p>
            <h4 className="font-display text-lg font-bold text-navy">
              {content.people.testimonialsPlaceholderTitle}
            </h4>
            <p className="mt-1.5 text-sm text-ink-muted leading-relaxed max-w-3xl">
              {content.people.testimonialsPlaceholderText}
            </p>
          </div>
        </div>
        {/* Field & Instrument Photo Gallery */}
        <div className="mt-16">
          <h3 className="font-display text-2xl font-bold text-navy mb-5">Field &amp; Instrument Gallery</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              { src: '/images/total-station.jpg', alt: 'Total Station on tripod' },
              { src: '/images/gnss-rover.jpg', alt: 'GNSS RTK Rover' },
              { src: '/images/auto-level.jpg', alt: 'Auto Level on tripod' },
            ].map((img) => (
              <div key={img.src} className="overflow-hidden rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#0A0A0A] aspect-[4/3]">
                <img src={img.src} alt={img.alt} className="w-full h-full object-contain p-2" loading="lazy" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
