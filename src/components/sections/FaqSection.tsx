import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { SectionHeader } from '../ui/SectionHeader';
import type { LocaleBundle } from '../../content';

interface FaqSectionProps {
  content: LocaleBundle;
}

export const FaqSection: React.FC<FaqSectionProps> = ({ content }) => {
  const [openId, setOpenId] = useState<string | null>(content.faqs.items[0].id);

  return (
    <section id="faq" className="bg-paper-warm border-t border-gridline py-20 lg:py-24">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <SectionHeader eyebrow={content.faqs.eyebrow} title={content.faqs.title} />

        <div className="divide-y divide-gridline border-t border-b border-gridline bg-paper-pure">
          {content.faqs.items.map((item) => {
            const isOpen = openId === item.id;
            return (
              <div key={item.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? null : item.id)}
                  aria-expanded={isOpen}
                  aria-controls={`faq-panel-${item.id}`}
                  className="w-full px-5 sm:px-6 py-5 text-left flex items-center justify-between gap-4 hover:bg-paper transition-colors"
                >
                  <span className="font-display text-base sm:text-lg font-semibold text-navy">
                    {item.question}
                  </span>
                  <ChevronDown
                    className={`w-5 h-5 shrink-0 text-peg transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                <div
                  id={`faq-panel-${item.id}`}
                  role="region"
                  hidden={!isOpen}
                  className="px-5 sm:px-6 pb-5 pt-0 text-sm sm:text-base leading-relaxed text-ink-muted"
                >
                  {item.answer}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
