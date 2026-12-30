import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  EyeOff,
  GripVertical,
  History,
  Image as ImageIcon,
  Layers,
  ListOrdered,
  Loader2,
  Plus,
  RefreshCw,
  Rocket,
  Save,
  Star,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { apiFetch } from '../../lib/api';
import { invalidateGalleryCache } from '../../lib/galleryCache';
import type {
  CmsRevisionItem,
  CmsSectionItem,
  CmsSiteConfig,
  GalleryCategoryItem,
  GalleryImageItem,
  ProcessStepItem,
  WebsiteSectionPlacement,
} from '../../types/platform';

type CmsSubTab = 'site' | 'sections' | 'gallery' | 'process' | 'revisions';

interface ProcessedImageResult {
  base64: string;
  mimeType: string;
  width: number;
  height: number;
}

const FOCAL_POSITIONS = [
  { value: 'center', label: 'Center (Balanced)' },
  { value: 'top', label: 'Top' },
  { value: 'center 25%', label: 'Upper Center' },
  { value: 'center 75%', label: 'Lower Center' },
  { value: 'bottom', label: 'Bottom' },
  { value: 'left', label: 'Left' },
  { value: 'right', label: 'Right' },
];

const WEBSITE_PLACEMENTS: Array<{ id: WebsiteSectionPlacement; label: string }> = [
  { id: 'gallery', label: 'Work Gallery' },
  { id: 'homepage', label: 'Homepage' },
  { id: 'field_operations', label: 'Explore Work' },
  { id: 'projects', label: 'Projects Page' },
  { id: 'about', label: 'About Section' },
  { id: 'team', label: 'Team Section' },
  { id: 'working_process', label: 'Working Process' },
];

/**
 * Resize overly large camera originals without cropping (preserves exact original aspect ratio).
 * Display-time 4:3 framing is controlled non-destructively via focalPosition + aspect-[4/3].
 */
async function optimizeImageFile(file: File, maxWidth = 1800): Promise<ProcessedImageResult> {
  const validTypes = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
  if (!validTypes.has(file.type)) {
    throw new Error(`Unsupported file type "${file.type}". Please choose JPG, PNG, or WebP.`);
  }

  const bitmap = await createImageBitmap(file);
  const scale = bitmap.width > maxWidth ? maxWidth / bitmap.width : 1;
  const targetWidth = Math.max(1, Math.round(bitmap.width * scale));
  const targetHeight = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('Browser canvas not available.');
  }
  ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
  bitmap.close();

  const tryEncode = (mime: string, quality: number) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob((blob) => resolve(blob), mime, quality));

  let outMime = 'image/webp';
  let blob = await tryEncode('image/webp', 0.88);
  if (!blob || blob.type !== 'image/webp') {
    outMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    blob = await tryEncode(outMime, 0.9);
  }
  if (!blob) {
    throw new Error('Could not encode image.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read compressed image.'));
    reader.readAsDataURL(blob);
  });

  const comma = dataUrl.indexOf(',');
  return {
    base64: comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl,
    mimeType: outMime,
    width: targetWidth,
    height: targetHeight,
  };
}

const NAV_ITEMS: Array<{ key: string; defaultLabel: string }> = [
  { key: 'portal', defaultLabel: 'Portal' },
  { key: 'gis', defaultLabel: 'GIS Explorer' },
  { key: 'surveyGpt', defaultLabel: 'SurveyX AI' },
  { key: 'services', defaultLabel: 'Services' },
  { key: 'instrumentLab', defaultLabel: 'Instrument Lab' },
  { key: 'tools', defaultLabel: 'Tools' },
  { key: 'projects', defaultLabel: 'Work Gallery' },
  { key: 'about', defaultLabel: 'Team & About' },
  { key: 'contact', defaultLabel: 'Contact' },
];

export const CmsManagerPanel: React.FC = () => {
  const {
    cmsConfig,
    cmsPreviewMode,
    setCmsPreviewMode,
    refreshCms,
    pushToast,
  } = useApp();

  const [subTab, setSubTab] = useState<CmsSubTab>('site');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [draftConfig, setDraftConfig] = useState<CmsSiteConfig>(cmsConfig);
  const [sections, setSections] = useState<CmsSectionItem[]>([]);
  const [categories, setCategories] = useState<GalleryCategoryItem[]>([]);
  const [images, setImages] = useState<GalleryImageItem[]>([]);
  const [steps, setSteps] = useState<ProcessStepItem[]>([]);
  const [revisions, setRevisions] = useState<CmsRevisionItem[]>([]);

  // Section create form
  const [newSecEyebrow, setNewSecEyebrow] = useState('');
  const [newSecTitle, setNewSecTitle] = useState('');
  const [newSecSubtitle, setNewSecSubtitle] = useState('');
  const [newSecBody, setNewSecBody] = useState('');
  const [newSecNavLabel, setNewSecNavLabel] = useState('');
  const [newSecShowInNav, setNewSecShowInNav] = useState(false);
  const [confirmDeleteSecId, setConfirmDeleteSecId] = useState<number | null>(null);
  const [dragSecId, setDragSecId] = useState<number | null>(null);

  // Gallery upload & management state
  const [activeCatFilter, setActiveCatFilter] = useState<number | 'all'>('all');
  const [newCatTitle, setNewCatTitle] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [uploadCatId, setUploadCatId] = useState<number>(0);
  const [uploadProjectName, setUploadProjectName] = useState('');
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadSurveyType, setUploadSurveyType] = useState('');
  const [uploadDateOfWork, setUploadDateOfWork] = useState('');
  const [uploadEquipmentUsed, setUploadEquipmentUsed] = useState('Leica TS10 / Trimble GPS R12i');
  const [uploadLocation, setUploadLocation] = useState('Daund, Pune');
  const [uploadCaption, setUploadCaption] = useState('');
  const [uploadAdditionalInfo, setUploadAdditionalInfo] = useState('');
  const [uploadFocalPosition, setUploadFocalPosition] = useState('center');
  const [uploadAssignedSections, setUploadAssignedSections] = useState<WebsiteSectionPlacement[]>([
    'gallery',
    'field_operations',
  ]);
  const [uploadIsCover, setUploadIsCover] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<'published' | 'draft'>('published');
  const [stagedFiles, setStagedFiles] = useState<Array<{ file: File; previewUrl: string }>>([]);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [confirmDeleteImgId, setConfirmDeleteImgId] = useState<number | null>(null);
  const [dragImgId, setDragImgId] = useState<number | null>(null);
  const [dragStepId, setDragStepId] = useState<number | null>(null);

  // Cleanup staged file preview URLs on unmount
  useEffect(() => {
    return () => {
      stagedFiles.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };
  }, [stagedFiles]);

  const loadCms = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch<{
        draftConfig: CmsSiteConfig;
        publishedConfig: CmsSiteConfig;
        sections: CmsSectionItem[];
        categories: GalleryCategoryItem[];
        images: GalleryImageItem[];
        processSteps: ProcessStepItem[];
        revisions: CmsRevisionItem[];
      }>('/api/admin/cms');

      setDraftConfig(data.draftConfig);
      setSections(data.sections || []);
      setCategories(data.categories || []);
      setImages(
        (data.images || []).map((img) => ({
          ...img,
          focalPosition: img.focalPosition || 'center',
          assignedSections:
            Array.isArray(img.assignedSections) && img.assignedSections.length > 0
              ? img.assignedSections
              : ['gallery'],
        }))
      );
      setSteps(data.processSteps || []);
      setRevisions(data.revisions || []);
      if (data.categories?.length && !uploadCatId) {
        setUploadCatId(data.categories[0].id);
      }
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to load Website CMS.', 'error');
    } finally {
      setLoading(false);
    }
  }, [pushToast, uploadCatId]);

  useEffect(() => {
    void loadCms();
  }, [loadCms]);

  const saveConfig = async (publishNow: boolean) => {
    if (saving) return;
    setSaving(true);
    try {
      await apiFetch('/api/admin/cms/config', {
        method: 'PATCH',
        body: JSON.stringify({ config: draftConfig, publishNow }),
      });
      invalidateGalleryCache();
      await Promise.all([loadCms(), refreshCms()]);
      if (publishNow) {
        pushToast('Website CMS changes published live.', 'success');
      }
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const publishAllLive = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await apiFetch('/api/admin/cms/publish', { method: 'POST' });
      invalidateGalleryCache();
      await Promise.all([loadCms(), refreshCms()]);
      pushToast('All draft website sections, gallery items, and settings published live.', 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Publish failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const undoLastChange = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const res = await apiFetch<{ restoredSummary?: string }>('/api/admin/cms/undo', {
        method: 'POST',
      });
      invalidateGalleryCache();
      await Promise.all([loadCms(), refreshCms()]);
      pushToast(`Restored revision: ${res.restoredSummary || 'Previous draft'}`, 'info');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'No revision available to undo.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const stageFilesForPreview = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const valid = Array.from(fileList).filter((f) =>
      ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(f.type)
    );
    if (valid.length === 0) {
      pushToast('Please choose JPG, PNG, or WebP surveying photographs.', 'error');
      return;
    }
    const entries = valid.map((file) => ({
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    setStagedFiles((prev) => [...prev, ...entries]);
  };

  const clearStagedFiles = () => {
    stagedFiles.forEach((s) => URL.revokeObjectURL(s.previewUrl));
    setStagedFiles([]);
  };

  const uploadStagedFiles = async () => {
    if (stagedFiles.length === 0) return;
    const catId = uploadCatId || categories[0]?.id;
    if (!catId) {
      pushToast('Select a gallery category first.', 'error');
      return;
    }

    const catTitle = categories.find((c) => c.id === catId)?.title || '';
    setUploadingCount(stagedFiles.length);
    let successCount = 0;

    for (let i = 0; i < stagedFiles.length; i++) {
      const { file } = stagedFiles[i];
      try {
        const optimized = await optimizeImageFile(file);
        const derivedTitle =
          uploadTitle.trim() ||
          file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 120) ||
          'Surveying Field Work';

        await apiFetch('/api/admin/gallery/upload', {
          method: 'POST',
          body: JSON.stringify({
            categoryId: catId,
            projectTitle:
              stagedFiles.length > 1 && uploadTitle.trim()
                ? `${uploadTitle.trim()} (${i + 1})`
                : derivedTitle,
            projectName: uploadProjectName.trim() || derivedTitle,
            surveyType: uploadSurveyType.trim() || catTitle,
            dateOfWork: uploadDateOfWork.trim(),
            equipmentUsed: uploadEquipmentUsed.trim(),
            caption: uploadCaption.trim() || 'Uploaded field surveying photograph.',
            additionalInfo: uploadAdditionalInfo.trim(),
            location: uploadLocation.trim() || 'Daund, Pune',
            focalPosition: uploadFocalPosition || 'center',
            assignedSections:
              uploadAssignedSections.length > 0 ? uploadAssignedSections : ['gallery'],
            imageBase64: optimized.base64,
            mimeType: optimized.mimeType,
            width: optimized.width,
            height: optimized.height,
            isCover: i === 0 ? uploadIsCover : false,
            status: uploadStatus,
          }),
        });
        successCount++;
      } catch (err) {
        pushToast(
          `Skipped ${file.name}: ${err instanceof Error ? err.message : 'invalid file'}`,
          'error'
        );
      }
    }

    setUploadingCount(0);
    if (successCount > 0) {
      clearStagedFiles();
      setUploadTitle('');
      setUploadProjectName('');
      setUploadCaption('');
      setUploadAdditionalInfo('');
      invalidateGalleryCache();
      await Promise.all([loadCms(), refreshCms()]);
    }
  };

  const replaceGalleryImageFile = async (imageId: number, file: File) => {
    try {
      const optimized = await optimizeImageFile(file);
      await apiFetch(`/api/admin/gallery/images/${imageId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          imageBase64: optimized.base64,
          mimeType: optimized.mimeType,
        }),
      });
      invalidateGalleryCache();
      await Promise.all([loadCms(), refreshCms()]);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Replace image failed.', 'error');
    }
  };

  const replaceProcessStepPhoto = async (stepId: number, file: File) => {
    try {
      const optimized = await optimizeImageFile(file);
      await apiFetch(`/api/admin/process-steps/${stepId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          imageBase64: optimized.base64,
          mimeType: optimized.mimeType,
        }),
      });
      await loadCms();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not replace step photo.', 'error');
    }
  };

  const reorderSections = async (fromId: number, toId: number) => {
    if (fromId === toId) return;
    const next = [...sections];
    const fromIdx = next.findIndex((s) => s.id === fromId);
    const toIdx = next.findIndex((s) => s.id === toId);
    if (fromIdx < 0 || toIdx < 0) return;
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setSections(next);
    try {
      await apiFetch('/api/admin/cms/sections/reorder', {
        method: 'POST',
        body: JSON.stringify({ orderedIds: next.map((s) => s.id) }),
      });
      await refreshCms();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not update section order.', 'error');
      await loadCms();
    }
  };

  const moveSectionOffset = async (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= sections.length) return;
    await reorderSections(sections[idx].id, sections[target].id);
  };

  const reorderGalleryImages = async (fromId: number, toId: number) => {
    if (fromId === toId) return;
    const next = [...images];
    const fromIdx = next.findIndex((i) => i.id === fromId);
    const toIdx = next.findIndex((i) => i.id === toId);
    if (fromIdx < 0 || toIdx < 0) return;
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setImages(next);
    try {
      await apiFetch('/api/admin/gallery/images/reorder', {
        method: 'POST',
        body: JSON.stringify({ orderedIds: next.map((i) => i.id) }),
      });
      invalidateGalleryCache();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not reorder gallery photos.', 'error');
      await loadCms();
    }
  };

  const moveGalleryOffset = async (idx: number, delta: -1 | 1, subset: GalleryImageItem[]) => {
    const target = idx + delta;
    if (target < 0 || target >= subset.length) return;
    await reorderGalleryImages(subset[idx].id, subset[target].id);
  };

  const reorderProcessSteps = async (fromId: number, toId: number) => {
    if (fromId === toId) return;
    const next = [...steps];
    const fromIdx = next.findIndex((s) => s.id === fromId);
    const toIdx = next.findIndex((s) => s.id === toId);
    if (fromIdx < 0 || toIdx < 0) return;
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    const renumbered = next.map((s, idx) => ({ ...s, stepNumber: idx + 1 }));
    setSteps(renumbered);
    try {
      await apiFetch('/api/admin/process-steps/reorder', {
        method: 'POST',
        body: JSON.stringify({ orderedIds: renumbered.map((s) => s.id) }),
      });
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not reorder process steps.', 'error');
      await loadCms();
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#0A0A0A] p-12 flex items-center justify-center gap-2 text-xs text-[#614F3D] dark:text-[#A1A1AA]">
        <Loader2 className="w-4 h-4 animate-spin text-[#8C5828] dark:text-[#168BFF]" />
        Loading Website CMS Studio…
      </div>
    );
  }

  const displayedImages =
    activeCatFilter === 'all'
      ? images
      : images.filter((img) => img.categoryId === activeCatFilter);

  const inputClass =
    'rounded-lg border border-[#DCCCB4] dark:border-[#242424] bg-[#F6EFE2] dark:bg-[#050505] px-3 py-2 text-[#241A12] dark:text-white placeholder:text-[#85705B] dark:placeholder:text-zinc-500 focus:border-[#8C5828] dark:focus:border-[#168BFF] focus:outline-none';
  const compactInputClass =
    'rounded-lg border border-[#DCCCB4] dark:border-[#242424] bg-[#F6EFE2] dark:bg-[#050505] px-2.5 py-1.5 text-[#241A12] dark:text-white placeholder:text-[#85705B] dark:placeholder:text-zinc-500 focus:border-[#8C5828] dark:focus:border-[#168BFF] focus:outline-none';
  const cardClass =
    'rounded-2xl border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#0A0A0A] shadow-sm dark:shadow-none';
  const labelTextClass = 'text-[11px] font-semibold text-[#614F3D] dark:text-[#A1A1AA]';

  const toggleUploadPlacement = (placement: WebsiteSectionPlacement) => {
    setUploadAssignedSections((prev) =>
      prev.includes(placement) ? prev.filter((p) => p !== placement) : [...prev, placement]
    );
  };

  return (
    <div className="space-y-5 text-xs">
      {/* Top CMS Publishing & Draft Preview Bar */}
      <div className={`${cardClass} p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4`}>
        <div className="space-y-1">
          <p className="font-display text-[11px] font-bold uppercase tracking-[0.2em] text-[#8C5828] dark:text-[#00C8FF]">
            Website Control Studio
          </p>
          <h2 className="font-display text-lg font-bold text-[#241A12] dark:text-white">
            Edit Website Copy, 6-Category Gallery, Photo Placements &amp; Visibility
          </h2>
          <p className="text-[11px] text-[#614F3D] dark:text-[#A1A1AA]">
            Save edits to Draft first, preview live on the site without affecting visitors, then publish when verified.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              const next = cmsPreviewMode === 'draft' ? 'published' : 'draft';
              setCmsPreviewMode(next);
              pushToast(
                next === 'draft'
                  ? 'Draft preview enabled — open the public site to inspect unpublished changes.'
                  : 'Switched back to Published live view.',
                'info'
              );
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 font-semibold transition-colors ${
              cmsPreviewMode === 'draft'
                ? 'border-[#8C5828] dark:border-[#00C8FF] bg-[#8C5828]/15 dark:bg-[#00C8FF]/15 text-[#8C5828] dark:text-[#00C8FF]'
                : 'border-[#DCCCB4] dark:border-[#242424] bg-[#EDE3D0] dark:bg-[#111111] text-[#241A12] dark:text-white hover:border-[#8C5828] dark:hover:border-[#168BFF]'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            {cmsPreviewMode === 'draft' ? 'Previewing Draft' : 'Preview Draft'}
          </button>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCCCB4] dark:border-[#242424] bg-[#EDE3D0] dark:bg-[#111111] px-3 py-2 font-semibold text-[#614F3D] dark:text-[#A1A1AA] hover:text-[#241A12] dark:hover:text-white"
          >
            Open Public Site
          </Link>

          <button
            type="button"
            disabled={saving}
            onClick={() => void undoLastChange()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCCCB4] dark:border-[#242424] bg-[#EDE3D0] dark:bg-[#111111] px-3 py-2 font-semibold text-[#241A12] dark:text-white hover:border-[#8C5828] dark:hover:border-[#168BFF] disabled:opacity-50"
          >
            <Undo2 className="w-3.5 h-3.5 text-[#614F3D] dark:text-[#A1A1AA]" /> Undo
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => void saveConfig(false)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#8C5828]/50 dark:border-[#168BFF]/50 bg-[#EDE3D0] dark:bg-[#050505] px-3.5 py-2 font-semibold text-[#8C5828] dark:text-[#00C8FF] hover:bg-[#8C5828]/15 dark:hover:bg-[#168BFF]/15 disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" /> Save Draft
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => void publishAllLive()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#8C5828] hover:bg-[#6E431C] dark:bg-[#168BFF] dark:hover:bg-[#0E74E0] px-4 py-2 font-semibold text-white disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Rocket className="w-3.5 h-3.5" />}
            Publish Live
          </button>
        </div>
      </div>

      {/* CMS Sub-Navigation */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[#DCCCB4] dark:border-[#242424] pb-3">
        {(
          [
            { id: 'site', label: 'Hero, Accents & WhatsApp', icon: <Layers className="w-3.5 h-3.5" /> },
            { id: 'sections', label: `Sections & Order (${sections.length})`, icon: <ListOrdered className="w-3.5 h-3.5" /> },
            { id: 'gallery', label: `Work Gallery & Photos (${images.length})`, icon: <ImageIcon className="w-3.5 h-3.5" /> },
            { id: 'process', label: `5-Step Process (${steps.length})`, icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
            { id: 'revisions', label: `Revisions (${revisions.length})`, icon: <History className="w-3.5 h-3.5" /> },
          ] as Array<{ id: CmsSubTab; label: string; icon: React.ReactNode }>
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 font-semibold border transition-colors ${
              subTab === t.id
                ? 'border-[#8C5828] dark:border-[#168BFF] bg-[#8C5828]/15 dark:bg-[#168BFF]/15 text-[#8C5828] dark:text-white'
                : 'border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#0A0A0A] text-[#614F3D] dark:text-[#A1A1AA] hover:text-[#241A12] dark:hover:text-white'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}

        <button
          type="button"
          onClick={() => void loadCms()}
          className="ml-auto inline-flex items-center gap-1 rounded-lg border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#0A0A0A] px-3 py-2 text-[#614F3D] dark:text-[#A1A1AA] hover:text-[#241A12] dark:hover:text-white"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Reload
        </button>
      </div>

      {/* 1. SITE COPY, HERO, THEME ACCENTS, WHATSAPP & NAVIGATION */}
      {subTab === 'site' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className={`lg:col-span-7 ${cardClass} p-5 space-y-4`}>
            <h3 className="font-display text-base font-bold text-[#241A12] dark:text-white">Hero, Titles &amp; Core Copy</h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className={labelTextClass}>Hero Eyebrow Badge</span>
                <input
                  value={draftConfig.heroEyebrow}
                  onChange={(e) => setDraftConfig({ ...draftConfig, heroEyebrow: e.target.value })}
                  className={`w-full ${inputClass}`}
                />
              </label>
              <label className="block space-y-1">
                <span className={labelTextClass}>Hero Meta Location Note</span>
                <input
                  value={draftConfig.heroMetaNote}
                  onChange={(e) => setDraftConfig({ ...draftConfig, heroMetaNote: e.target.value })}
                  className={`w-full ${inputClass}`}
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className={labelTextClass}>Hero Main Headline</span>
              <input
                value={draftConfig.heroHeadline}
                onChange={(e) => setDraftConfig({ ...draftConfig, heroHeadline: e.target.value })}
                className={`w-full ${inputClass}`}
              />
            </label>

            <label className="block space-y-1">
              <span className={labelTextClass}>Hero Subheadline</span>
              <textarea
                rows={3}
                value={draftConfig.heroSubheadline}
                onChange={(e) => setDraftConfig({ ...draftConfig, heroSubheadline: e.target.value })}
                className={`w-full ${inputClass}`}
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className={labelTextClass}>Primary CTA Label</span>
                <input
                  value={draftConfig.heroPrimaryCta}
                  onChange={(e) => setDraftConfig({ ...draftConfig, heroPrimaryCta: e.target.value })}
                  className={`w-full ${inputClass}`}
                />
              </label>
              <label className="block space-y-1">
                <span className={labelTextClass}>Secondary CTA Label</span>
                <input
                  value={draftConfig.heroSecondaryCta}
                  onChange={(e) => setDraftConfig({ ...draftConfig, heroSecondaryCta: e.target.value })}
                  className={`w-full ${inputClass}`}
                />
              </label>
              <label className="block space-y-1">
                <span className={labelTextClass}>Primary Hero Visual URL</span>
                <input
                  value={draftConfig.heroImage}
                  onChange={(e) => setDraftConfig({ ...draftConfig, heroImage: e.target.value })}
                  className={`w-full ${inputClass}`}
                />
              </label>
              <label className="block space-y-1">
                <span className={labelTextClass}>Secondary Hero Visual URL</span>
                <input
                  value={draftConfig.heroSecondaryImage}
                  onChange={(e) => setDraftConfig({ ...draftConfig, heroSecondaryImage: e.target.value })}
                  className={`w-full ${inputClass}`}
                />
              </label>
            </div>

            <div className="border-t border-[#DCCCB4] dark:border-[#242424] pt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className={labelTextClass}>Gallery Heading</span>
                <input
                  value={draftConfig.galleryTitle}
                  onChange={(e) => setDraftConfig({ ...draftConfig, galleryTitle: e.target.value })}
                  className={`w-full ${inputClass}`}
                />
              </label>
              <label className="block space-y-1">
                <span className={labelTextClass}>5-Step Process Heading</span>
                <input
                  value={draftConfig.processTitle}
                  onChange={(e) => setDraftConfig({ ...draftConfig, processTitle: e.target.value })}
                  className={`w-full ${inputClass}`}
                />
              </label>
              <label className="block space-y-1 sm:col-span-2">
                <span className={labelTextClass}>GIS Explorer Title &amp; Description</span>
                <input
                  value={draftConfig.gisTitle}
                  onChange={(e) => setDraftConfig({ ...draftConfig, gisTitle: e.target.value })}
                  className={`w-full mb-2 ${inputClass}`}
                />
                <input
                  value={draftConfig.gisSubtitle}
                  onChange={(e) => setDraftConfig({ ...draftConfig, gisSubtitle: e.target.value })}
                  className={`w-full ${inputClass}`}
                />
              </label>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-5">
            {/* Accent Colors & Feature Toggles */}
            <div className={`${cardClass} p-5 space-y-4`}>
              <h3 className="font-display text-base font-bold text-[#241A12] dark:text-white">Brand Accents &amp; Features</h3>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className={labelTextClass}>Primary Accent</span>
                  <div className="flex items-center gap-2 rounded-lg border border-[#DCCCB4] dark:border-[#242424] bg-[#F6EFE2] dark:bg-[#050505] px-2.5 py-1.5">
                    <input
                      type="color"
                      value={draftConfig.primaryAccent}
                      onChange={(e) => setDraftConfig({ ...draftConfig, primaryAccent: e.target.value })}
                      className="h-6 w-8 cursor-pointer bg-transparent border-0"
                    />
                    <span className="font-mono text-[#241A12] dark:text-white">{draftConfig.primaryAccent}</span>
                  </div>
                </label>

                <label className="block space-y-1">
                  <span className={labelTextClass}>Secondary Accent</span>
                  <div className="flex items-center gap-2 rounded-lg border border-[#DCCCB4] dark:border-[#242424] bg-[#F6EFE2] dark:bg-[#050505] px-2.5 py-1.5">
                    <input
                      type="color"
                      value={draftConfig.secondaryAccent}
                      onChange={(e) => setDraftConfig({ ...draftConfig, secondaryAccent: e.target.value })}
                      className="h-6 w-8 cursor-pointer bg-transparent border-0"
                    />
                    <span className="font-mono text-[#241A12] dark:text-white">{draftConfig.secondaryAccent}</span>
                  </div>
                </label>
              </div>

              <label className="flex items-center justify-between gap-3 rounded-xl border border-[#DCCCB4] dark:border-[#242424] bg-[#F6EFE2] dark:bg-[#050505] px-3.5 py-2.5 cursor-pointer">
                <div>
                  <p className="font-semibold text-[#241A12] dark:text-white">Enable SurveyX AI Hub</p>
                  <p className="text-[11px] text-[#614F3D] dark:text-[#A1A1AA]">Show SurveyX AI &amp; Site Document Analysis cards</p>
                </div>
                <input
                  type="checkbox"
                  checked={draftConfig.surveyGptEnabled}
                  onChange={(e) => setDraftConfig({ ...draftConfig, surveyGptEnabled: e.target.checked })}
                  className="h-4 w-4 accent-[#8C5828] dark:accent-[#168BFF]"
                />
              </label>

              <label className="block space-y-1">
                <span className={labelTextClass}>SurveyX AI Heading</span>
                <input
                  value={draftConfig.surveyGptTitle}
                  onChange={(e) => setDraftConfig({ ...draftConfig, surveyGptTitle: e.target.value })}
                  className={`w-full ${inputClass}`}
                />
              </label>
            </div>

            {/* WhatsApp Float Controls */}
            <div className={`${cardClass} p-5 space-y-3`}>
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-[#241A12] dark:text-white">WhatsApp Action Button</h3>
                <label className="inline-flex items-center gap-2 cursor-pointer text-[#241A12] dark:text-white font-semibold">
                  <input
                    type="checkbox"
                    checked={draftConfig.whatsappVisible}
                    onChange={(e) => setDraftConfig({ ...draftConfig, whatsappVisible: e.target.checked })}
                    className="h-4 w-4 accent-[#8C5828] dark:accent-[#168BFF]"
                  />
                  Visible
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  value={draftConfig.whatsappNumber}
                  onChange={(e) => setDraftConfig({ ...draftConfig, whatsappNumber: e.target.value })}
                  placeholder="919975765600"
                  className={inputClass}
                />
                <input
                  value={draftConfig.whatsappLabel}
                  onChange={(e) => setDraftConfig({ ...draftConfig, whatsappLabel: e.target.value })}
                  placeholder="Hover tooltip label"
                  className={inputClass}
                />
              </div>
              <input
                value={draftConfig.whatsappPrefill}
                onChange={(e) => setDraftConfig({ ...draftConfig, whatsappPrefill: e.target.value })}
                placeholder="WhatsApp prefilled enquiry message"
                className={`w-full ${inputClass}`}
              />
            </div>

            {/* Navigation Labels & Visibility */}
            <div className={`${cardClass} p-5 space-y-2.5`}>
              <h3 className="font-display text-base font-bold text-[#241A12] dark:text-white">Navigation Visibility &amp; Labels</h3>
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {NAV_ITEMS.map((nav) => (
                  <div key={nav.key} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={draftConfig.navVisibility?.[nav.key] !== false}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          navVisibility: { ...draftConfig.navVisibility, [nav.key]: e.target.checked },
                        })
                      }
                      className="h-4 w-4 accent-[#8C5828] dark:accent-[#168BFF]"
                    />
                    <input
                      value={draftConfig.navLabels?.[nav.key] ?? nav.defaultLabel}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          navLabels: { ...draftConfig.navLabels, [nav.key]: e.target.value },
                        })
                      }
                      className={`flex-1 ${compactInputClass}`}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. SECTIONS & DRAG-AND-DROP ORDER */}
      {subTab === 'sections' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newSecTitle.trim()) return;
              await apiFetch('/api/admin/cms/sections', {
                method: 'POST',
                body: JSON.stringify({
                  eyebrow: newSecEyebrow.trim(),
                  title: newSecTitle.trim(),
                  subtitle: newSecSubtitle.trim(),
                  body: newSecBody.trim(),
                  navLabel: newSecNavLabel.trim(),
                  showInNav: newSecShowInNav,
                  sectionType: 'custom',
                  status: 'draft',
                }),
              });
              setNewSecEyebrow('');
              setNewSecTitle('');
              setNewSecSubtitle('');
              setNewSecBody('');
              setNewSecNavLabel('');
              await Promise.all([loadCms(), refreshCms()]);
            }}
            className={`lg:col-span-4 ${cardClass} p-5 space-y-3 h-fit`}
          >
            <h3 className="font-display text-base font-bold text-[#241A12] dark:text-white">Add Website Section</h3>
            <input
              value={newSecEyebrow}
              onChange={(e) => setNewSecEyebrow(e.target.value)}
              placeholder="Eyebrow label (e.g. ANNOUNCEMENT)"
              className={`w-full ${inputClass}`}
            />
            <input
              required
              value={newSecTitle}
              onChange={(e) => setNewSecTitle(e.target.value)}
              placeholder="Section Heading *"
              className={`w-full ${inputClass}`}
            />
            <input
              value={newSecSubtitle}
              onChange={(e) => setNewSecSubtitle(e.target.value)}
              placeholder="Short summary"
              className={`w-full ${inputClass}`}
            />
            <textarea
              rows={4}
              value={newSecBody}
              onChange={(e) => setNewSecBody(e.target.value)}
              placeholder="Full section text content…"
              className={`w-full ${inputClass}`}
            />
            <div className="flex items-center gap-2">
              <input
                value={newSecNavLabel}
                onChange={(e) => setNewSecNavLabel(e.target.value)}
                placeholder="Optional Nav Label"
                className={`flex-1 ${compactInputClass}`}
              />
              <label className="inline-flex items-center gap-1.5 text-[#614F3D] dark:text-[#A1A1AA]">
                <input
                  type="checkbox"
                  checked={newSecShowInNav}
                  onChange={(e) => setNewSecShowInNav(e.target.checked)}
                  className="accent-[#8C5828] dark:accent-[#168BFF]"
                />
                In Nav
              </label>
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#8C5828] hover:bg-[#6E431C] dark:bg-[#168BFF] dark:hover:bg-[#0E74E0] px-4 py-2.5 font-semibold text-white"
            >
              <Plus className="w-3.5 h-3.5" /> Add Section (Draft)
            </button>
          </form>

          <div className="lg:col-span-8 space-y-3">
            {sections.map((sec, idx) => (
              <div
                key={sec.id}
                draggable
                onDragStart={() => setDragSecId(sec.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragSecId !== null) void reorderSections(dragSecId, sec.id);
                  setDragSecId(null);
                }}
                className={`${cardClass} p-4 space-y-3`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <GripVertical className="w-4 h-4 text-[#85705B] dark:text-[#A1A1AA] cursor-grab shrink-0" />
                    <span className="rounded bg-[#EDE3D0] dark:bg-[#111111] border border-[#DCCCB4] dark:border-[#242424] px-2 py-0.5 font-mono text-[10px] text-[#8C5828] dark:text-[#00C8FF]">
                      #{idx + 1} · {sec.sectionType}
                    </span>
                    <input
                      value={sec.title}
                      onChange={(e) =>
                        setSections((prev) =>
                          prev.map((item) => (item.id === sec.id ? { ...item, title: e.target.value } : item))
                        )
                      }
                      className="font-display font-bold text-sm text-[#241A12] dark:text-white bg-transparent border-b border-transparent focus:border-[#8C5828] dark:focus:border-[#168BFF] outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => void moveSectionOffset(idx, -1)}
                      className="rounded border border-[#DCCCB4] dark:border-[#242424] bg-[#EDE3D0] dark:bg-[#111111] p-1.5 text-[#241A12] dark:text-white disabled:opacity-40"
                      title="Move up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === sections.length - 1}
                      onClick={() => void moveSectionOffset(idx, 1)}
                      className="rounded border border-[#DCCCB4] dark:border-[#242424] bg-[#EDE3D0] dark:bg-[#111111] p-1.5 text-[#241A12] dark:text-white disabled:opacity-40"
                      title="Move down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/admin/cms/sections/${sec.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ visible: !sec.visible }),
                        });
                        await Promise.all([loadCms(), refreshCms()]);
                      }}
                      className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 font-semibold ${
                        sec.visible
                          ? 'border-[#8C5828]/50 dark:border-[#168BFF]/50 text-[#8C5828] dark:text-[#00C8FF]'
                          : 'border-[#DCCCB4] dark:border-[#242424] text-[#614F3D] dark:text-[#A1A1AA]'
                      }`}
                    >
                      {sec.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                      {sec.visible ? 'Visible' : 'Hidden'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const nextStatus = sec.status === 'published' ? 'draft' : 'published';
                        await apiFetch(`/api/admin/cms/sections/${sec.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ status: nextStatus }),
                        });
                        await Promise.all([loadCms(), refreshCms()]);
                      }}
                      className={`rounded px-2.5 py-1 font-semibold ${
                        sec.status === 'published'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                          : 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30'
                      }`}
                    >
                      {sec.status}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    value={sec.subtitle}
                    onChange={(e) =>
                      setSections((prev) =>
                        prev.map((item) => (item.id === sec.id ? { ...item, subtitle: e.target.value } : item))
                      )
                    }
                    placeholder="Subtitle"
                    className={compactInputClass}
                  />
                  <input
                    value={sec.eyebrow}
                    onChange={(e) =>
                      setSections((prev) =>
                        prev.map((item) => (item.id === sec.id ? { ...item, eyebrow: e.target.value } : item))
                      )
                    }
                    placeholder="Eyebrow"
                    className={compactInputClass}
                  />
                </div>
                {sec.sectionType === 'custom' && (
                  <textarea
                    rows={2}
                    value={sec.body}
                    onChange={(e) =>
                      setSections((prev) =>
                        prev.map((item) => (item.id === sec.id ? { ...item, body: e.target.value } : item))
                      )
                    }
                    className={`w-full ${compactInputClass}`}
                  />
                )}

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/api/admin/cms/sections/${sec.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({
                          title: sec.title,
                          subtitle: sec.subtitle,
                          eyebrow: sec.eyebrow,
                          body: sec.body,
                        }),
                      });
                      await refreshCms();
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#8C5828] hover:bg-[#6E431C] dark:bg-[#168BFF] dark:hover:bg-[#0E74E0] px-3 py-1.5 font-semibold text-white"
                  >
                    <Save className="w-3 h-3" /> Save Text
                  </button>

                  {confirmDeleteSecId === sec.id ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/admin/cms/sections/${sec.id}`, { method: 'DELETE' });
                          setConfirmDeleteSecId(null);
                          pushToast('Section deleted.', 'info');
                          await Promise.all([loadCms(), refreshCms()]);
                        }}
                        className="rounded bg-red-600 px-2.5 py-1 font-semibold text-white"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteSecId(null)}
                        className="rounded border border-[#DCCCB4] dark:border-[#242424] px-2 py-1 text-[#614F3D] dark:text-[#A1A1AA]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteSecId(sec.id)}
                      className="inline-flex items-center gap-1 rounded border border-[#DCCCB4] dark:border-[#242424] px-2.5 py-1 text-[#614F3D] dark:text-[#A1A1AA] hover:text-red-600 dark:hover:text-red-400"
                    >
                      <Trash2 className="w-3 h-3" /> Delete
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. 6-CATEGORY WORK GALLERY, 4:3 FRAMING & MULTI-SECTION PLACEMENT */}
      {subTab === 'gallery' && (
        <div className="space-y-5">
          {/* Upload + Category Creation */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className={`lg:col-span-7 ${cardClass} p-5 space-y-3.5`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold text-[#241A12] dark:text-white">
                  Photo Uploader &amp; 4:3 Framing Preview
                </h3>
                <span className="text-[11px] font-semibold text-[#8C5828] dark:text-[#00C8FF]">
                  Preserves Original File Ratio · 4:3 Display Alignment
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className={labelTextClass}>Category</span>
                  <select
                    value={uploadCatId}
                    onChange={(e) => setUploadCatId(Number(e.target.value))}
                    className={`w-full ${inputClass}`}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className={labelTextClass}>Photo Title</span>
                  <input
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                    placeholder="e.g. Daund Parcel Demarcation"
                    className={`w-full ${inputClass}`}
                  />
                </label>

                <label className="block space-y-1">
                  <span className={labelTextClass}>Project Name</span>
                  <input
                    value={uploadProjectName}
                    onChange={(e) => setUploadProjectName(e.target.value)}
                    placeholder="Client / Site Project Name"
                    className={`w-full ${inputClass}`}
                  />
                </label>

                <label className="block space-y-1">
                  <span className={labelTextClass}>Survey Type</span>
                  <input
                    value={uploadSurveyType}
                    onChange={(e) => setUploadSurveyType(e.target.value)}
                    placeholder="e.g. Total Station / GNSS RTK"
                    className={`w-full ${inputClass}`}
                  />
                </label>

                <label className="block space-y-1">
                  <span className={labelTextClass}>Date of Work</span>
                  <input
                    value={uploadDateOfWork}
                    onChange={(e) => setUploadDateOfWork(e.target.value)}
                    placeholder="e.g. Dec 2026 or 2026-12-18"
                    className={`w-full ${inputClass}`}
                  />
                </label>

                <label className="block space-y-1">
                  <span className={labelTextClass}>Equipment Used</span>
                  <input
                    value={uploadEquipmentUsed}
                    onChange={(e) => setUploadEquipmentUsed(e.target.value)}
                    placeholder="Leica TS10 / Trimble R12i"
                    className={`w-full ${inputClass}`}
                  />
                </label>

                <label className="block space-y-1">
                  <span className={labelTextClass}>Site Location</span>
                  <input
                    value={uploadLocation}
                    onChange={(e) => setUploadLocation(e.target.value)}
                    placeholder="Daund, Pune"
                    className={`w-full ${inputClass}`}
                  />
                </label>

                <label className="block space-y-1">
                  <span className={labelTextClass}>4:3 Focal Alignment</span>
                  <select
                    value={uploadFocalPosition}
                    onChange={(e) => setUploadFocalPosition(e.target.value)}
                    className={`w-full ${inputClass}`}
                  >
                    {FOCAL_POSITIONS.map((fp) => (
                      <option key={fp.value} value={fp.value}>
                        {fp.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className={labelTextClass}>Description / Caption</span>
                  <textarea
                    rows={2}
                    value={uploadCaption}
                    onChange={(e) => setUploadCaption(e.target.value)}
                    placeholder="Short field operation description"
                    className={`w-full ${inputClass}`}
                  />
                </label>

                <label className="block space-y-1">
                  <span className={labelTextClass}>Additional Technical Notes</span>
                  <textarea
                    rows={2}
                    value={uploadAdditionalInfo}
                    onChange={(e) => setUploadAdditionalInfo(e.target.value)}
                    placeholder="Survey accuracy, control datum, plot area, etc."
                    className={`w-full ${inputClass}`}
                  />
                </label>
              </div>

              {/* Assign Photo to Website Sections */}
              <div className="space-y-1.5">
                <span className={labelTextClass}>Assign Photo to Website Sections</span>
                <div className="flex flex-wrap gap-2">
                  {WEBSITE_PLACEMENTS.map((place) => {
                    const checked = uploadAssignedSections.includes(place.id);
                    return (
                      <label
                        key={place.id}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer transition-colors ${
                          checked
                            ? 'border-[#8C5828] dark:border-[#168BFF] bg-[#8C5828]/15 dark:bg-[#168BFF]/15 text-[#241A12] dark:text-white'
                            : 'border-[#DCCCB4] dark:border-[#242424] bg-[#F6EFE2] dark:bg-[#050505] text-[#614F3D] dark:text-[#A1A1AA]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleUploadPlacement(place.id)}
                          className="accent-[#8C5828] dark:accent-[#168BFF]"
                        />
                        {place.label}
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-[#614F3D] dark:text-[#A1A1AA]">
                <label className="inline-flex items-center gap-2 cursor-pointer text-[#241A12] dark:text-white">
                  <input
                    type="checkbox"
                    checked={uploadIsCover}
                    onChange={(e) => setUploadIsCover(e.target.checked)}
                    className="accent-[#8C5828] dark:accent-[#168BFF]"
                  />
                  Set first photo as Category Cover
                </label>
                <select
                  value={uploadStatus}
                  onChange={(e) => setUploadStatus(e.target.value as 'published' | 'draft')}
                  className={compactInputClass}
                >
                  <option value="published">Publish Immediately</option>
                  <option value="draft">Save as Draft</option>
                </select>
              </div>

              {/* Dropzone & Staged 4:3 Live Preview */}
              <label
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  stageFilesForPreview(e.dataTransfer.files);
                }}
                className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#8C5828]/50 dark:border-[#168BFF]/50 bg-[#F6EFE2] dark:bg-[#050505] p-5 text-center cursor-pointer hover:border-[#8C5828] dark:hover:border-[#00C8FF] transition-colors"
              >
                <Upload className="w-5 h-5 text-[#8C5828] dark:text-[#168BFF] mb-1.5" />
                <p className="font-semibold text-[#241A12] dark:text-white">
                  Select or drag &amp; drop surveying photographs (JPG, PNG, WebP)
                </p>
                <p className="text-[11px] text-[#614F3D] dark:text-[#A1A1AA] mt-0.5">
                  Preview exact 4:3 framing below before publishing to Cloud SQL
                </p>
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/jpg,image/png,image/webp"
                  onChange={(e) => {
                    stageFilesForPreview(e.target.files);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </label>

              {stagedFiles.length > 0 && (
                <div className="rounded-xl border border-[#DCCCB4] dark:border-[#242424] bg-[#EDE3D0]/70 dark:bg-[#050505] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[#241A12] dark:text-white">
                      Live 4:3 Framing Preview ({stagedFiles.length} file{stagedFiles.length > 1 ? 's' : ''})
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={clearStagedFiles}
                        className="rounded-lg border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#111111] px-2.5 py-1.5 text-[11px] font-semibold text-[#614F3D] dark:text-[#A1A1AA]"
                      >
                        Clear Queue
                      </button>
                      <button
                        type="button"
                        disabled={uploadingCount > 0}
                        onClick={() => void uploadStagedFiles()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#8C5828] hover:bg-[#6E431C] dark:bg-[#168BFF] dark:hover:bg-[#0E74E0] px-4 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                      >
                        {uploadingCount > 0 ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            Uploading…
                          </>
                        ) : (
                          <>
                            <Upload className="w-3.5 h-3.5" />
                            Upload {stagedFiles.length} Photo{stagedFiles.length > 1 ? 's' : ''}
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {stagedFiles.map((entry, idx) => (
                      <div
                        key={entry.previewUrl}
                        className="relative aspect-[4/3] overflow-hidden rounded-xl border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#0A0A0A]"
                      >
                        <img
                          src={entry.previewUrl}
                          alt={entry.file.name}
                          style={{ objectPosition: uploadFocalPosition }}
                          className="h-full w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            URL.revokeObjectURL(entry.previewUrl);
                            setStagedFiles((prev) => prev.filter((_, pIdx) => pIdx !== idx));
                          }}
                          className="absolute top-1.5 right-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-black/75 text-white hover:bg-red-600"
                          aria-label="Remove staged photo"
                        >
                          <X className="w-3 h-3" />
                        </button>
                        <span className="absolute bottom-1.5 left-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[10px] text-white truncate max-w-[85%]">
                          {entry.file.name}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className={`lg:col-span-5 ${cardClass} p-5 space-y-3 h-fit`}>
              <h3 className="font-display text-base font-bold text-[#241A12] dark:text-white">
                Surveying Categories ({categories.length})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  value={newCatTitle}
                  onChange={(e) => setNewCatTitle(e.target.value)}
                  placeholder="New category title"
                  className={compactInputClass}
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!newCatTitle.trim()) return;
                    await apiFetch('/api/admin/gallery/categories', {
                      method: 'POST',
                      body: JSON.stringify({ title: newCatTitle.trim(), description: newCatDesc.trim() }),
                    });
                    setNewCatTitle('');
                    setNewCatDesc('');
                    invalidateGalleryCache();
                    await loadCms();
                  }}
                  className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#8C5828] hover:bg-[#6E431C] dark:bg-[#168BFF] dark:hover:bg-[#0E74E0] px-3 py-1.5 font-semibold text-white"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Category
                </button>
              </div>
              <input
                value={newCatDesc}
                onChange={(e) => setNewCatDesc(e.target.value)}
                placeholder="Category description"
                className={`w-full ${compactInputClass}`}
              />
              <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                {categories.map((cat) => (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#DCCCB4] dark:border-[#242424] bg-[#F6EFE2] dark:bg-[#050505] px-3 py-2"
                  >
                    <button
                      type="button"
                      onClick={() => setActiveCatFilter(cat.id)}
                      className={`text-left font-semibold truncate ${
                        activeCatFilter === cat.id
                          ? 'text-[#8C5828] dark:text-[#00C8FF]'
                          : 'text-[#241A12] dark:text-white'
                      }`}
                    >
                      {cat.title}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/admin/gallery/categories/${cat.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ visible: !cat.visible }),
                        });
                        invalidateGalleryCache();
                        await Promise.all([loadCms(), refreshCms()]);
                      }}
                      className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                        cat.visible ? 'text-[#8C5828] dark:text-[#00C8FF]' : 'text-[#85705B] dark:text-[#A1A1AA]'
                      }`}
                    >
                      {cat.visible ? 'Visible' : 'Hidden'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Filter Strip + Uploaded Photo Cards */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveCatFilter('all')}
              className={`rounded-lg px-3 py-1.5 font-semibold border ${
                activeCatFilter === 'all'
                  ? 'border-[#8C5828] dark:border-[#168BFF] bg-[#8C5828]/15 dark:bg-[#168BFF]/15 text-[#8C5828] dark:text-white'
                  : 'border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#0A0A0A] text-[#614F3D] dark:text-[#A1A1AA]'
              }`}
            >
              All ({images.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCatFilter(cat.id)}
                className={`rounded-lg px-3 py-1.5 font-semibold border ${
                  activeCatFilter === cat.id
                    ? 'border-[#8C5828] dark:border-[#168BFF] bg-[#8C5828]/15 dark:bg-[#168BFF]/15 text-[#8C5828] dark:text-white'
                    : 'border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#0A0A0A] text-[#614F3D] dark:text-[#A1A1AA]'
                }`}
              >
                {cat.title}
              </button>
            ))}
          </div>

          {displayedImages.length === 0 ? (
            <div className={`${cardClass} p-10 text-center space-y-2`}>
              <p className="font-display text-base font-bold text-[#241A12] dark:text-white">
                No uploaded photos in this category yet
              </p>
              <p className="text-xs text-[#614F3D] dark:text-[#A1A1AA]">
                Use the Photo Uploader above to add real surveying photographs with full metadata and section placement.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {displayedImages.map((img, idx) => {
                const placements = img.assignedSections && img.assignedSections.length > 0 ? img.assignedSections : ['gallery'];
                return (
                  <div
                    key={img.id}
                    draggable
                    onDragStart={() => setDragImgId(img.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragImgId !== null) void reorderGalleryImages(dragImgId, img.id);
                      setDragImgId(null);
                    }}
                    className={`${cardClass} overflow-hidden flex flex-col`}
                  >
                    <div className="relative aspect-[4/3] bg-[#EDE3D0] dark:bg-[#050505]">
                      <img
                        src={img.imageUrl}
                        alt={img.projectTitle}
                        style={{ objectPosition: img.focalPosition || 'center' }}
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute top-2 left-2 flex flex-wrap items-center gap-1.5">
                        {img.isCover && (
                          <span className="rounded bg-[#8C5828] dark:bg-[#168BFF] px-2 py-0.5 text-[10px] font-bold text-white">
                            COVER
                          </span>
                        )}
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                            img.status === 'published'
                              ? 'bg-emerald-600/90 text-white'
                              : 'bg-amber-600/90 text-white'
                          }`}
                        >
                          {img.status}
                        </span>
                      </div>

                      <div className="absolute top-2 right-2 flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => void moveGalleryOffset(idx, -1, displayedImages)}
                          className="rounded border border-white/20 bg-black/75 p-1 text-white disabled:opacity-35"
                          title="Move earlier"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === displayedImages.length - 1}
                          onClick={() => void moveGalleryOffset(idx, 1, displayedImages)}
                          className="rounded border border-white/20 bg-black/75 p-1 text-white disabled:opacity-35"
                          title="Move later"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>

                      <label className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-lg border border-white/20 bg-black/80 px-2.5 py-1 text-[10px] font-semibold text-white cursor-pointer hover:border-[#C48A3A] dark:hover:border-[#168BFF]">
                        <Upload className="w-3 h-3 text-[#C48A3A] dark:text-[#00C8FF]" /> Replace Photo
                        <input
                          type="file"
                          accept="image/jpeg,image/jpg,image/png,image/webp"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void replaceGalleryImageFile(img.id, f);
                            e.target.value = '';
                          }}
                          className="hidden"
                        />
                      </label>
                    </div>

                    <div className="p-4 space-y-2.5 flex-1 flex flex-col justify-between">
                      <div className="space-y-2">
                        <input
                          value={img.projectTitle}
                          onChange={(e) =>
                            setImages((prev) =>
                              prev.map((item) =>
                                item.id === img.id ? { ...item, projectTitle: e.target.value } : item
                              )
                            )
                          }
                          placeholder="Photo Title"
                          className={`w-full ${compactInputClass} font-semibold`}
                        />

                        <div className="grid grid-cols-2 gap-2">
                          <select
                            value={img.categoryId}
                            onChange={(e) =>
                              setImages((prev) =>
                                prev.map((item) =>
                                  item.id === img.id ? { ...item, categoryId: Number(e.target.value) } : item
                                )
                              )
                            }
                            className={compactInputClass}
                          >
                            {categories.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.title}
                              </option>
                            ))}
                          </select>

                          <select
                            value={img.focalPosition || 'center'}
                            onChange={(e) =>
                              setImages((prev) =>
                                prev.map((item) =>
                                  item.id === img.id ? { ...item, focalPosition: e.target.value } : item
                                )
                              )
                            }
                            className={compactInputClass}
                            title="4:3 Focal Alignment"
                          >
                            {FOCAL_POSITIONS.map((fp) => (
                              <option key={fp.value} value={fp.value}>
                                Focus: {fp.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <input
                            value={img.projectName || ''}
                            onChange={(e) =>
                              setImages((prev) =>
                                prev.map((item) =>
                                  item.id === img.id ? { ...item, projectName: e.target.value } : item
                                )
                              )
                            }
                            placeholder="Project Name"
                            className={compactInputClass}
                          />
                          <input
                            value={img.surveyType || ''}
                            onChange={(e) =>
                              setImages((prev) =>
                                prev.map((item) =>
                                  item.id === img.id ? { ...item, surveyType: e.target.value } : item
                                )
                              )
                            }
                            placeholder="Survey Type"
                            className={compactInputClass}
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <input
                            value={img.dateOfWork || ''}
                            onChange={(e) =>
                              setImages((prev) =>
                                prev.map((item) =>
                                  item.id === img.id ? { ...item, dateOfWork: e.target.value } : item
                                )
                              )
                            }
                            placeholder="Date of Work"
                            className={compactInputClass}
                          />
                          <input
                            value={img.equipmentUsed || ''}
                            onChange={(e) =>
                              setImages((prev) =>
                                prev.map((item) =>
                                  item.id === img.id ? { ...item, equipmentUsed: e.target.value } : item
                                )
                              )
                            }
                            placeholder="Equipment Used"
                            className={compactInputClass}
                          />
                        </div>

                        <input
                          value={img.location}
                          onChange={(e) =>
                            setImages((prev) =>
                              prev.map((item) =>
                                item.id === img.id ? { ...item, location: e.target.value } : item
                              )
                            )
                          }
                          placeholder="Location"
                          className={`w-full ${compactInputClass}`}
                        />

                        <textarea
                          rows={2}
                          value={img.caption}
                          onChange={(e) =>
                            setImages((prev) =>
                              prev.map((item) =>
                                item.id === img.id ? { ...item, caption: e.target.value } : item
                              )
                            )
                          }
                          placeholder="Description / Caption"
                          className={`w-full ${compactInputClass}`}
                        />

                        <textarea
                          rows={2}
                          value={img.additionalInfo || ''}
                          onChange={(e) =>
                            setImages((prev) =>
                              prev.map((item) =>
                                item.id === img.id ? { ...item, additionalInfo: e.target.value } : item
                              )
                            )
                          }
                          placeholder="Additional technical notes"
                          className={`w-full ${compactInputClass}`}
                        />

                        <div className="space-y-1">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#85705B] dark:text-[#71717A]">
                            Show in Sections:
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {WEBSITE_PLACEMENTS.map((place) => {
                              const active = placements.includes(place.id);
                              return (
                                <button
                                  key={place.id}
                                  type="button"
                                  onClick={() =>
                                    setImages((prev) =>
                                      prev.map((item) => {
                                        if (item.id !== img.id) return item;
                                        const cur: WebsiteSectionPlacement[] =
                                          item.assignedSections && item.assignedSections.length > 0
                                            ? item.assignedSections
                                            : ['gallery'];
                                        const next: WebsiteSectionPlacement[] = cur.includes(place.id)
                                          ? cur.filter((p) => p !== place.id)
                                          : [...cur, place.id];
                                        return { ...item, assignedSections: next };
                                      })
                                    )
                                  }
                                  className={`rounded border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                                    active
                                      ? 'border-[#8C5828] dark:border-[#168BFF] bg-[#8C5828]/15 dark:bg-[#168BFF]/15 text-[#241A12] dark:text-white'
                                      : 'border-[#DCCCB4] dark:border-[#242424] bg-[#F6EFE2] dark:bg-[#050505] text-[#614F3D] dark:text-[#A1A1AA]'
                                  }`}
                                >
                                  {place.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t border-[#DCCCB4] dark:border-[#242424]">
                        <div className="flex flex-wrap items-center gap-1">
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch(`/api/admin/gallery/images/${img.id}`, {
                                method: 'PATCH',
                                body: JSON.stringify({
                                  categoryId: img.categoryId,
                                  projectTitle: img.projectTitle,
                                  projectName: img.projectName || '',
                                  surveyType: img.surveyType || '',
                                  dateOfWork: img.dateOfWork || '',
                                  equipmentUsed: img.equipmentUsed || '',
                                  location: img.location,
                                  caption: img.caption,
                                  additionalInfo: img.additionalInfo || '',
                                  focalPosition: img.focalPosition || 'center',
                                  assignedSections:
                                    img.assignedSections && img.assignedSections.length > 0
                                      ? img.assignedSections
                                      : ['gallery'],
                                }),
                              });
                              invalidateGalleryCache();
                              await Promise.all([loadCms(), refreshCms()]);
                            }}
                            className="rounded bg-[#8C5828] hover:bg-[#6E431C] dark:bg-[#168BFF] dark:hover:bg-[#0E74E0] px-2.5 py-1 text-[11px] font-semibold text-white"
                          >
                            Save
                          </button>

                          <button
                            type="button"
                            onClick={async () => {
                              const nextStatus = img.status === 'published' ? 'draft' : 'published';
                              await apiFetch(`/api/admin/gallery/images/${img.id}`, {
                                method: 'PATCH',
                                body: JSON.stringify({ status: nextStatus }),
                              });
                              invalidateGalleryCache();
                              await Promise.all([loadCms(), refreshCms()]);
                            }}
                            className={`rounded border px-2 py-1 text-[10px] font-semibold ${
                              img.status === 'published'
                                ? 'border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                                : 'border-amber-500/40 text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {img.status === 'published' ? 'Published' : 'Draft'}
                          </button>

                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch(`/api/admin/gallery/images/${img.id}`, {
                                method: 'PATCH',
                                body: JSON.stringify({ isCover: !img.isCover }),
                              });
                              invalidateGalleryCache();
                              await loadCms();
                            }}
                            className={`rounded border px-2 py-1 text-[11px] ${
                              img.isCover
                                ? 'border-[#8C5828] dark:border-[#168BFF] text-[#8C5828] dark:text-[#00C8FF]'
                                : 'border-[#DCCCB4] dark:border-[#242424] text-[#614F3D] dark:text-[#A1A1AA]'
                            }`}
                            title="Toggle category cover"
                          >
                            <Star className="w-3 h-3 inline" />
                          </button>

                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch(`/api/admin/gallery/images/${img.id}`, {
                                method: 'PATCH',
                                body: JSON.stringify({ visible: !img.visible }),
                              });
                              invalidateGalleryCache();
                              await Promise.all([loadCms(), refreshCms()]);
                            }}
                            className="rounded border border-[#DCCCB4] dark:border-[#242424] px-2 py-1 text-[11px] text-[#614F3D] dark:text-[#A1A1AA]"
                            title={img.visible ? 'Hide photo' : 'Show photo'}
                          >
                            {img.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                          </button>
                        </div>

                        {confirmDeleteImgId === img.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={async () => {
                                await apiFetch(`/api/admin/gallery/images/${img.id}`, { method: 'DELETE' });
                                setConfirmDeleteImgId(null);
                                invalidateGalleryCache();
                                pushToast('Removed photo from gallery.', 'info');
                                await Promise.all([loadCms(), refreshCms()]);
                              }}
                              className="rounded bg-red-600 px-2 py-1 text-[10px] font-bold text-white"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteImgId(null)}
                              className="rounded border border-[#DCCCB4] dark:border-[#242424] px-1.5 py-1 text-[10px] text-[#614F3D] dark:text-[#A1A1AA]"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteImgId(img.id)}
                            className="rounded border border-[#DCCCB4] dark:border-[#242424] p-1 text-[#614F3D] dark:text-[#A1A1AA] hover:text-red-600 dark:hover:text-red-400"
                            title="Delete photo"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 4. FIVE-STEP SURVEYING PROCESS EDITOR */}
      {subTab === 'process' && (
        <div className="space-y-4">
          {steps.map((step, idx) => (
            <div
              key={step.id}
              draggable
              onDragStart={() => setDragStepId(step.id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragStepId !== null) void reorderProcessSteps(dragStepId, step.id);
                setDragStepId(null);
              }}
              className={`${cardClass} p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center`}
            >
              <div className="lg:col-span-4 space-y-2">
                <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-[#DCCCB4] dark:border-[#242424] bg-[#EDE3D0] dark:bg-[#050505]">
                  <img src={step.imageUrl} alt={step.title} className="h-full w-full object-cover" />
                  <label className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-lg border border-white/20 bg-black/80 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer hover:border-[#C48A3A] dark:hover:border-[#168BFF]">
                    <Upload className="w-3 h-3 text-[#C48A3A] dark:text-[#00C8FF]" /> Replace Photo
                    <input
                      type="file"
                      accept="image/jpeg,image/jpg,image/png,image/webp"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void replaceProcessStepPhoto(step.id, f);
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#614F3D] dark:text-[#A1A1AA]">
                  <span className="inline-flex items-center gap-1 font-mono text-[#8C5828] dark:text-[#00C8FF]">
                    <GripVertical className="w-3.5 h-3.5 cursor-grab" /> Stage {String(idx + 1).padStart(2, '0')}
                  </span>
                  {step.isDemo && <span>Template Illustration</span>}
                </div>
              </div>

              <div className="lg:col-span-8 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    value={step.title}
                    onChange={(e) =>
                      setSteps((prev) =>
                        prev.map((s) => (s.id === step.id ? { ...s, title: e.target.value } : s))
                      )
                    }
                    placeholder="Step title"
                    className={`${inputClass} font-semibold`}
                  />
                  <input
                    value={step.subtitle}
                    onChange={(e) =>
                      setSteps((prev) =>
                        prev.map((s) => (s.id === step.id ? { ...s, subtitle: e.target.value } : s))
                      )
                    }
                    placeholder="Subtitle"
                    className={inputClass}
                  />
                </div>
                <input
                  value={step.caption}
                  onChange={(e) =>
                    setSteps((prev) =>
                      prev.map((s) => (s.id === step.id ? { ...s, caption: e.target.value } : s))
                    )
                  }
                  placeholder="Card caption"
                  className={`w-full ${inputClass}`}
                />
                <textarea
                  rows={2}
                  value={step.detail}
                  onChange={(e) =>
                    setSteps((prev) =>
                      prev.map((s) => (s.id === step.id ? { ...s, detail: e.target.value } : s))
                    )
                  }
                  placeholder="Detailed engineering walkthrough note"
                  className={`w-full ${inputClass}`}
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-[#241A12] dark:text-white cursor-pointer">
                    <input
                      type="checkbox"
                      checked={step.visible}
                      onChange={(e) =>
                        setSteps((prev) =>
                          prev.map((s) => (s.id === step.id ? { ...s, visible: e.target.checked } : s))
                        )
                      }
                      className="accent-[#8C5828] dark:accent-[#168BFF]"
                    />
                    Visible on Public Process Section
                  </label>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/api/admin/process-steps/${step.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({
                          title: step.title,
                          subtitle: step.subtitle,
                          caption: step.caption,
                          detail: step.detail,
                          visible: step.visible,
                        }),
                      });
                      await loadCms();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#8C5828] hover:bg-[#6E431C] dark:bg-[#168BFF] dark:hover:bg-[#0E74E0] px-4 py-2 font-semibold text-white"
                  >
                    <Save className="w-3.5 h-3.5" /> Save Step
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 5. REVISION AUDIT LOG */}
      {subTab === 'revisions' && (
        <div className={`${cardClass} p-5 space-y-3`}>
          <h3 className="font-display text-base font-bold text-[#241A12] dark:text-white">Recent CMS Revisions</h3>
          {revisions.length === 0 ? (
            <p className="text-[#614F3D] dark:text-[#A1A1AA]">No CMS revisions recorded yet.</p>
          ) : (
            <div className="divide-y divide-[#DCCCB4] dark:divide-[#242424]">
              {revisions.map((rev) => (
                <div key={rev.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[#241A12] dark:text-white">{rev.summary}</p>
                    <p className="text-[11px] text-[#614F3D] dark:text-[#A1A1AA]">
                      {rev.action} · {rev.actorEmail}
                    </p>
                  </div>
                  <span className="text-[11px] text-[#614F3D] dark:text-[#A1A1AA] tabular-nums">
                    {new Date(rev.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
