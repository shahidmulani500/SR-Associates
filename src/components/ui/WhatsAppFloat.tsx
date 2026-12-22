import React, { useState } from 'react';
import { MessageCircle, X } from 'lucide-react';
import { BUSINESS_CONFIG, buildWhatsAppLink } from '../../config/business';
import { trackEvent } from '../../lib/analytics';

/**
 * Floating WhatsApp button that opens a compact chooser for the 3 team members.
 * Positioned in bottom-left on mobile/desktop or compact bottom-right with safe margin
 * so it never covers form submit buttons.
 */
export const WhatsAppFloat: React.FC = () => {
  const [open, setOpen] = useState(false);

  return (
    <div className="hidden md:flex fixed bottom-4 left-4 z-40 flex-col items-start gap-2">
      {open && (
        <div
          className="w-72 rounded-lg border border-gridline bg-paper-pure shadow-instrument p-4 space-y-3"
          role="dialog"
          aria-label="Choose a team member on WhatsApp"
        >
          <div className="flex items-center justify-between border-b border-gridline pb-2">
            <div>
              <p className="font-display text-xs font-bold uppercase tracking-wider text-contour">
                WhatsApp Team
              </p>
              <p className="text-[11px] text-ink-muted">Tap a surveyor to chat</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded p-1 text-ink-muted hover:bg-paper-warm hover:text-navy"
              aria-label="Close WhatsApp chooser"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-2">
            {BUSINESS_CONFIG.team.map((member) => (
              <a
                key={member.id}
                href={buildWhatsAppLink(member.whatsappDigits, BUSINESS_CONFIG.whatsappPrefill)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  trackEvent('whatsapp_tap', `float_${member.id}`);
                  setOpen(false);
                }}
                className="flex items-center justify-between rounded-md border border-gridline bg-paper px-3 py-2.5 hover:border-contour hover:bg-contour-pale/50 transition-colors"
              >
                <div>
                  <p className="font-display text-sm font-bold text-navy">{member.name}</p>
                  <p className="text-[11px] text-ink-muted">{member.role}</p>
                </div>
                <span className="inline-flex items-center gap-1 rounded bg-contour px-2.5 py-1 text-[11px] font-semibold text-white">
                  <MessageCircle className="w-3 h-3" />
                  Chat
                </span>
              </a>
            ))}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Open WhatsApp team chooser"
        className="inline-flex items-center gap-2 rounded-full bg-contour px-4 py-3 text-sm font-semibold text-white shadow-lg hover:bg-contour-light transition-colors"
      >
        <MessageCircle className="w-5 h-5" />
        <span className="hidden sm:inline">WhatsApp</span>
      </button>
    </div>
  );
};
