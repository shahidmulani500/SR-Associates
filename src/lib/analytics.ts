/**
 * Privacy-safe Google Analytics 4 helper.
 * Tracks page_view, call_tap, and whatsapp_tap without sending personal details.
 */

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

let initialized = false;

export function initGA4(): void {
  const id = import.meta.env.VITE_GA4_ID;
  if (!id || initialized || typeof window === 'undefined') return;
  initialized = true;

  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(script);

  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag(...args: unknown[]) {
    window.dataLayer?.push(args);
  };
  window.gtag('js', new Date());
  window.gtag('config', id, { send_page_view: false });
}

export function trackPageView(path: string, title: string): void {
  if (typeof window !== 'undefined' && window.gtag && import.meta.env.VITE_GA4_ID) {
    window.gtag('event', 'page_view', {
      page_path: path,
      page_title: title,
    });
  }
}

export function trackEvent(
  eventName: 'call_tap' | 'whatsapp_tap' | 'quotation_submitted',
  label: string
): void {
  if (typeof window !== 'undefined' && window.gtag && import.meta.env.VITE_GA4_ID) {
    window.gtag('event', eventName, { event_label: label });
  }
}
