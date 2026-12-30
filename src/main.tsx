import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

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
