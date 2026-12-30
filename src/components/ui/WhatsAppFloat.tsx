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
          className="w-72 rounded-2xl border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0]/95 dark:bg-[#0A0A0A]/95 shadow-xl dark:shadow-instrument p-4 space-y-3 backdrop-blur-md"
          role="dialog"
          aria-label="WhatsApp S.R. Associates"
        >
          <div className="flex items-center justify-between border-b border-[#DCCCB4] dark:border-[#242424] pb-2">
            <div>
              <p className="font-display text-xs font-bold uppercase tracking-wider text-[#8C5828] dark:text-[#00C8FF]">
                WhatsApp Support
              </p>
              <p className="text-[11px] text-[#614F3D] dark:text-[#A1A1AA]">Message our field team directly</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded p-1 text-[#614F3D] dark:text-[#A1A1AA] hover:bg-[#EDE3D0] dark:hover:bg-[#111111] hover:text-[#241A12] dark:hover:text-white"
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
            className="flex items-center justify-between rounded-xl border border-[#8C5828]/40 dark:border-[#168BFF]/40 bg-[#8C5828]/10 dark:bg-[#168BFF]/10 px-3 py-2.5 hover:border-[#8C5828] dark:hover:border-[#168BFF] transition-colors"
          >
            <div>
              <p className="font-display text-sm font-bold text-[#241A12] dark:text-white">{BUSINESS_CONFIG.owner.name}</p>
              <p className="text-[11px] text-[#8C5828] dark:text-[#00C8FF]">Primary Office &amp; Enquiries</p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-lg bg-[#8C5828] dark:bg-[#168BFF] px-2.5 py-1 text-[11px] font-semibold text-white">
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
                className="flex items-center justify-between rounded-xl border border-[#DCCCB4] dark:border-[#242424] bg-[#EDE3D0]/60 dark:bg-[#050505] px-3 py-2 hover:border-[#8C5828]/60 dark:hover:border-[#168BFF]/60 transition-colors"
              >
                <div>
                  <p className="font-display text-xs font-bold text-[#241A12] dark:text-white">{member.name}</p>
                  <p className="text-[10px] text-[#614F3D] dark:text-[#A1A1AA]">{member.role}</p>
                </div>
                <span className="text-[11px] font-semibold text-[#8C5828] dark:text-[#00C8FF]">Chat →</span>
              </a>
            ))}
          </div>
        </div>
      )}

      <div className="group flex items-center gap-2">
        <span className="hidden sm:inline-block pointer-events-none opacity-0 translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all rounded-lg border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#0A0A0A] px-2.5 py-1.5 text-[11px] font-semibold text-[#241A12] dark:text-white shadow-md dark:shadow-sheet">
          {label}
        </span>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label={label}
          className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-[#8C5828]/60 dark:border-[#168BFF]/60 bg-[#8C5828] dark:bg-gradient-to-br dark:from-[#168BFF] dark:to-[#00C8FF] text-white shadow-lg hover:scale-105 transition-transform"
        >
          <MessageCircle className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};
