import type { LocaleCode } from '../content';

const MEMORY_CACHE = new Map<string, string>();
const IN_FLIGHT = new Map<string, Promise<string>>();
const STORAGE_PREFIX = 'sr_tr_cache_v1_';

function simpleHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36) + '_' + input.length;
}

export async function translateContentCached(
  text: string,
  targetLang: LocaleCode
): Promise<{ translatedText: string; cached: boolean }> {
  const clean = text.trim();
  if (!clean) return { translatedText: '', cached: true };

  const key = `${targetLang}_${simpleHash(clean)}`;

  // 1. In-memory cache hit
  const mem = MEMORY_CACHE.get(key);
  if (mem) return { translatedText: mem, cached: true };

  // 2. LocalStorage cache hit
  try {
    const stored = localStorage.getItem(STORAGE_PREFIX + key);
    if (stored) {
      MEMORY_CACHE.set(key, stored);
      return { translatedText: stored, cached: true };
    }
  } catch {
    // ignore storage limits
  }

  // 3. Deduplicate in-flight requests
  let pending = IN_FLIGHT.get(key);
  if (!pending) {
    pending = (async () => {
      const res = await fetch('/api/ai/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: clean, targetLang }),
      });
      const data = (await res.json()) as { translatedText?: string; error?: string };
      if (!res.ok || !data.translatedText) {
        throw new Error(data.error || `Translation failed (${res.status})`);
      }
      MEMORY_CACHE.set(key, data.translatedText);
      try {
        localStorage.setItem(STORAGE_PREFIX + key, data.translatedText);
      } catch {
        // ignore quota errors
      }
      return data.translatedText;
    })();
    IN_FLIGHT.set(key, pending);
    pending.finally(() => IN_FLIGHT.delete(key));
  }

  const translatedText = await pending;
  return { translatedText, cached: false };
}
