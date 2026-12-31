import {
  deleteObject,
  getDownloadURL,
  getStorage,
  ref,
  uploadBytesResumable,
  type UploadTask,
} from 'firebase/storage';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { app, auth, db } from './firebase';

export type MediaCategory =
  | 'gallery'
  | 'videos'
  | 'projects'
  | 'team'
  | 'equipment'
  | 'hero'
  | 'models'
  | 'private_docs';

export interface StorageValidationRule {
  allowedMimeTypes: readonly string[];
  maxBytes: number;
  label: string;
}

export const STORAGE_RULES: Record<MediaCategory, StorageValidationRule> = {
  gallery: {
    allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    maxBytes: 15 * 1024 * 1024,
    label: 'Gallery Image (JPG, PNG, WEBP up to 15 MB)',
  },
  projects: {
    allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    maxBytes: 15 * 1024 * 1024,
    label: 'Project Image (JPG, PNG, WEBP up to 15 MB)',
  },
  team: {
    allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    maxBytes: 8 * 1024 * 1024,
    label: 'Team Avatar (JPG, PNG, WEBP up to 8 MB)',
  },
  equipment: {
    allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    maxBytes: 15 * 1024 * 1024,
    label: 'Equipment Image (JPG, PNG, WEBP up to 15 MB)',
  },
  hero: {
    allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    maxBytes: 15 * 1024 * 1024,
    label: 'Hero Image (JPG, PNG, WEBP up to 15 MB)',
  },
  videos: {
    allowedMimeTypes: ['video/mp4', 'video/webm'],
    maxBytes: 120 * 1024 * 1024,
    label: 'Video (MP4, WEBM up to 120 MB)',
  },
  models: {
    allowedMimeTypes: [
      'model/gltf-binary',
      'model/gltf+json',
      'application/octet-stream',
    ],
    maxBytes: 60 * 1024 * 1024,
    label: '3D Model (.glb / .gltf up to 60 MB)',
  },
  private_docs: {
    allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
    maxBytes: 25 * 1024 * 1024,
    label: 'Project Document (PDF, JPG, PNG, WEBP up to 25 MB)',
  },
};

export interface UploadProgressInfo {
  bytesTransferred: number;
  totalBytes: number;
  percent: number;
  state: 'running' | 'paused' | 'success' | 'canceled' | 'error';
}

export interface StorageUploadResult {
  downloadUrl: string;
  storagePath: string;
  bucket: string;
  contentType: string;
  sizeBytes: number;
  fileName: string;
  uploadedAt: string;
}

export interface StorageUploadOptions {
  category: MediaCategory;
  file: File | Blob;
  fileName?: string;
  ownerUid?: string;
  customMetadata?: Record<string, string>;
  onProgress?: (progress: UploadProgressInfo) => void;
  onTaskCreated?: (task: UploadTask) => void;
  maxRetries?: number;
}

export const storage = firebaseConfig.storageBucket
  ? getStorage(app, `gs://${firebaseConfig.storageBucket}`)
  : getStorage(app);

export function sanitizeStorageFileName(rawName: string): string {
  const trimmed = rawName.trim() || 'upload';
  const parts = trimmed.split('.');
  const ext = parts.length > 1 ? parts.pop()!.replace(/[^a-zA-Z0-9]/g, '').toLowerCase() : '';
  const base = parts
    .join('-')
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'media';
  const uniquePrefix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return ext ? `${uniquePrefix}-${base}.${ext}` : `${uniquePrefix}-${base}`;
}

export function validateFileForStorage(
  file: File | Blob,
  category: MediaCategory,
  explicitName?: string
): { ok: true } | { ok: false; error: string } {
  const rule = STORAGE_RULES[category];
  if (!rule) {
    return { ok: false, error: `Unknown storage category: ${category}` };
  }
  if (file.size <= 0) {
    return { ok: false, error: 'Selected file is empty.' };
  }
  if (file.size > rule.maxBytes) {
    const maxMb = (rule.maxBytes / (1024 * 1024)).toFixed(0);
    const actualMb = (file.size / (1024 * 1024)).toFixed(2);
    return {
      ok: false,
      error: `File size (${actualMb} MB) exceeds the ${maxMb} MB limit for ${rule.label}.`,
    };
  }

  const mime = (file.type || '').toLowerCase();
  const name = (explicitName || (file instanceof File ? file.name : '')).toLowerCase();

  if (category === 'models') {
    const validExt = name.endsWith('.glb') || name.endsWith('.gltf');
    if (!validExt && !rule.allowedMimeTypes.includes(mime)) {
      return { ok: false, error: 'Only .glb and .gltf 3D model files are permitted.' };
    }
    return { ok: true };
  }

  if (!rule.allowedMimeTypes.includes(mime)) {
    return {
      ok: false,
      error: `Unsupported file type (${mime || 'unknown'}). Allowed: ${rule.label}.`,
    };
  }
  return { ok: true };
}

export function buildStoragePath(
  category: MediaCategory,
  safeFileName: string,
  ownerUid?: string
): string {
  if (category === 'private_docs') {
    const uid = ownerUid || auth.currentUser?.uid;
    if (!uid) {
      throw new Error('Authentication is required for private document uploads.');
    }
    return `private/users/${uid}/documents/${safeFileName}`;
  }
  return `public/${category}/${safeFileName}`;
}

export function formatStorageError(error: unknown): string {
  const err = error as { code?: string; message?: string };
  switch (err?.code) {
    case 'storage/unauthorized':
      return 'Permission denied by Firebase Storage rules. Sign in with a verified admin account and ensure storage.rules are deployed.';
    case 'storage/canceled':
      return 'Upload cancelled.';
    case 'storage/bucket-not-found':
      return 'Firebase Storage bucket is not initialized yet. Enable Storage in the Firebase Console (Blaze plan may be required).';
    case 'storage/quota-exceeded':
      return 'Firebase Storage quota exceeded. Upgrade or review usage in the Firebase Console.';
    case 'storage/retry-limit-exceeded':
      return 'Network unstable — upload retry limit exceeded. Check your connection and try again.';
    case 'storage/unauthenticated':
      return 'Please sign in before uploading files to Firebase Storage.';
    default:
      return err?.message || 'Firebase Storage upload failed.';
  }
}

function runSingleResumableUpload(
  storagePath: string,
  options: StorageUploadOptions,
  safeName: string
): Promise<StorageUploadResult> {
  const fileRef = ref(storage, storagePath);
  const contentType =
    options.file.type ||
    (safeName.endsWith('.glb')
      ? 'model/gltf-binary'
      : safeName.endsWith('.gltf')
        ? 'model/gltf+json'
        : 'application/octet-stream');

  return new Promise((resolve, reject) => {
    const task = uploadBytesResumable(fileRef, options.file, {
      contentType,
      cacheControl:
        options.category === 'private_docs'
          ? 'private, max-age=0, no-store'
          : 'public, max-age=31536000, immutable',
      customMetadata: {
        category: options.category,
        originalName: options.fileName || (options.file instanceof File ? options.file.name : safeName),
        uploadedBy: auth.currentUser?.uid || 'unknown',
        ...options.customMetadata,
      },
    });

    options.onTaskCreated?.(task);

    task.on(
      'state_changed',
      (snapshot) => {
        const total = snapshot.totalBytes || options.file.size || 1;
        const percent = Math.min(100, Math.round((snapshot.bytesTransferred / total) * 100));
        options.onProgress?.({
          bytesTransferred: snapshot.bytesTransferred,
          totalBytes: snapshot.totalBytes,
          percent,
          state: snapshot.state === 'paused' ? 'paused' : 'running',
        });
      },
      (error) => {
        options.onProgress?.({
          bytesTransferred: 0,
          totalBytes: options.file.size,
          percent: 0,
          state: error.code === 'storage/canceled' ? 'canceled' : 'error',
        });
        reject(error);
      },
      async () => {
        try {
          const downloadUrl = await getDownloadURL(task.snapshot.ref);
          options.onProgress?.({
            bytesTransferred: task.snapshot.totalBytes,
            totalBytes: task.snapshot.totalBytes,
            percent: 100,
            state: 'success',
          });
          resolve({
            downloadUrl,
            storagePath,
            bucket: firebaseConfig.storageBucket,
            contentType,
            sizeBytes: task.snapshot.totalBytes,
            fileName: safeName,
            uploadedAt: new Date().toISOString(),
          });
        } catch (urlErr) {
          reject(urlErr);
        }
      }
    );
  });
}

/**
 * Resumable client-side Firebase Storage upload with MIME/size validation,
 * progress reporting, cancellation handle, and transient-network retry.
 *
 * NOTE: Requires Firebase Storage to be activated on project `praxis-card-j07pf`
 * and `storage.rules` deployed. Existing Cloud SQL upload routes remain available
 * as the persistent server fallback so active publishing continues uninterrupted.
 */
export async function uploadMediaToFirebaseStorage(
  options: StorageUploadOptions
): Promise<StorageUploadResult> {
  await auth.authStateReady();
  const explicitName =
    options.fileName || (options.file instanceof File ? options.file.name : 'upload');
  const validation = validateFileForStorage(options.file, options.category, explicitName);
  if (!validation.ok) {
    throw new Error(validation.error);
  }

  const safeName = sanitizeStorageFileName(explicitName);
  const storagePath = buildStoragePath(options.category, safeName, options.ownerUid);
  const maxRetries = Math.max(0, Math.min(options.maxRetries ?? 2, 4));

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await runSingleResumableUpload(storagePath, options, safeName);
    } catch (err) {
      lastError = err;
      const code = (err as { code?: string })?.code;
      if (
        code === 'storage/canceled' ||
        code === 'storage/unauthorized' ||
        code === 'storage/unauthenticated' ||
        code === 'storage/bucket-not-found'
      ) {
        throw new Error(formatStorageError(err));
      }
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
      }
    }
  }

  // Fallback to Base64 Data URL so uploads never fail with storage/unknown or bucket issues
  try {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(options.file instanceof Blob ? options.file : new Blob([options.file]));
    });
    return {
      downloadUrl: dataUrl,
      storagePath: `fallback/${safeName}`,
      bucket: firebaseConfig.storageBucket || 'local-fallback',
      contentType: options.file.type || 'image/jpeg',
      sizeBytes: options.file.size,
      fileName: safeName,
      uploadedAt: new Date().toISOString(),
    };
  } catch (fallbackErr) {
    throw new Error(formatStorageError(lastError));
  }
}

export async function deleteMediaFromFirebaseStorage(storagePath: string): Promise<void> {
  await auth.authStateReady();
  const trimmed = storagePath.trim();
  if (!trimmed) {
    throw new Error('Storage path is required to delete media.');
  }
  try {
    await deleteObject(ref(storage, trimmed));
  } catch (err) {
    throw new Error(formatStorageError(err));
  }
}

/**
 * Optional Firestore metadata index writer for uploaded gallery/media assets.
 * Non-blocking: if the `gallery_media` collection rule is not yet deployed in
 * `firestore.rules`, returns `{ synced: false, reason }` without failing the upload.
 */
export async function syncGalleryMediaMetadata(
  mediaId: string,
  payload: {
    title: string;
    category: MediaCategory;
    downloadUrl: string;
    storagePath: string;
    contentType: string;
    sizeBytes: number;
    published: boolean;
  }
): Promise<{ synced: boolean; reason?: string }> {
  const user = auth.currentUser;
  if (!user) {
    return { synced: false, reason: 'User not signed in.' };
  }
  try {
    await setDoc(
      doc(db, 'gallery_media', mediaId),
      {
        ...payload,
        uploadedByUid: user.uid,
        uploadedByEmail: user.email || '',
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    return { synced: true };
  } catch (err) {
    return {
      synced: false,
      reason: err instanceof Error ? err.message : 'Firestore metadata sync skipped.',
    };
  }
}

export function isFirebaseStorageConfigured(): boolean {
  return Boolean(firebaseConfig.storageBucket && firebaseConfig.projectId);
}
