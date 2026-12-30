import type { LocaleCode } from '../content';
import { translateContentCached } from './translationCache';

/**
 * Removes any legacy Google Translate DOM artifacts or cookies so the
 * native browser / Google Translate popup banner NEVER appears.
 */
export function initGoogleTranslate(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  try {
    // Clear legacy googtrans cookies if previously set
    document.cookie = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
    document.cookie = `googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=.${window.location.hostname};`;
    document.getElementById('google_translate_element')?.remove();
    document.querySelectorAll('.goog-te-banner-frame, .skiptranslate').forEach((el) => el.remove());
    document.body.style.top = '0px';
  } catch {
    // Ignore cookie/DOM restrictions
  }
}

/**
 * Applies the selected language cleanly to the React HTML root
 * (zero third-party DOM mutation, zero Google popup).
 */
export function applyPageLanguage(locale: LocaleCode): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = locale;
  document.documentElement.setAttribute('data-locale', locale);
  initGoogleTranslate();
}

export async function translateDynamicSnippet(
  text: string,
  targetLang: LocaleCode
): Promise<{ translatedText: string; cached: boolean }> {
  return translateContentCached(text, targetLang);
}
