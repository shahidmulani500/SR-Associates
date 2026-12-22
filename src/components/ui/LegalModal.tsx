import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface LegalModalProps {
  open: boolean;
  title: string;
  updated: string;
  sections: { heading: string; body: string }[];
  onClose: () => void;
}

export const LegalModal: React.FC<LegalModalProps> = ({ open, title, updated, sections, onClose }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy-deep/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-lg bg-paper border border-gridline shadow-instrument p-6 sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-gridline pb-4 mb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-peg mb-1">{updated}</p>
            <h2 id="legal-modal-title" className="font-display text-2xl font-bold text-navy">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-2 text-ink-muted hover:bg-paper-warm hover:text-navy transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-5">
          {sections.map((s) => (
            <div key={s.heading}>
              <h3 className="font-display text-base font-semibold text-navy mb-1.5">{s.heading}</h3>
              <p className="text-sm leading-relaxed text-ink-muted">{s.body}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 pt-4 border-t border-gridline flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-navy px-5 py-2.5 text-sm font-semibold text-paper hover:bg-navy-soft transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
