import React, { useEffect, useRef, useState } from 'react';
import { Languages, Check, Sparkles, Loader2, X, Copy } from 'lucide-react';
import type { LocaleCode } from '../../content';
import { translateDynamicSnippet } from '../../lib/translate';
import { useApp } from '../../contexts/AppContext';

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
 * Modern zero-popup Language & Instant Translator Panel.
 * Switches app locale natively in React without triggering Google Translate popups
 * and preserves Devanagari script layout cleanly across cards and modals.
 */
export const LanguagePanel: React.FC<LanguagePanelProps> = ({
  locale,
  onChangeLocale,
  compact = false,
}) => {
  const { pushToast } = useApp();
  const [open, setOpen] = useState(false);
  const [snippetInput, setSnippetInput] = useState('');
  const [snippetOutput, setSnippetOutput] = useState('');
  const [snippetTarget, setSnippetTarget] = useState<LocaleCode>('hi');
  const [translating, setTranslating] = useState(false);
  const [fromCache, setFromCache] = useState(false);
  const [snippetCopied, setSnippetCopied] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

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

  const handleSnippetTranslate = async () => {
    const text = snippetInput.trim();
    if (!text) return;
    setTranslating(true);
    try {
      const res = await translateDynamicSnippet(text, snippetTarget);
      setSnippetOutput(res.translatedText);
      setFromCache(res.cached);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Translation failed.', 'error');
    } finally {
      setTranslating(false);
    }
  };

  return (
    <div ref={panelRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        aria-label="Open language and translation panel"
        aria-expanded={open}
        className={`inline-flex items-center gap-1.5 rounded-lg border border-gridline bg-paper-pure text-navy hover:border-peg transition-colors ${
          compact ? 'px-2.5 py-2 text-xs font-semibold' : 'px-3 py-2 text-xs font-semibold'
        }`}
      >
        <Languages className="w-3.5 h-3.5 text-peg shrink-0" />
        <span className="font-bold">{currentLang.nativeName}</span>
        <span className="text-[10px] font-bold uppercase text-ink-subtle hidden sm:inline">
          ({currentLang.short})
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Language and Translation Settings"
          className="fixed inset-x-3 top-16 sm:inset-x-auto sm:absolute sm:right-0 sm:top-auto sm:mt-2 w-auto sm:w-[360px] rounded-xl border border-gridline bg-paper-pure shadow-instrument z-50 overflow-hidden"
        >
          <div className="flex items-center justify-between px-4 py-3 bg-navy text-paper">
            <div className="flex items-center gap-2">
              <Languages className="w-4 h-4 text-peg" />
              <div>
                <h3 className="font-display text-sm font-bold leading-tight">
                  Language &amp; Translation
                </h3>
                <p className="text-[11px] text-paper/70">
                  Native display — zero browser popups
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-md p-1 text-paper/75 hover:bg-paper/10 hover:text-white"
              aria-label="Close language panel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3.5 space-y-2">
            {LANGUAGES.map((lang) => {
              const active = locale === lang.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => {
                    onChangeLocale(lang.code);
                    setSnippetTarget(lang.code);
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

          {/* Instant Cached Text Translator */}
          <div className="border-t border-gridline bg-paper p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-display font-bold uppercase tracking-wider text-navy">
                <Sparkles className="w-3.5 h-3.5 text-peg" />
                Translate Site Notes / Text
              </span>
              <select
                aria-label="Target language for snippet translation"
                value={snippetTarget}
                onChange={(e) => setSnippetTarget(e.target.value as LocaleCode)}
                className="rounded border border-gridline bg-paper-pure px-2 py-1 text-[11px] font-semibold text-navy"
              >
                <option value="hi">→ हिन्दी (Hindi)</option>
                <option value="mr">→ मराठी (Marathi)</option>
                <option value="en">→ English</option>
              </select>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={snippetInput}
                onChange={(e) => setSnippetInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleSnippetTranslate();
                  }
                }}
                placeholder="Paste survey note or message..."
                className="flex-1 min-w-0 rounded-md border border-gridline bg-paper-pure px-2.5 py-1.5 text-xs text-navy"
              />
              <button
                type="button"
                disabled={translating || !snippetInput.trim()}
                onClick={() => void handleSnippetTranslate()}
                className="inline-flex items-center gap-1 rounded-md bg-navy px-3 py-1.5 text-xs font-semibold text-paper hover:bg-navy-soft disabled:opacity-50 shrink-0"
              >
                {translating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Translate'}
              </button>
            </div>

            {snippetOutput && (
              <div className="rounded-lg border border-gridline bg-paper-pure p-2.5 text-xs text-navy space-y-1">
                <div className="flex items-center justify-between text-[10px] text-ink-subtle">
                  <span>{fromCache ? 'Instant Cached Result' : 'Translated'}</span>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(snippetOutput);
                      setSnippetCopied(true);
                      setTimeout(() => setSnippetCopied(false), 1800);
                    }}
                    className="inline-flex items-center gap-1 text-peg font-semibold hover:underline"
                  >
                    {snippetCopied ? <Check className="w-3 h-3 text-contour" /> : <Copy className="w-3 h-3" />}
                    {snippetCopied ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p lang={snippetTarget} className="leading-relaxed break-words">
                  {snippetOutput}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
