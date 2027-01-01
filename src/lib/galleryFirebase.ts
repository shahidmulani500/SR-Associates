import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from './firebase';

export const GALLERY_PORTFOLIO_CATEGORIES = [
  'DGPS/GNSS Survey',
  'Land Survey',
  'Topographical Survey',
  'Equipment',
  'Field Operations',
  'Brand & UI',
] as const;

export type GalleryPortfolioCategory = (typeof GALLERY_PORTFOLIO_CATEGORIES)[number] | '';
export type GallerySectionPlacement =
  | 'gallery'
  | 'field_operations'
  | 'homepage'
  | 'both'
  | 'services'
  | 'equipment'
  | 'brand'
  | 'media_library';

export interface FirebaseGalleryMediaItem {
  id: string;
  title: string;
  caption: string;
  altText?: string;
  focalPosition?: string;
  category: string;
  section: GallerySectionPlacement;
  location: string;
  dateOfWork: string;
  downloadUrl: string;
  storagePath: string;
  contentType: string;
  sizeBytes: number;
  sortOrder: number;
  published: boolean;
  featured?: boolean;
  archived?: boolean;
  uploadedByUid: string;
  uploadedByEmail?: string;
}

const COLLECTION_NAME = 'gallery_media';
const MEDIA_CACHE_TTL_MS = 60_000;
let publishedCache: { items: FirebaseGalleryMediaItem[]; fetchedAt: number } | null = null;
let publishedInFlight: Promise<FirebaseGalleryMediaItem[]> | null = null;

export function invalidateFirestoreMediaCache(): void {
  publishedCache = null;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sr:customization', { detail: { key: 'gallery_media' } }));
  }
}

export function normalizeCategoryLabel(raw?: string | null): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  const s = trimmed.toLowerCase();
  if (
    s === 'none' ||
    s === 'uncategorized' ||
    s === 'no category' ||
    s === 'general' ||
    s === 'general gallery' ||
    s.includes('total station')
  ) {
    return '';
  }
  if (s.includes('brand') || s.includes('logo') || s === 'ui') return 'Brand & UI';
  if (s.includes('gnss') || s.includes('dgps') || s.includes('gps')) return 'DGPS/GNSS Survey';
  if (s.includes('topo') || s.includes('contour')) return 'Topographical Survey';
  if (s.includes('equip') || s.includes('instrument') || s.includes('leica') || s.includes('trimble') || s.includes('sokkia')) {
    return 'Equipment';
  }
  if (s.includes('field') || s.includes('operation') || s.includes('process') || s.includes('construction')) {
    return 'Field Operations';
  }
  if (s.includes('land survey')) return 'Land Survey';
  return trimmed;
}

function mapDocToMediaItem(id: string, data: Record<string, unknown>): FirebaseGalleryMediaItem {
  return {
    id,
    title: String(data.title || 'Survey Photograph'),
    caption: String(data.caption || ''),
    altText: data.altText ? String(data.altText) : undefined,
    focalPosition: data.focalPosition ? String(data.focalPosition) : 'center',
    category: normalizeCategoryLabel(String(data.category || '')),
    section: (data.section as GallerySectionPlacement) || 'gallery',
    location: String(data.location || ''),
    dateOfWork: String(data.dateOfWork || ''),
    downloadUrl: String(data.downloadUrl || ''),
    storagePath: String(data.storagePath || ''),
    contentType: String(data.contentType || 'image/jpeg'),
    sizeBytes: Number(data.sizeBytes || 0),
    sortOrder: Number(data.sortOrder ?? 100),
    published: Boolean(data.published),
    featured: Boolean(data.featured),
    archived: Boolean(data.archived),
    uploadedByUid: String(data.uploadedByUid || ''),
    uploadedByEmail: data.uploadedByEmail ? String(data.uploadedByEmail) : undefined,
  };
}

/**
 * Loads published media metadata dynamically from Firestore (bounded to 80 docs).
 * Fails cleanly to cached/[] so offline or SQL-only modes still render.
 */
export async function fetchPublishedFirestoreMedia(force = false): Promise<FirebaseGalleryMediaItem[]> {
  const now = Date.now();
  if (!force && publishedCache && now - publishedCache.fetchedAt < MEDIA_CACHE_TTL_MS) {
    return publishedCache.items;
  }
  if (!force && publishedInFlight) return publishedInFlight;

  publishedInFlight = (async () => {
    try {
      const q = query(
        collection(db, COLLECTION_NAME),
        where('published', '==', true),
        limit(80)
      );
      const snap = await getDocs(q);
      const items: FirebaseGalleryMediaItem[] = [];
      snap.forEach((d) => {
        const data = d.data() as Record<string, unknown>;
        if (typeof data.downloadUrl !== 'string' || !data.downloadUrl) return;
        const mapped = mapDocToMediaItem(d.id, data);
        if (!mapped.archived) items.push(mapped);
      });
      const sorted = items.sort((a, b) => a.sortOrder - b.sortOrder);
      publishedCache = { items: sorted, fetchedAt: Date.now() };
      return sorted;
    } catch {
      return publishedCache?.items || [];
    } finally {
      publishedInFlight = null;
    }
  })();
  return publishedInFlight;
}

export async function fetchAllFirestoreMediaForAdmin(): Promise<FirebaseGalleryMediaItem[]> {
  try {
    const snap = await getDocs(query(collection(db, COLLECTION_NAME), limit(200)));
    const items: FirebaseGalleryMediaItem[] = [];
    snap.forEach((d) => {
      const data = d.data() as Record<string, unknown>;
      if (typeof data.downloadUrl !== 'string' || !data.downloadUrl) return;
      items.push(mapDocToMediaItem(d.id, data));
    });
    return items.sort((a, b) => a.sortOrder - b.sortOrder);
  } catch {
    return [];
  }
}

export async function createGalleryMediaDoc(
  mediaId: string,
  payload: Omit<FirebaseGalleryMediaItem, 'id' | 'uploadedByUid' | 'uploadedByEmail'>
): Promise<void> {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in as admin to publish media to Firestore.');
  const safeId = mediaId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120) || `media_${Date.now()}`;
  if (payload.downloadUrl.startsWith('data:')) {
    throw new Error('Cannot store inline base64 data URLs in Firestore. Use Cloud Storage or server media URL.');
  }
  await setDoc(doc(db, COLLECTION_NAME, safeId), {
    title: payload.title.slice(0, 160),
    caption: payload.caption.slice(0, 1200),
    ...(payload.altText ? { altText: payload.altText.slice(0, 240) } : {}),
    ...(payload.focalPosition ? { focalPosition: payload.focalPosition.slice(0, 40) } : {}),
    category: payload.category,
    section: payload.section,
    location: payload.location.slice(0, 200),
    dateOfWork: payload.dateOfWork.slice(0, 40),
    downloadUrl: payload.downloadUrl.slice(0, 2048),
    storagePath: payload.storagePath.slice(0, 400),
    contentType: payload.contentType.slice(0, 80),
    sizeBytes: Math.max(0, Math.min(130_000_000, Math.round(payload.sizeBytes))),
    sortOrder: Math.max(0, Math.min(100_000, Math.round(payload.sortOrder))),
    published: Boolean(payload.published),
    featured: Boolean(payload.featured),
    archived: Boolean(payload.archived),
    uploadedByUid: user.uid,
    uploadedByEmail: (user.email || '').slice(0, 200),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  invalidateFirestoreMediaCache();
}

export async function updateGalleryMediaDoc(
  mediaId: string,
  patch: Partial<
    Pick<
      FirebaseGalleryMediaItem,
      | 'title'
      | 'caption'
      | 'altText'
      | 'focalPosition'
      | 'category'
      | 'section'
      | 'location'
      | 'dateOfWork'
      | 'downloadUrl'
      | 'storagePath'
      | 'contentType'
      | 'sizeBytes'
      | 'sortOrder'
      | 'published'
      | 'featured'
      | 'archived'
    >
  >
): Promise<void> {
  if (typeof patch.downloadUrl === 'string' && patch.downloadUrl.startsWith('data:')) {
    throw new Error('Cannot store inline base64 data URLs in Firestore.');
  }
  await updateDoc(doc(db, COLLECTION_NAME, mediaId), {
    ...patch,
    updatedAt: serverTimestamp(),
  });
  invalidateFirestoreMediaCache();
}

export async function batchUpdateGallerySortOrder(
  orderedIds: string[]
): Promise<void> {
  await auth.authStateReady();
  await Promise.all(
    orderedIds.map((id, idx) =>
      updateDoc(doc(db, COLLECTION_NAME, id), {
        sortOrder: (idx + 1) * 10,
        updatedAt: serverTimestamp(),
      })
    )
  );
  invalidateFirestoreMediaCache();
}

export async function deleteGalleryMediaDoc(mediaId: string): Promise<void> {
  await deleteDoc(doc(db, COLLECTION_NAME, mediaId));
  invalidateFirestoreMediaCache();
}

export function isVideoContentType(contentType?: string | null, url?: string | null): boolean {
  const mime = (contentType || '').toLowerCase();
  if (mime.startsWith('video/')) return true;
  const cleanUrl = (url || '').toLowerCase().split('?')[0];
  return cleanUrl.endsWith('.mp4') || cleanUrl.endsWith('.webm') || cleanUrl.endsWith('.mov');
}
