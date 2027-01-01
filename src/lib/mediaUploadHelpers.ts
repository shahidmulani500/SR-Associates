import type { EditedImageResult } from '../components/admin/ImageEditorModal';
import {
  isFirebaseStorageConfigured,
  uploadMediaToFirebaseStorage,
  type MediaCategory,
  type UploadProgressInfo,
} from './firebaseStorage';
import {
  createGalleryMediaDoc,
  type GalleryPortfolioCategory,
  type GallerySectionPlacement,
} from './galleryFirebase';
import { apiFetch } from './api';

export function editedResultToFile(result: EditedImageResult): File {
  const byteString = atob(result.base64);
  const ab = new ArrayBuffer(byteString.length);
  const ia = new Uint8Array(ab);
  for (let i = 0; i < byteString.length; i += 1) {
    ia[i] = byteString.charCodeAt(i);
  }
  const blob = new Blob([ab], { type: result.mimeType });
  const ext = result.mimeType === 'image/png' ? 'png' : result.mimeType === 'image/webp' ? 'webp' : 'jpg';
  const baseName = result.fileName.replace(/\.[^.]+$/, '') || `survey-${Date.now()}`;
  return new File([blob], `${baseName}.${ext}`, { type: result.mimeType });
}

export async function optimizeRawImageFile(
  file: File,
  maxDimension = 1800,
  quality = 0.85
): Promise<{ file: File; width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  const scale =
    Math.max(bitmap.width, bitmap.height) > maxDimension
      ? maxDimension / Math.max(bitmap.width, bitmap.height)
      : 1;
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('Could not initialize image canvas.');
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const outMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Image optimization failed.'))),
      outMime,
      outMime === 'image/png' ? undefined : quality
    );
  });
  const ext = outMime === 'image/png' ? 'png' : 'jpg';
  const baseName = file.name.replace(/\.[^.]+$/, '') || `survey-${Date.now()}`;
  return {
    file: new File([blob], `${baseName}.${ext}`, { type: outMime }),
    width,
    height,
  };
}

export interface UploadControlAssetInput {
  file: File;
  storageCategory: MediaCategory;
  title: string;
  caption?: string;
  altText?: string;
  focalPosition?: string;
  portfolioCategory: GalleryPortfolioCategory;
  section: GallerySectionPlacement;
  location?: string;
  dateOfWork?: string;
  sortOrder?: number;
  published?: boolean;
  featured?: boolean;
  onProgress?: (p: UploadProgressInfo) => void;
}

export interface UploadControlAssetOutput {
  url: string;
  storagePath: string;
  mediaId: string;
  source: 'firebase' | 'server_fallback';
}

export function isVideoFile(file: File): boolean {
  const mime = (file.type || '').toLowerCase();
  if (mime.startsWith('video/')) return true;
  return /\.(mp4|webm|mov)$/i.test(file.name);
}

export async function uploadAndRegisterMediaAsset(
  input: UploadControlAssetInput
): Promise<UploadControlAssetOutput> {
  const mediaId = `media_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const isVideo = isVideoFile(input.file);
  const resolvedCategory: MediaCategory = isVideo ? 'videos' : input.storageCategory;
  const resolvedContentType =
    input.file.type ||
    (isVideo ? (input.file.name.toLowerCase().endsWith('.webm') ? 'video/webm' : 'video/mp4') : 'image/jpeg');

  if (isFirebaseStorageConfigured()) {
    try {
      const uploaded = await uploadMediaToFirebaseStorage({
        category: resolvedCategory,
        file: input.file,
        onProgress: input.onProgress,
      });
      await createGalleryMediaDoc(mediaId, {
        title: input.title.trim() || (isVideo ? 'Survey Video' : 'Survey Asset'),
        caption: (input.caption || '').trim(),
        altText: (input.altText || input.title || 'Survey Asset').trim(),
        focalPosition: input.focalPosition || 'center',
        category: input.portfolioCategory,
        section: input.section,
        location: (input.location || 'Pune, Maharashtra').trim(),
        dateOfWork: input.dateOfWork || new Date().toISOString().slice(0, 10),
        downloadUrl: uploaded.downloadUrl,
        storagePath: uploaded.storagePath,
        contentType: uploaded.contentType,
        sizeBytes: uploaded.sizeBytes,
        sortOrder: input.sortOrder ?? 100,
        published: input.published ?? true,
        featured: Boolean(input.featured),
        archived: false,
      });
      return {
        url: uploaded.downloadUrl,
        storagePath: uploaded.storagePath,
        mediaId,
        source: 'firebase',
      };
    } catch {
      // Fall through to SQL server upload fallback if Firebase Storage bucket isn't active
    }
  }

  // Fallback to Cloud SQL upload endpoint so admin workflows never dead-end
  if (input.file.size > 20 * 1024 * 1024) {
    throw new Error('File exceeds 20 MB fallback limit. Enable Firebase Storage for larger video uploads.');
  }
  const buf = await input.file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.byteLength; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  const base64 = btoa(binary);
  const res = await apiFetch<{ image?: { imageUrl?: string; mimeType?: string; sizeBytes?: number } }>(
    '/api/admin/gallery/upload',
    {
      method: 'POST',
      body: JSON.stringify({
        projectTitle: input.title.trim() || (isVideo ? 'Survey Video' : 'Survey Asset'),
        projectName: input.title.trim() || (isVideo ? 'Survey Video' : 'Survey Asset'),
        location: input.location || 'Pune, Maharashtra',
        caption: input.caption || '',
        surveyType: input.portfolioCategory,
        sortOrder: input.sortOrder ?? 100,
        imageBase64: base64,
        mimeType: resolvedContentType,
        status: input.published === false ? 'draft' : 'published',
        assignedSections:
          input.section === 'field_operations'
            ? ['field_operations']
            : input.section === 'both'
            ? ['gallery', 'field_operations']
            : ['gallery'],
      }),
    }
  );
  const url = res.image?.imageUrl;
  if (!url) {
    throw new Error('Media upload did not return a valid asset URL.');
  }

  // Best-effort sync of the short persistent URL to Firestore so Media Library displays it immediately
  await createGalleryMediaDoc(mediaId, {
    title: input.title.trim() || (isVideo ? 'Survey Video' : 'Survey Asset'),
    caption: (input.caption || '').trim(),
    altText: (input.altText || input.title || 'Survey Asset').trim(),
    focalPosition: input.focalPosition || 'center',
    category: input.portfolioCategory,
    section: input.section,
    location: (input.location || 'Pune, Maharashtra').trim(),
    dateOfWork: input.dateOfWork || new Date().toISOString().slice(0, 10),
    downloadUrl: url,
    storagePath: '',
    contentType: res.image?.mimeType || resolvedContentType,
    sizeBytes: res.image?.sizeBytes || input.file.size,
    sortOrder: input.sortOrder ?? 100,
    published: input.published ?? true,
    featured: Boolean(input.featured),
    archived: false,
  }).catch(() => undefined);

  return {
    url,
    storagePath: '',
    mediaId,
    source: 'server_fallback',
  };
}
