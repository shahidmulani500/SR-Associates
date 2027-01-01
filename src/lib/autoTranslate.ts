import { useEffect, useMemo, useRef, useState } from 'react';
import type { LocaleCode } from '../content';
import { useApp } from '../contexts/AppContext';

const MEMORY_MAP = new Map<string, string>();
const STORAGE_KEY_PREFIX = 'sr_auto_tr_v2_';
const ACTIVE_LISTENERS = new Set<(busyCount: number) => void>();
let activeRequests = 0;

function notifyBusy(): void {
  ACTIVE_LISTENERS.forEach((fn) => fn(activeRequests));
}

export function subscribeTranslationBusy(listener: (busy: boolean) => void): () => void {
  const wrapper = (count: number) => listener(count > 0);
  ACTIVE_LISTENERS.add(wrapper);
  listener(activeRequests > 0);
  return () => {
    ACTIVE_LISTENERS.delete(wrapper);
  };
}

function hashText(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36) + '_' + input.length;
}

function readCached(locale: LocaleCode, text: string): string | null {
  const key = `${locale}_${hashText(text)}`;
  const mem = MEMORY_MAP.get(key);
  if (mem) return mem;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PREFIX + key);
    if (raw) {
      MEMORY_MAP.set(key, raw);
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function writeCached(locale: LocaleCode, text: string, translated: string): void {
  const key = `${locale}_${hashText(text)}`;
  MEMORY_MAP.set(key, translated);
  try {
    localStorage.setItem(STORAGE_KEY_PREFIX + key, translated);
  } catch {
    // ignore quota errors
  }
}

const IN_FLIGHT_BATCH = new Map<string, Promise<Record<string, string>>>();

export async function translateTextsBatch(
  texts: string[],
  locale: LocaleCode
): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  if (locale === 'en' || texts.length === 0) {
    texts.forEach((t) => {
      out[t] = t;
    });
    return out;
  }

  const unique = Array.from(new Set(texts.map((t) => t.trim()).filter(Boolean)));
  const missing: string[] = [];

  for (const text of unique) {
    const hit = readCached(locale, text);
    if (hit) {
      out[text] = hit;
    } else {
      missing.push(text);
    }
  }

  if (missing.length === 0) return out;

  // Chunk into batches of 30 so API calls stay crisp and reliable
  for (let i = 0; i < missing.length; i += 30) {
    const chunk = missing.slice(i, i + 30);
    const sig = `${locale}::${chunk.join('\u0001')}`;
    let promise = IN_FLIGHT_BATCH.get(sig);
    if (!promise) {
      activeRequests += 1;
      notifyBusy();
      promise = fetch('/api/ai/translate-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ texts: chunk, targetLang: locale }),
      })
        .then(async (res) => {
          const data = (await res.json().catch(() => ({}))) as {
            translations?: Record<string, string>;
          };
          const map = data.translations || {};
          for (const src of chunk) {
            if (typeof map[src] === 'string' && map[src].trim()) {
              writeCached(locale, src, map[src]);
            }
          }
          return map;
        })
        .catch(() => ({}))
        .finally(() => {
          IN_FLIGHT_BATCH.delete(sig);
          activeRequests = Math.max(0, activeRequests - 1);
          notifyBusy();
        });
      IN_FLIGHT_BATCH.set(sig, promise);
    }
    const fetched = await promise;
    for (const src of chunk) {
      out[src] = fetched[src] || readCached(locale, src) || src;
    }
  }

  return out;
}

/**
 * Automatically translates any array of dynamic database strings whenever
 * locale changes away from English. Zero redundant calls via memory + localStorage + SQL cache.
 */
export function useAutoTranslate(texts: Array<string | undefined | null>): (original?: string | null) => string {
  const { locale } = useApp();
  const [dict, setDict] = useState<Record<string, string>>({});
  const lastSigRef = useRef<string>('');

  const cleaned = useMemo(() => {
    const set = new Set<string>();
    for (const item of texts) {
      const s = (item || '').trim();
      if (s.length > 0 && !/^[0-9\s.,:/+\-()]+$/.test(s)) {
        set.add(s);
      }
    }
    return Array.from(set);
  }, [texts]);

  const sig = `${locale}::${cleaned.join('\u0002')}`;

  useEffect(() => {
    if (locale === 'en' || cleaned.length === 0) {
      return;
    }
    if (lastSigRef.current === sig) return;
    lastSigRef.current = sig;

    let alive = true;
    const immediate: Record<string, string> = {};
    const needFetch: string[] = [];

    for (const s of cleaned) {
      const hit = readCached(locale, s);
      if (hit) immediate[s] = hit;
      else needFetch.push(s);
    }

    if (Object.keys(immediate).length > 0) {
      setDict((prev) => ({ ...prev, ...immediate }));
    }

    if (needFetch.length > 0) {
      void translateTextsBatch(needFetch, locale).then((res) => {
        if (alive && Object.keys(res).length > 0) {
          setDict((prev) => ({ ...prev, ...res }));
        }
      });
    }

    return () => {
      alive = false;
    };
  }, [cleaned, locale, sig]);

  return (original?: string | null) => {
    const clean = (original || '').trim();
    if (!clean || locale === 'en') return original || '';
    return dict[clean] || readCached(locale, clean) || clean;
  };
}
