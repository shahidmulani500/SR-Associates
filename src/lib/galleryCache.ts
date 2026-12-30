import type { GalleryCategoryItem, GalleryImageItem } from '../types/platform';

export interface PublicGalleryPayload {
  categories: GalleryCategoryItem[];
  images: GalleryImageItem[];
}

const CACHE_TTL_MS = 15_000;

let cachedPayload: PublicGalleryPayload | null = null;
let cachedAt = 0;
let cachedMode: 'published' | 'draft' = 'published';
let inFlightRequest: Promise<PublicGalleryPayload> | null = null;
const listeners = new Set<(payload: PublicGalleryPayload) => void>();

export function invalidateGalleryCache() {
  cachedPayload = null;
  cachedAt = 0;
  inFlightRequest = null;
}

export async function fetchPublicGalleryCached(
  force = false,
  previewDraft = false
): Promise<PublicGalleryPayload> {
  const mode: 'published' | 'draft' = previewDraft ? 'draft' : 'published';
  const now = Date.now();
  if (!force && cachedPayload && cachedMode === mode && now - cachedAt < CACHE_TTL_MS) {
    return cachedPayload;
  }

  if (!force && cachedMode === mode && inFlightRequest) {
    return inFlightRequest;
  }

  const qs = previewDraft ? '?preview=draft' : '';
  const req = fetch(`/api/gallery/public${qs}`, { credentials: 'include' })
    .then(async (res) => {
      if (!res.ok) {
        throw new Error('Failed to load gallery');
      }
      const data = (await res.json()) as {
        categories?: GalleryCategoryItem[];
        images?: GalleryImageItem[];
      };
      const payload: PublicGalleryPayload = {
        categories: Array.isArray(data.categories) ? data.categories : [],
        images: Array.isArray(data.images) ? data.images : [],
      };
      cachedPayload = payload;
      cachedMode = mode;
      cachedAt = Date.now();
      listeners.forEach((cb) => cb(payload));
      return payload;
    })
    .finally(() => {
      if (inFlightRequest === req) {
        inFlightRequest = null;
      }
    });

  cachedMode = mode;
  inFlightRequest = req;
  return req;
}

export function subscribeGalleryCache(cb: (payload: PublicGalleryPayload) => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

if (typeof window !== 'undefined') {
  window.addEventListener('sr:realtime', (evt: Event) => {
    const custom = evt as CustomEvent<{ type?: string }>;
    if (custom.detail?.type === 'cms:updated') {
      invalidateGalleryCache();
      void fetchPublicGalleryCached(true).catch(() => undefined);
    }
  });
}
