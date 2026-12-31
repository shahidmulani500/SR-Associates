import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Loader2, Search, Upload, X } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { CURATED_SURVEY_PHOTOS } from '../../lib/siteCustomization';
import {
  fetchAllFirestoreMediaForAdmin,
  GALLERY_PORTFOLIO_CATEGORIES,
  type GalleryPortfolioCategory,
  type GallerySectionPlacement,
} from '../../lib/galleryFirebase';
import {
  editedResultToFile,
  uploadAndRegisterMediaAsset,
} from '../../lib/mediaUploadHelpers';
import { ImageEditorModal, type EditedImageResult } from './ImageEditorModal';
import { useApp } from '../../contexts/AppContext';
import type { GalleryImageItem } from '../../types/platform';

export interface SelectedMediaAsset {
  url: string;
  storagePath?: string;
  title: string;
  altText: string;
  caption: string;
  category: string;
}

interface MediaPickerModalProps {
  open: boolean;
  title?: string;
  defaultCategory?: GalleryPortfolioCategory;
  defaultSection?: GallerySectionPlacement;
  onClose: () => void;
  onSelect: (asset: SelectedMediaAsset) => void;
}

interface UnifiedAsset extends SelectedMediaAsset {
  id: string;
  origin: 'firebase' | 'sql' | 'curated';
}

export const MediaPickerModal: React.FC<MediaPickerModalProps> = ({
  open,
  title = 'Select from Media Library or Upload New Image',
  defaultCategory = 'Field Operations',
  defaultSection = 'media_library',
  onClose,
  onSelect,
}) => {
  const { pushToast } = useApp();
  const [loading, setLoading] = useState(true);
  const [assets, setAssets] = useState<UnifiedAsset[]>([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [pendingUploadFile, setPendingUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const loadAssets = useCallback(async () => {
    setLoading(true);
    try {
      const [fbList, cmsRes] = await Promise.all([
        fetchAllFirestoreMediaForAdmin().catch(() => []),
        apiFetch<{ images?: GalleryImageItem[] }>('/api/admin/cms').catch(() => ({ images: [] })),
      ]);

      const merged: UnifiedAsset[] = [];
      const seen = new Set<string>();

      for (const item of fbList) {
        if (item.archived || !item.downloadUrl) continue;
        seen.add(item.downloadUrl);
        merged.push({
          id: `fb-${item.id}`,
          url: item.downloadUrl,
          storagePath: item.storagePath,
          title: item.title,
          altText: item.altText || item.title,
          caption: item.caption || '',
          category: item.category,
          origin: 'firebase',
        });
      }

      for (const img of cmsRes.images || []) {
        if (!img.imageUrl || seen.has(img.imageUrl)) continue;
        seen.add(img.imageUrl);
        merged.push({
          id: `sql-${img.id}`,
          url: img.imageUrl,
          title: img.projectTitle || 'Survey Asset',
          altText: img.projectTitle || 'Survey Asset',
          caption: img.caption || '',
          category: img.surveyType || 'Land Survey',
          origin: 'sql',
        });
      }

      for (const p of CURATED_SURVEY_PHOTOS) {
        if (seen.has(p.url)) continue;
        seen.add(p.url);
        merged.push({
          id: `curated-${p.id}`,
          url: p.url,
          title: p.title,
          altText: p.caption || p.title,
          caption: p.caption,
          category: p.category,
          origin: 'curated',
        });
      }

      setAssets(merged);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      void loadAssets();
    }
  }, [open, loadAssets]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((a) => {
      if (categoryFilter !== 'ALL' && a.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        a.caption.toLowerCase().includes(q)
      );
    });
  }, [assets, search, categoryFilter]);

  const handleConfirmCropUpload = async (result: EditedImageResult) => {
    setPendingUploadFile(null);
    setUploading(true);
    try {
      const optimizedFile = editedResultToFile(result);
      const cleanTitle =
        result.fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Survey Asset';
      const uploaded = await uploadAndRegisterMediaAsset({
        file: optimizedFile,
        storageCategory:
          defaultCategory === 'Equipment'
            ? 'equipment'
            : defaultSection === 'brand'
            ? 'hero'
            : 'gallery',
        title: cleanTitle,
        caption: '',
        altText: cleanTitle,
        portfolioCategory: defaultCategory,
        section: defaultSection,
        published: true,
      });
      pushToast('Image uploaded and ready to assign.', 'success');
      onSelect({
        url: uploaded.url,
        storagePath: uploaded.storagePath,
        title: cleanTitle,
        altText: cleanTitle,
        caption: '',
        category: defaultCategory,
      });
    } catch (err) {
      pushToast((err as Error).message || 'Could not upload image.', 'error');
    } finally {
      setUploading(false);
    }
  };

  if (!open) return null;

  return (
    <>
      {createPortal(
        <div
          className="fixed inset-0 z-[10050] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <div className="w-full max-w-5xl max-h-[90vh] flex flex-col rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAD8C5] dark:border-[#242424] px-5 py-4">
              <div>
                <h3 className="font-display text-base font-bold text-[#181411] dark:text-white">
                  {title}
                </h3>
                <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
                  Choose an existing verified image or upload &amp; crop a new asset to Firebase Storage.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-[#168BFF] dark:hover:bg-[#0E74E0] px-4 py-2 text-xs font-bold text-white">
                  {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                  {uploading ? 'Uploading…' : 'Upload & Crop New'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploading}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) setPendingUploadFile(f);
                    }}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close Media Picker"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] text-[#181411] dark:text-white hover:bg-[#FFF9F2] dark:hover:bg-[#141414]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Filter Toolbar */}
            <div className="flex flex-wrap items-center gap-3 border-b border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-5 py-3">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#8E7763]" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search images by title, category, or caption…"
                  className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] pl-9 pr-3 py-2 text-xs text-[#181411] dark:text-white"
                />
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter media by category"
                className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] px-3 py-2 text-xs font-medium text-[#181411] dark:text-white"
              >
                <option value="ALL">All Categories ({assets.length})</option>
                {GALLERY_PORTFOLIO_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {/* Grid */}
            <div className="flex-1 overflow-y-auto p-5">
              {loading ? (
                <div className="flex items-center justify-center py-16 gap-2 text-xs text-[#6E5A49]">
                  <Loader2 className="w-4 h-4 animate-spin" /> Loading media library…
                </div>
              ) : filtered.length === 0 ? (
                <div className="py-16 text-center text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
                  No images matched your filter. Try uploading a new photograph above.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
                  {filtered.map((asset) => (
                    <button
                      key={asset.id}
                      type="button"
                      onClick={() => onSelect(asset)}
                      className="group text-left rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFFDF9] dark:bg-[#0F0F0F] overflow-hidden hover:border-[#D49B2A] dark:hover:border-[#168BFF] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#168BFF]"
                    >
                      <div className="relative aspect-[4/3] w-full bg-[#F5EFE6] dark:bg-[#050505] overflow-hidden">
                        <img
                          src={asset.url}
                          alt={asset.altText}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          loading="lazy"
                        />
                        <span className="absolute inset-0 bg-black/0 group-hover:bg-black/35 transition-colors flex items-center justify-center">
                          <span className="opacity-0 group-hover:opacity-100 inline-flex items-center gap-1 rounded-lg bg-white text-[#181411] px-2.5 py-1 text-[11px] font-bold shadow">
                            <Check className="w-3.5 h-3.5 text-emerald-600" /> Use Image
                          </span>
                        </span>
                      </div>
                      <div className="p-2.5">
                        <p className="text-[11px] font-bold text-[#181411] dark:text-white truncate">
                          {asset.title}
                        </p>
                        <p className="text-[10px] text-[#6E5A49] dark:text-[#A1A1AA] truncate">
                          {asset.category} · {asset.origin === 'firebase' ? 'Cloud' : asset.origin === 'sql' ? 'Database' : 'Curated'}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      <ImageEditorModal
        open={Boolean(pendingUploadFile)}
        file={pendingUploadFile}
        title="Crop, Resize & Optimize Image"
        onCancel={() => setPendingUploadFile(null)}
        onConfirm={(res) => void handleConfirmCropUpload(res)}
      />
    </>
  );
};
