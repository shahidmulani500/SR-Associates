import React, { useState } from 'react';
import { MessageCircle, X } from 'lucide-react';
import { BUSINESS_CONFIG, buildWhatsAppLink } from '../../config/business';
import { trackEvent } from '../../lib/analytics';
import { useApp } from '../../contexts/AppContext';

/**
 * Clean floating WhatsApp quick action pinned safely in bottom-right above mobile nav,
 * driven by Admin CMS visibility/phone/prefill controls.
 */
export const WhatsAppFloat: React.FC = () => {
  const { cmsConfig } = useApp();
  const [open, setOpen] = useState(false);

  if (cmsConfig.whatsappVisible === false) {
    return null;
  }

  const officeDigits = (cmsConfig.whatsappNumber || BUSINESS_CONFIG.owner.whatsappDigits).replace(/\D/g, '');
  const prefill = cmsConfig.whatsappPrefill || BUSINESS_CONFIG.whatsappPrefill;
  const label = cmsConfig.whatsappLabel || 'Chat with us';

  return (
    <div className="fixed bottom-[4.75rem] min-[840px]:bottom-5 right-4 z-30 flex flex-col items-end gap-2">
      {open && (
        <div
          data-no-swipe="true"
          className="w-72 rounded-2xl border border-slate-200 dark:border-[#242424] bg-white/95 dark:bg-[#0A0A0A]/95 shadow-xl dark:shadow-instrument p-4 space-y-3 backdrop-blur-md"
          role="dialog"
          aria-label="WhatsApp S.R. Associates"
        >
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#242424] pb-2">
            <div>
              <p className="font-display text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-[#00C8FF]">
                WhatsApp Support
              </p>
              <p className="text-[11px] text-slate-600 dark:text-[#A1A1AA]">Message our field team directly</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded p-1 text-slate-500 dark:text-[#A1A1AA] hover:bg-slate-100 dark:hover:bg-[#111111] hover:text-slate-900 dark:hover:text-white"
              aria-label="Close WhatsApp menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <a
            href={buildWhatsAppLink(officeDigits, prefill)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              trackEvent('whatsapp_tap', 'float_primary');
              setOpen(false);
            }}
            className="flex items-center justify-between rounded-xl border border-[#168BFF]/40 bg-[#168BFF]/10 px-3 py-2.5 hover:border-[#168BFF] transition-colors"
          >
            <div>
              <p className="font-display text-sm font-bold text-slate-900 dark:text-white">{BUSINESS_CONFIG.owner.name}</p>
              <p className="text-[11px] text-sky-600 dark:text-[#00C8FF]">Primary Office &amp; Enquiries</p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-lg bg-[#168BFF] px-2.5 py-1 text-[11px] font-semibold text-white">
              <MessageCircle className="w-3 h-3" /> Chat
            </span>
          </a>

          <div className="space-y-1.5">
            {BUSINESS_CONFIG.team.map((member) => (
              <a
                key={member.id}
                href={buildWhatsAppLink(member.whatsappDigits, prefill)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  trackEvent('whatsapp_tap', `float_${member.id}`);
                  setOpen(false);
                }}
                className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#050505] px-3 py-2 hover:border-[#168BFF]/60 transition-colors"
              >
                <div>
                  <p className="font-display text-xs font-bold text-slate-900 dark:text-white">{member.name}</p>
                  <p className="text-[10px] text-slate-600 dark:text-[#A1A1AA]">{member.role}</p>
                </div>
                <span className="text-[11px] font-semibold text-sky-600 dark:text-[#00C8FF]">Chat →</span>
              </a>
            ))}
          </div>
        </div>
      )}

      <div className="group flex items-center gap-2">
        <span className="hidden sm:inline-block pointer-events-none opacity-0 translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all rounded-lg border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#0A0A0A] px-2.5 py-1.5 text-[11px] font-semibold text-slate-900 dark:text-white shadow-md dark:shadow-sheet">
          {label}
        </span>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label={label}
          className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-[#168BFF]/60 bg-gradient-to-br from-[#168BFF] to-[#00C8FF] text-white shadow-glow hover:scale-105 transition-transform"
        >
          <MessageCircle className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};
