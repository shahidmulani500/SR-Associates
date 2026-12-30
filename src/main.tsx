import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import './index.css';

// Register the PWA service worker cleanly (auto-updates silently when new versions ship)
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  try {
    registerSW({
      immediate: true,
      onRegisterError() {
        // Ignore registration errors in restricted embedded previews
      },
    });
  } catch {
    // ignore
  }
}

// Mandatory Google Maps Platform Quota Defense (Case A):
// Catch Maps SDK auth & OverQuotaMapError failures early and broadcast 'gmp-quota-exceeded'.
(function initGoogleMapsQuotaGuard() {
  if (typeof window === 'undefined') return;
  const gWin = window as unknown as { gm_authFailure?: () => void };
  const prevAuthFail = gWin.gm_authFailure;
  gWin.gm_authFailure = () => {
    try {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded', { detail: { reason: 'gm_authFailure' } }));
    } catch {
      // ignore
    }
    if (typeof prevAuthFail === 'function') prevAuthFail();
  };

  const origConsoleError = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    try {
      const joined = args.map((a) => String(a ?? '')).join(' ');
      if (
        joined.includes('OverQuotaMapError') ||
        joined.includes('over-quota') ||
        joined.includes('RefererNotAllowedMapError')
      ) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded', { detail: { reason: joined.slice(0, 140) } }));
      }
    } catch {
      // ignore
    }
    origConsoleError(...args);
  };
})();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
