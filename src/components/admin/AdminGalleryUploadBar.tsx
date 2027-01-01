import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Images,
  Loader2,
  MapPin,
  Trash2,
  UploadCloud,
  Video,
  X,
} from 'lucide-react';
import {
  GALLERY_PORTFOLIO_CATEGORIES,
  type GallerySectionPlacement,
} from '../../lib/galleryFirebase';
import {
  isVideoFile,
  optimizeRawImageFile,
  uploadAndRegisterMediaAsset,
} from '../../lib/mediaUploadHelpers';
import { invalidateGalleryCache } from '../../lib/galleryCache';

interface StagedGalleryFile {
  id: string;
  file: File;
  previewUrl: string;
  isVideo: boolean;
  title: string;
  caption: string;
  category: string;
  section: GallerySectionPlacement;
  location: string;
  published: boolean;
  status: 'ready' | 'uploading' | 'done' | 'error';
  progress: number;
  error?: string;
}

interface AdminGalleryUploadBarProps {
  existingCount: number;
  onUploaded: () => Promise<void> | void;
  onToast: (message: string, type: 'success' | 'error' | 'warning' | 'info') => void;
}

const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ACCEPTED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_VIDEO_BYTES = 20 * 1024 * 1024;

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const AdminGalleryUploadBar: React.FC<AdminGalleryUploadBarProps> = ({
  existingCount,
  onUploaded,
  onToast,
}) => {
  const [staged, setStaged] = useState<StagedGalleryFile[]>([]);
  const [defaultSection, setDefaultSection] = useState<GallerySectionPlacement>('gallery');
  const [defaultCategory, setDefaultCategory] = useState<string>('');
  const [defaultLocation, setDefaultLocation] = useState<string>('');
  const [publishing, setPublishing] = useState(false);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  const imgInputRef = useRef<HTMLInputElement | null>(null);
  const vidInputRef = useRef<HTMLInputElement | null>(null);
  const stagedRef = useRef<StagedGalleryFile[]>([]);

  useEffect(() => {
    stagedRef.current = staged;
  }, [staged]);

  useEffect(() => {
    return () => {
      stagedRef.current.forEach((item) => {
        try {
          URL.revokeObjectURL(item.previewUrl);
        } catch {
          // ignore revoke error
        }
      });
    };
  }, []);

  const addFiles = (files: File[], kind: 'image' | 'video') => {
    const errors: string[] = [];
    const additions: StagedGalleryFile[] = [];

    for (const file of files) {
      const lowerName = file.name.toLowerCase();
      const detectedVideo = kind === 'video' || isVideoFile(file);

      if (detectedVideo) {
        const mimeOk =
          ACCEPTED_VIDEO_TYPES.includes(file.type) ||
          /\.(mp4|webm|mov)$/i.test(lowerName);
        if (!mimeOk) {
          errors.push(`"${file.name}": unsupported video format. Use MP4, WEBM, or MOV.`);
          continue;
        }
        if (file.size > MAX_VIDEO_BYTES) {
          errors.push(`"${file.name}" (${formatBytes(file.size)}) exceeds the 20 MB upload limit.`);
          continue;
        }
      } else {
        const mimeOk =
          ACCEPTED_IMAGE_TYPES.includes(file.type) ||
          /\.(jpe?g|png|webp)$/i.test(lowerName);
        if (!mimeOk) {
          errors.push(`"${file.name}": unsupported image format. Use JPG, PNG, or WEBP.`);
          continue;
        }
        if (file.size > MAX_IMAGE_BYTES * 2) {
          errors.push(`"${file.name}" (${formatBytes(file.size)}) is too large (max 16 MB before optimization).`);
          continue;
        }
      }

      const baseTitle =
        file.name
          .replace(/\.[^.]+$/, '')
          .replace(/[_-]+/g, ' ')
          .trim()
          .slice(0, 120) || (detectedVideo ? 'Survey Field Video' : 'Survey Photograph');

      additions.push({
        id: `stage_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        isVideo: detectedVideo,
        title: baseTitle,
        caption: '',
        category: defaultCategory,
        section: defaultSection,
        location: defaultLocation.trim(),
        published: true,
        status: 'ready',
        progress: 0,
      });
    }

    setValidationErrors(errors);
    if (additions.length > 0) {
      setStaged((prev) => [...prev, ...additions]);
    }
    if (errors.length > 0 && additions.length === 0) {
      onToast(errors[0], 'error');
    }
  };

  const updateItem = (id: string, patch: Partial<StagedGalleryFile>) => {
    setStaged((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const removeItem = (id: string) => {
    setStaged((prev) => {
      const target = prev.find((it) => it.id === id);
      if (target) {
        try {
          URL.revokeObjectURL(target.previewUrl);
        } catch {
          // ignore
        }
      }
      return prev.filter((it) => it.id !== id);
    });
  };

  const clearDoneOrAll = (onlyDone: boolean) => {
    setStaged((prev) => {
      prev.forEach((it) => {
        if (!onlyDone || it.status === 'done') {
          try {
            URL.revokeObjectURL(it.previewUrl);
          } catch {
            // ignore
          }
        }
      });
      return onlyDone ? prev.filter((it) => it.status !== 'done') : [];
    });
    if (!onlyDone) setValidationErrors([]);
  };

  const handlePublishAll = async () => {
    const queue = staged.filter((it) => it.status === 'ready' || it.status === 'error');
    if (queue.length === 0) return;
    setPublishing(true);
    let okCount = 0;
    let failCount = 0;

    try {
      for (let i = 0; i < queue.length; i += 1) {
        const item = queue[i];
        updateItem(item.id, { status: 'uploading', progress: 8, error: undefined });
        try {
          let fileToUpload = item.file;
          if (!item.isVideo && fileToUpload.size > 350 * 1024) {
            try {
              const optimized = await optimizeRawImageFile(fileToUpload, 1600, 0.82);
              fileToUpload = optimized.file;
            } catch {
              // continue with original file if canvas decode fails
            }
          }
          await uploadAndRegisterMediaAsset({
            file: fileToUpload,
            storageCategory: item.isVideo ? 'videos' : 'gallery',
            title: item.title.trim() || (item.isVideo ? 'Survey Video' : 'Survey Photograph'),
            caption: item.caption.trim(),
            altText: item.title.trim(),
            portfolioCategory: item.category,
            section: item.section,
            location: item.location.trim(),
            sortOrder: (existingCount + i + 1) * 10,
            published: item.published,
            featured: false,
            onProgress: (p) => updateItem(item.id, { progress: Math.max(10, p.percent) }),
          });
          updateItem(item.id, { status: 'done', progress: 100 });
          okCount += 1;
        } catch (err) {
          updateItem(item.id, {
            status: 'error',
            progress: 0,
            error: (err as Error).message || 'Upload failed. Please retry.',
          });
          failCount += 1;
        }
      }

      if (okCount > 0) {
        invalidateGalleryCache();
        await onUploaded();
      }
      if (failCount === 0 && okCount > 0) {
        onToast(`Published ${okCount} item${okCount === 1 ? '' : 's'} to Gallery.`, 'success');
        setTimeout(() => clearDoneOrAll(true), 600);
      } else if (okCount > 0 && failCount > 0) {
        onToast(`Uploaded ${okCount}, failed ${failCount}. Check highlighted errors.`, 'warning');
      } else if (failCount > 0) {
        onToast(`Failed to upload ${failCount} item${failCount === 1 ? '' : 's'}.`, 'error');
      }
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 space-y-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-bold text-[#181411] dark:text-white">
            Upload Photos &amp; Videos to Gallery
          </h3>
          <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
            The homepage vertical flow displays ONLY images uploaded here. Videos (MP4, WEBM, MOV up to 20 MB) play on the Gallery page and Mobile App.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={defaultSection}
            onChange={(e) => setDefaultSection(e.target.value as GallerySectionPlacement)}
            aria-label="Default upload destination"
            className="rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-xs text-[#181411] dark:text-white"
          >
            <option value="gallery">Destination → Gallery</option>
            <option value="both">Destination → Gallery &amp; Fieldwork</option>
            <option value="field_operations">Destination → Real Fieldwork</option>
          </select>

          <select
            value={defaultCategory}
            onChange={(e) => setDefaultCategory(e.target.value)}
            aria-label="Default category (optional)"
            className="rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-xs text-[#181411] dark:text-white"
          >
            <option value="">No category (optional)</option>
            {GALLERY_PORTFOLIO_CATEGORIES.filter(Boolean).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <div className="relative">
            <MapPin className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#8E7763]" />
            <input
              value={defaultLocation}
              onChange={(e) => setDefaultLocation(e.target.value)}
              placeholder="Location (optional)"
              aria-label="Default location (optional)"
              className="w-40 rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] pl-7 pr-2.5 py-2 text-xs text-[#181411] dark:text-white"
            />
          </div>

          <input
            ref={imgInputRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const list = Array.from(e.target.files || []);
              e.target.value = '';
              if (list.length) addFiles(list, 'image');
            }}
            className="hidden"
          />
          <input
            ref={vidInputRef}
            type="file"
            multiple
            accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
            onChange={(e) => {
              const list = Array.from(e.target.files || []);
              e.target.value = '';
              if (list.length) addFiles(list, 'video');
            }}
            className="hidden"
          />

          <button
            type="button"
            disabled={publishing}
            onClick={() => imgInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#168BFF]/50 bg-[#FDF1E6] dark:bg-[#168BFF]/15 px-3.5 py-2 text-xs font-bold text-[#181411] dark:text-[#38BDF8] hover:border-[#D49B2A] disabled:opacity-60"
          >
            <Images className="w-3.5 h-3.5" />
            Upload Images
          </button>

          <button
            type="button"
            disabled={publishing}
            onClick={() => vidInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-[#168BFF] dark:hover:bg-[#0E74E0] px-3.5 py-2 text-xs font-bold text-white disabled:opacity-60"
          >
            <Video className="w-3.5 h-3.5 text-[#D49B2A] dark:text-white" />
            Upload Videos
          </button>
        </div>
      </div>

      {validationErrors.length > 0 && (
        <div className="rounded-xl border border-red-300 dark:border-red-500/40 bg-red-50 dark:bg-red-950/30 p-3 space-y-1 text-xs text-red-700 dark:text-red-300">
          {validationErrors.map((err, i) => (
            <p key={i} className="flex items-start gap-2">
              <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              <span>{err}</span>
            </p>
          ))}
        </div>
      )}

      {staged.length > 0 && (
        <div className="space-y-3 border-t border-[#EAD8C5] dark:border-[#242424] pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-[#181411] dark:text-white">
              Preview Before Publishing ({staged.length} selected)
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={publishing}
                onClick={() => clearDoneOrAll(false)}
                className="inline-flex items-center gap-1 rounded-xl border border-[#EAD8C5] dark:border-[#242424] px-3 py-1.5 text-xs font-semibold text-[#6E5A49] dark:text-[#A1A1AA] disabled:opacity-50"
              >
                <X className="w-3.5 h-3.5" /> Clear Queue
              </button>
              <button
                type="button"
                disabled={publishing}
                onClick={() => void handlePublishAll()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E7490] hover:bg-[#0B5F75] px-4 py-1.5 text-xs font-bold text-white disabled:opacity-60"
              >
                {publishing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UploadCloud className="w-3.5 h-3.5" />}
                {publishing ? 'Uploading…' : `Publish ${staged.filter((s) => s.status !== 'done').length} Item(s)`}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {staged.map((item) => (
              <div
                key={item.id}
                className={`rounded-xl border p-3 flex flex-col sm:flex-row gap-3 bg-[#FFF9F2] dark:bg-[#050505] ${
                  item.status === 'error'
                    ? 'border-red-400 dark:border-red-500/60'
                    : item.status === 'done'
                    ? 'border-emerald-400 dark:border-emerald-500/50'
                    : 'border-[#EAD8C5] dark:border-[#242424]'
                }`}
              >
                <div className="sm:w-36 aspect-[4/3] shrink-0 rounded-lg overflow-hidden bg-black/5 dark:bg-black flex items-center justify-center relative">
                  {item.isVideo ? (
                    <video
                      src={item.previewUrl}
                      controls
                      preload="metadata"
                      playsInline
                      className="h-full w-full object-contain bg-black"
                    />
                  ) : (
                    <img
                      src={item.previewUrl}
                      alt={item.title}
                      className="h-full w-full object-contain"
                    />
                  )}
                  <span className="absolute top-1.5 left-1.5 rounded bg-black/75 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                    {item.isVideo ? 'Video' : 'Photo'} · {formatBytes(item.file.size)}
                  </span>
                </div>

                <div className="flex-1 min-w-0 space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <input
                      value={item.title}
                      disabled={publishing}
                      onChange={(e) => updateItem(item.id, { title: e.target.value })}
                      placeholder="Title"
                      className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#0A0A0A] px-2.5 py-1.5 font-semibold text-[#181411] dark:text-white"
                    />
                    <button
                      type="button"
                      disabled={publishing}
                      onClick={() => removeItem(item.id)}
                      aria-label="Remove from queue"
                      className="h-7 w-7 shrink-0 rounded-lg border border-[#EAD8C5] dark:border-[#242424] flex items-center justify-center text-red-600 disabled:opacity-40"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <input
                    value={item.caption}
                    disabled={publishing}
                    onChange={(e) => updateItem(item.id, { caption: e.target.value })}
                    placeholder="Short description / caption (optional)"
                    className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#0A0A0A] px-2.5 py-1.5 text-[#181411] dark:text-white"
                  />

                  <div className="relative">
                    <MapPin className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#8E7763]" />
                    <input
                      value={item.location}
                      disabled={publishing}
                      onChange={(e) => updateItem(item.id, { location: e.target.value })}
                      placeholder="Location (optional)"
                      aria-label="Location (optional)"
                      className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#0A0A0A] pl-7 pr-2.5 py-1.5 text-[#181411] dark:text-white"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={item.category}
                      disabled={publishing}
                      onChange={(e) =>
                        updateItem(item.id, { category: e.target.value })
                      }
                      aria-label="Category (optional)"
                      className="rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#0A0A0A] px-2 py-1 text-[11px] text-[#181411] dark:text-white"
                    >
                      <option value="">No category</option>
                      {GALLERY_PORTFOLIO_CATEGORIES.filter(Boolean).map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>

                    <label className="inline-flex items-center gap-1.5 text-[11px] text-[#181411] dark:text-white cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.published}
                        disabled={publishing}
                        onChange={(e) => updateItem(item.id, { published: e.target.checked })}
                        className="rounded"
                      />
                      Publish
                    </label>
                  </div>

                  {item.status === 'uploading' && (
                    <div className="space-y-1">
                      <div className="h-1.5 w-full rounded-full bg-[#EAD8C5]/60 dark:bg-[#1E2532] overflow-hidden">
                        <div
                          className="h-full bg-[#0E7490] transition-all duration-200"
                          style={{ width: `${item.progress}%` }}
                        />
                      </div>
                      <p className="text-[10px] text-[#6E5A49] dark:text-[#A1A1AA] tabular-nums">
                        Uploading… {item.progress}%
                      </p>
                    </div>
                  )}

                  {item.status === 'done' && (
                    <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Published
                    </p>
                  )}

                  {item.status === 'error' && (
                    <p className="flex items-start gap-1 text-[11px] text-red-600 dark:text-red-400">
                      <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                      <span>{item.error}</span>
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
