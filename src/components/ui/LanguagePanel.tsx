import React, { useEffect, useRef, useState } from 'react';
import { Check, Languages, Loader2, X } from 'lucide-react';
import type { LocaleCode } from '../../content';
import { subscribeTranslationBusy } from '../../lib/autoTranslate';

const LANGUAGES: Array<{
  code: LocaleCode;
  short: string;
  englishName: string;
  nativeName: string;
  sample: string;
}> = [
  {
    code: 'en',
    short: 'EN',
    englishName: 'English',
    nativeName: 'English',
    sample: 'Total Station, GNSS/RTK & Auto Level Surveys',
  },
  {
    code: 'mr',
    short: 'मर',
    englishName: 'Marathi',
    nativeName: 'मराठी',
    sample: 'टोटल स्टेशन, GNSS/RTK आणि अचूक जमीन मोजणी',
  },
  {
    code: 'hi',
    short: 'हिं',
    englishName: 'Hindi',
    nativeName: 'हिन्दी',
    sample: 'टोटल स्टेशन, GNSS/RTK और सटीक भूमि सर्वेक्षण',
  },
];

interface LanguagePanelProps {
  locale: LocaleCode;
  onChangeLocale: (loc: LocaleCode) => void;
  compact?: boolean;
}

/**
 * Clean Global Website Language Switcher.
 * Immediately switches all static UI and triggers cached automatic translation
 * for dynamic database content (no manual text-paste box).
 */
export const LanguagePanel: React.FC<LanguagePanelProps> = ({
  locale,
  onChangeLocale,
  compact = false,
}) => {
  const [open, setOpen] = useState(false);
  const [translating, setTranslating] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return subscribeTranslationBusy(setTranslating);
  }, []);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  const currentLang = LANGUAGES.find((l) => l.code === locale) || LANGUAGES[0];

  return (
    <div ref={panelRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        aria-label="Select website language"
        aria-expanded={open}
        className={`inline-flex items-center gap-1.5 rounded-lg border border-gridline bg-paper-pure text-navy hover:border-peg transition-colors ${
          compact ? 'px-2.5 py-2 text-xs font-semibold' : 'px-3 py-2 text-xs font-semibold'
        }`}
      >
        {translating ? (
          <Loader2 className="w-3.5 h-3.5 text-peg shrink-0 animate-spin" />
        ) : (
          <Languages className="w-3.5 h-3.5 text-peg shrink-0" />
        )}
        <span className="font-bold">{currentLang.nativeName}</span>
        <span className="text-[10px] font-bold uppercase text-ink-subtle hidden sm:inline">
          ({currentLang.short})
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Select Language"
          className="fixed inset-x-3 top-16 sm:inset-x-auto sm:absolute sm:right-0 sm:top-auto sm:mt-2 w-auto sm:w-[320px] rounded-xl border border-gridline bg-paper-pure shadow-instrument z-50 overflow-hidden"
        >
          <div className="flex items-center justify-between px-4 py-3 bg-navy text-paper">
            <div className="flex items-center gap-2">
              <Languages className="w-4 h-4 text-peg" />
              <div>
                <h3 className="font-display text-sm font-bold leading-tight">
                  Language
                </h3>
                <p className="text-[11px] text-paper/70">
                  Instant full-site translation
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-md p-1 text-paper/75 hover:bg-paper/10 hover:text-white"
              aria-label="Close language menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3 space-y-2">
            {LANGUAGES.map((lang) => {
              const active = locale === lang.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => {
                    onChangeLocale(lang.code);
                    setOpen(false);
                  }}
                  className={`w-full text-left rounded-lg border p-3 transition-all flex items-start justify-between gap-2.5 ${
                    active
                      ? 'border-peg bg-peg-pale/60 text-navy shadow-xs'
                      : 'border-gridline bg-paper hover:border-navy/30 text-navy'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-display text-sm font-bold">{lang.nativeName}</span>
                      <span className="text-[11px] text-ink-subtle font-medium">
                        {lang.englishName}
                      </span>
                    </div>
                    <p
                      lang={lang.code}
                      className="text-xs text-ink-muted mt-1 leading-relaxed break-words"
                    >
                      {lang.sample}
                    </p>
                  </div>
                  <div
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                      active
                        ? 'border-peg bg-peg text-white'
                        : 'border-gridline bg-paper-pure text-transparent'
                    }`}
                  >
                    <Check className="w-3 h-3" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
