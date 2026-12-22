import React from 'react';
import { Phone, MessageCircle } from 'lucide-react';
import { BUSINESS_CONFIG, buildWhatsAppLink } from '../../config/business';
import { trackEvent } from '../../lib/analytics';

/** Sticky Call / WhatsApp bar on mobile devices only. */
export const MobileStickyBar: React.FC = () => {
  const waHref = buildWhatsAppLink(
    BUSINESS_CONFIG.owner.whatsappDigits,
    BUSINESS_CONFIG.whatsappPrefill
  );

  return (
    <div className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-gridline bg-paper/95 backdrop-blur-md px-3 py-2 flex items-center gap-2">
      <a
        href={BUSINESS_CONFIG.owner.phoneHref}
        onClick={() => trackEvent('call_tap', 'mobile_sticky_bar')}
        className="flex-1 inline-flex items-center justify-center gap-2 rounded-md bg-navy px-3 py-2.5 text-xs font-semibold text-paper tabular-nums"
      >
        <Phone className="w-4 h-4 text-peg" />
        Call Now
      </a>
      <a
        href={waHref}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => trackEvent('whatsapp_tap', 'mobile_sticky_bar')}
        className="flex-1 inline-flex items-center justify-center gap-2 rounded-md bg-contour px-3 py-2.5 text-xs font-semibold text-white"
      >
        <MessageCircle className="w-4 h-4" />
        WhatsApp
      </a>
    </div>
  );
};
