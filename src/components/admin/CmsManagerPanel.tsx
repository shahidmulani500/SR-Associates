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
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { apiFetch } from '../../lib/api';
import type {
  CmsRevisionItem,
  CmsSectionItem,
  CmsSiteConfig,
  GalleryCategoryItem,
  GalleryImageItem,
  ProcessStepItem,
} from '../../types/platform';

type CmsSubTab = 'site' | 'sections' | 'gallery' | 'process' | 'revisions';

interface ProcessedImageResult {
  base64: string;
  mimeType: string;
  width: number;
  height: number;
}

async function optimizeImageFile(file: File, maxWidth = 1600): Promise<ProcessedImageResult> {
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
  let blob = await tryEncode('image/webp', 0.86);
  if (!blob || blob.type !== 'image/webp') {
    outMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    blob = await tryEncode(outMime, 0.88);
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

  // Gallery state
  const [activeCatFilter, setActiveCatFilter] = useState<number | 'all'>('all');
  const [newCatTitle, setNewCatTitle] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [uploadCatId, setUploadCatId] = useState<number>(0);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadLocation, setUploadLocation] = useState('Daund, Pune');
  const [uploadCaption, setUploadCaption] = useState('');
  const [uploadIsCover, setUploadIsCover] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<'published' | 'draft'>('published');
  const [uploadingCount, setUploadingCount] = useState(0);
  const [confirmDeleteImgId, setConfirmDeleteImgId] = useState<number | null>(null);
  const [dragImgId, setDragImgId] = useState<number | null>(null);
  const [dragStepId, setDragStepId] = useState<number | null>(null);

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
      setImages(data.images || []);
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
    setSaving(true);
    try {
      await apiFetch('/api/admin/cms/config', {
        method: 'PATCH',
        body: JSON.stringify({ config: draftConfig, publishNow }),
      });
      await Promise.all([loadCms(), refreshCms()]);
      pushToast(
        publishNow
          ? 'Website CMS changes saved and published live.'
          : 'Website CMS edits saved to Draft.',
        'success'
      );
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const publishAllLive = async () => {
    setSaving(true);
    try {
      await apiFetch('/api/admin/cms/publish', { method: 'POST' });
      await Promise.all([loadCms(), refreshCms()]);
      pushToast('All draft website sections, gallery items, and settings published live.', 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Publish failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const undoLastChange = async () => {
    setSaving(true);
    try {
      const res = await apiFetch<{ restoredSummary?: string }>('/api/admin/cms/undo', {
        method: 'POST',
      });
      await Promise.all([loadCms(), refreshCms()]);
      pushToast(`Restored revision: ${res.restoredSummary || 'Previous draft'}`, 'info');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'No revision available to undo.', 'error');
    } finally {
      setSaving(false);
    }
  };

  // Multi-image upload handler (JPG, PNG, WebP -> compressed WebP/JPEG stored in Cloud SQL)
  const handleMultiGalleryUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const catId = uploadCatId || categories[0]?.id;
    if (!catId) {
      pushToast('Select a gallery category first.', 'error');
      return;
    }

    const files = Array.from(fileList);
    setUploadingCount(files.length);
    let successCount = 0;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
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
            projectTitle: files.length > 1 && uploadTitle.trim() ? `${uploadTitle.trim()} (${i + 1})` : derivedTitle,
            caption: uploadCaption.trim() || 'Uploaded field surveying photograph.',
            location: uploadLocation.trim() || 'Daund, Pune',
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
      setUploadTitle('');
      setUploadCaption('');
      pushToast(`Uploaded ${successCount} image(s) into Cloud SQL gallery.`, 'success');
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
      pushToast('Replaced gallery photo successfully.', 'success');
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
      pushToast('Replaced process step illustration.', 'success');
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
    await apiFetch('/api/admin/cms/sections/reorder', {
      method: 'POST',
      body: JSON.stringify({ orderedIds: next.map((s) => s.id) }),
    });
    await refreshCms();
    pushToast('Updated section order.', 'success');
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
    await apiFetch('/api/admin/gallery/images/reorder', {
      method: 'POST',
      body: JSON.stringify({ orderedIds: next.map((i) => i.id) }),
    });
    pushToast('Updated gallery display order.', 'success');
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
    await apiFetch('/api/admin/process-steps/reorder', {
      method: 'POST',
      body: JSON.stringify({ orderedIds: renumbered.map((s) => s.id) }),
    });
    pushToast('Reordered surveying process steps.', 'success');
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-12 flex items-center justify-center gap-2 text-xs text-slate-600 dark:text-[#A1A1AA]">
        <Loader2 className="w-4 h-4 animate-spin text-[#168BFF]" />
        Loading Website CMS Studio…
      </div>
    );
  }

  const displayedImages =
    activeCatFilter === 'all'
      ? images
      : images.filter((img) => img.categoryId === activeCatFilter);

  const inputClass =
    'rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#050505] px-3 py-2 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:border-[#168BFF] focus:outline-none';
  const compactInputClass =
    'rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#050505] px-2.5 py-1.5 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:border-[#168BFF] focus:outline-none';
  const cardClass =
    'rounded-2xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#0A0A0A] shadow-sm dark:shadow-none';
  const labelTextClass = 'text-[11px] font-semibold text-slate-600 dark:text-[#A1A1AA]';

  return (
    <div className="space-y-5 text-xs">
      {/* Top CMS Publishing & Draft Preview Bar */}
      <div className={`${cardClass} p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4`}>
        <div className="space-y-1">
          <p className="font-display text-[11px] font-bold uppercase tracking-[0.2em] text-[#168BFF] dark:text-[#00C8FF]">
            Website Control Studio
          </p>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Edit Website Copy, 8-Category Gallery, Process Steps &amp; Visibility
          </h2>
          <p className="text-[11px] text-slate-600 dark:text-[#A1A1AA]">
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
                ? 'border-[#168BFF] dark:border-[#00C8FF] bg-[#168BFF]/10 dark:bg-[#00C8FF]/15 text-[#168BFF] dark:text-[#00C8FF]'
                : 'border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#111111] text-slate-800 dark:text-white hover:border-[#168BFF]'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            {cmsPreviewMode === 'draft' ? 'Previewing Draft' : 'Preview Draft'}
          </button>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#111111] px-3 py-2 font-semibold text-slate-600 dark:text-[#A1A1AA] hover:text-slate-900 dark:hover:text-white"
          >
            Open Public Site
          </Link>

          <button
            type="button"
            disabled={saving}
            onClick={() => void undoLastChange()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#111111] px-3 py-2 font-semibold text-slate-800 dark:text-white hover:border-[#168BFF] disabled:opacity-50"
          >
            <Undo2 className="w-3.5 h-3.5 text-slate-500 dark:text-[#A1A1AA]" /> Undo
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => void saveConfig(false)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#168BFF]/50 bg-sky-50 dark:bg-[#050505] px-3.5 py-2 font-semibold text-[#168BFF] dark:text-[#00C8FF] hover:bg-[#168BFF]/15 disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" /> Save Draft
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => void publishAllLive()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#168BFF] px-4 py-2 font-semibold text-white hover:bg-[#0E74E0] disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Rocket className="w-3.5 h-3.5" />}
            Publish Live
          </button>
        </div>
      </div>

      {/* CMS Sub-Navigation */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 dark:border-[#242424] pb-3">
        {(
          [
            { id: 'site', label: 'Hero, Accents & WhatsApp', icon: <Layers className="w-3.5 h-3.5" /> },
            { id: 'sections', label: `Sections & Order (${sections.length})`, icon: <ListOrdered className="w-3.5 h-3.5" /> },
            { id: 'gallery', label: `Work Gallery (${images.length})`, icon: <ImageIcon className="w-3.5 h-3.5" /> },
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
                ? 'border-[#168BFF] bg-[#168BFF]/10 dark:bg-[#168BFF]/15 text-[#168BFF] dark:text-white'
                : 'border-slate-200 dark:border-[#242424] bg-white dark:bg-[#0A0A0A] text-slate-600 dark:text-[#A1A1AA] hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}

        <button
          type="button"
          onClick={() => void loadCms()}
          className="ml-auto inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#0A0A0A] px-3 py-2 text-slate-600 dark:text-[#A1A1AA] hover:text-slate-900 dark:hover:text-white"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Reload
        </button>
      </div>

      {/* 1. SITE COPY, HERO, THEME ACCENTS, WHATSAPP & NAVIGATION */}
      {subTab === 'site' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className={`lg:col-span-7 ${cardClass} p-5 space-y-4`}>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">Hero, Titles &amp; Core Copy</h3>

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

            <div className="border-t border-slate-200 dark:border-[#242424] pt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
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
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">Brand Accents &amp; Features</h3>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className={labelTextClass}>Primary Accent</span>
                  <div className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#050505] px-2.5 py-1.5">
                    <input
                      type="color"
                      value={draftConfig.primaryAccent}
                      onChange={(e) => setDraftConfig({ ...draftConfig, primaryAccent: e.target.value })}
                      className="h-6 w-8 cursor-pointer bg-transparent border-0"
                    />
                    <span className="font-mono text-slate-800 dark:text-white">{draftConfig.primaryAccent}</span>
                  </div>
                </label>

                <label className="block space-y-1">
                  <span className={labelTextClass}>Secondary Accent</span>
                  <div className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#050505] px-2.5 py-1.5">
                    <input
                      type="color"
                      value={draftConfig.secondaryAccent}
                      onChange={(e) => setDraftConfig({ ...draftConfig, secondaryAccent: e.target.value })}
                      className="h-6 w-8 cursor-pointer bg-transparent border-0"
                    />
                    <span className="font-mono text-slate-800 dark:text-white">{draftConfig.secondaryAccent}</span>
                  </div>
                </label>
              </div>

              <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#050505] px-3.5 py-2.5 cursor-pointer">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">Enable SurveyX AI Hub</p>
                  <p className="text-[11px] text-slate-500 dark:text-[#A1A1AA]">Show SurveyX AI &amp; Site Document Analysis cards</p>
                </div>
                <input
                  type="checkbox"
                  checked={draftConfig.surveyGptEnabled}
                  onChange={(e) => setDraftConfig({ ...draftConfig, surveyGptEnabled: e.target.checked })}
                  className="h-4 w-4 accent-[#168BFF]"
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
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">WhatsApp Action Button</h3>
                <label className="inline-flex items-center gap-2 cursor-pointer text-slate-800 dark:text-white font-semibold">
                  <input
                    type="checkbox"
                    checked={draftConfig.whatsappVisible}
                    onChange={(e) => setDraftConfig({ ...draftConfig, whatsappVisible: e.target.checked })}
                    className="h-4 w-4 accent-[#168BFF]"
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
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">Navigation Visibility &amp; Labels</h3>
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
                      className="h-4 w-4 accent-[#168BFF]"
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
              pushToast('Custom section added as Draft.', 'success');
              await Promise.all([loadCms(), refreshCms()]);
            }}
            className={`lg:col-span-4 ${cardClass} p-5 space-y-3 h-fit`}
          >
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">Add Website Section</h3>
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
              <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-[#A1A1AA]">
                <input
                  type="checkbox"
                  checked={newSecShowInNav}
                  onChange={(e) => setNewSecShowInNav(e.target.checked)}
                  className="accent-[#168BFF]"
                />
                In Nav
              </label>
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#168BFF] px-4 py-2.5 font-semibold text-white hover:bg-[#0E74E0]"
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
                    <GripVertical className="w-4 h-4 text-slate-400 dark:text-[#A1A1AA] cursor-grab shrink-0" />
                    <span className="rounded bg-slate-100 dark:bg-[#111111] border border-slate-200 dark:border-[#242424] px-2 py-0.5 font-mono text-[10px] text-[#168BFF] dark:text-[#00C8FF]">
                      #{idx + 1} · {sec.sectionType}
                    </span>
                    <input
                      value={sec.title}
                      onChange={(e) =>
                        setSections((prev) =>
                          prev.map((item) => (item.id === sec.id ? { ...item, title: e.target.value } : item))
                        )
                      }
                      className="font-display font-bold text-sm text-slate-900 dark:text-white bg-transparent border-b border-transparent focus:border-[#168BFF] outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => void moveSectionOffset(idx, -1)}
                      className="rounded border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#111111] p-1.5 text-slate-700 dark:text-white disabled:opacity-40"
                      title="Move up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === sections.length - 1}
                      onClick={() => void moveSectionOffset(idx, 1)}
                      className="rounded border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#111111] p-1.5 text-slate-700 dark:text-white disabled:opacity-40"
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
                          ? 'border-[#168BFF]/50 text-[#168BFF] dark:text-[#00C8FF]'
                          : 'border-slate-200 dark:border-[#242424] text-slate-500 dark:text-[#A1A1AA]'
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
                          ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/30'
                          : 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-500/30'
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
                      pushToast(`Saved "${sec.title}".`, 'success');
                      await refreshCms();
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#168BFF] px-3 py-1.5 font-semibold text-white hover:bg-[#0E74E0]"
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
                        className="rounded border border-slate-200 dark:border-[#242424] px-2 py-1 text-slate-600 dark:text-[#A1A1AA]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteSecId(sec.id)}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 dark:border-[#242424] px-2.5 py-1 text-slate-600 dark:text-[#A1A1AA] hover:text-red-500 dark:hover:text-red-400"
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

      {/* 3. 8-CATEGORY WORK GALLERY & MULTI-IMAGE UPLOAD */}
      {subTab === 'gallery' && (
        <div className="space-y-5">
          {/* Upload + Category Creation */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className={`lg:col-span-7 ${cardClass} p-5 space-y-3`}>
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">Multi-Image Work Photo Uploader</h3>
                <span className="text-[11px] font-semibold text-[#168BFF] dark:text-[#00C8FF]">JPG / PNG / WebP · Auto-optimized</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={uploadCatId}
                  onChange={(e) => setUploadCatId(Number(e.target.value))}
                  className={inputClass}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
                <input
                  value={uploadLocation}
                  onChange={(e) => setUploadLocation(e.target.value)}
                  placeholder="Site location (e.g. Daund, Pune)"
                  className={inputClass}
                />
                <input
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  placeholder="Project / Photo Title (optional for batch)"
                  className={inputClass}
                />
                <input
                  value={uploadCaption}
                  onChange={(e) => setUploadCaption(e.target.value)}
                  placeholder="Short caption / equipment note"
                  className={inputClass}
                />
              </div>

              <div className="flex flex-wrap items-center gap-4 text-slate-600 dark:text-[#A1A1AA]">
                <label className="inline-flex items-center gap-2 cursor-pointer text-slate-800 dark:text-white">
                  <input
                    type="checkbox"
                    checked={uploadIsCover}
                    onChange={(e) => setUploadIsCover(e.target.checked)}
                    className="accent-[#168BFF]"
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

              <label
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  void handleMultiGalleryUpload(e.dataTransfer.files);
                }}
                className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#168BFF]/50 bg-slate-50 dark:bg-[#050505] p-6 text-center cursor-pointer hover:border-[#168BFF] dark:hover:border-[#00C8FF] transition-colors"
              >
                {uploadingCount > 0 ? (
                  <div className="flex items-center gap-2 text-[#168BFF] dark:text-[#00C8FF]">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Optimizing &amp; uploading {uploadingCount} photo(s)…
                  </div>
                ) : (
                  <>
                    <Upload className="w-5 h-5 text-[#168BFF] mb-2" />
                    <p className="font-semibold text-slate-900 dark:text-white">
                      Drag &amp; drop multiple surveying photos here, or click to select
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-[#A1A1AA] mt-0.5">
                      Automatically resized &amp; compressed to WebP/JPEG before Cloud SQL storage
                    </p>
                  </>
                )}
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/jpg,image/png,image/webp"
                  onChange={(e) => {
                    void handleMultiGalleryUpload(e.target.files);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </label>
            </div>

            <div className={`lg:col-span-5 ${cardClass} p-5 space-y-3`}>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">Gallery Categories ({categories.length})</h3>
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
                    pushToast('Gallery category added.', 'success');
                    await loadCms();
                  }}
                  className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#168BFF] px-3 py-1.5 font-semibold text-white hover:bg-[#0E74E0]"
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
              <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                {categories.map((cat) => (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#050505] px-3 py-2"
                  >
                    <button
                      type="button"
                      onClick={() => setActiveCatFilter(cat.id)}
                      className={`text-left font-semibold truncate ${
                        activeCatFilter === cat.id ? 'text-[#168BFF] dark:text-[#00C8FF]' : 'text-slate-900 dark:text-white'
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
                        await Promise.all([loadCms(), refreshCms()]);
                      }}
                      className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                        cat.visible ? 'text-[#168BFF] dark:text-[#00C8FF]' : 'text-slate-500 dark:text-[#A1A1AA]'
                      }`}
                    >
                      {cat.visible ? 'Visible' : 'Hidden'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Filter Strip + Gallery Cards */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveCatFilter('all')}
              className={`rounded-lg px-3 py-1.5 font-semibold border ${
                activeCatFilter === 'all'
                  ? 'border-[#168BFF] bg-[#168BFF]/10 dark:bg-[#168BFF]/15 text-[#168BFF] dark:text-white'
                  : 'border-slate-200 dark:border-[#242424] bg-white dark:bg-[#0A0A0A] text-slate-600 dark:text-[#A1A1AA]'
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
                    ? 'border-[#168BFF] bg-[#168BFF]/10 dark:bg-[#168BFF]/15 text-[#168BFF] dark:text-white'
                    : 'border-slate-200 dark:border-[#242424] bg-white dark:bg-[#0A0A0A] text-slate-600 dark:text-[#A1A1AA]'
                }`}
              >
                {cat.title}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {displayedImages.map((img) => (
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
                <div className="relative aspect-[16/10] bg-slate-100 dark:bg-[#050505]">
                  <img src={img.imageUrl} alt={img.projectTitle} className="h-full w-full object-cover" />
                  <div className="absolute top-2 left-2 flex items-center gap-1.5">
                    {img.isCover && (
                      <span className="rounded bg-[#168BFF] px-2 py-0.5 text-[10px] font-bold text-white">
                        COVER
                      </span>
                    )}
                    {img.isDemo && (
                      <span className="rounded bg-black/80 border border-[#242424] px-2 py-0.5 text-[10px] text-[#A1A1AA]">
                        Sample Visual
                      </span>
                    )}
                  </div>
                  <label className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-lg border border-[#242424] bg-black/80 px-2.5 py-1 text-[10px] font-semibold text-white cursor-pointer hover:border-[#168BFF]">
                    <Upload className="w-3 h-3 text-[#00C8FF]" /> Replace Photo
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
                      className={`w-full rounded border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#050505] px-2.5 py-1.5 font-semibold text-slate-900 dark:text-white`}
                    />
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
                      className="w-full rounded border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#050505] px-2.5 py-1 text-slate-600 dark:text-[#A1A1AA]"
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
                      className="w-full rounded border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#050505] px-2.5 py-1 text-slate-600 dark:text-[#A1A1AA]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t border-slate-200 dark:border-[#242424]">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/admin/gallery/images/${img.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({
                              projectTitle: img.projectTitle,
                              location: img.location,
                              caption: img.caption,
                            }),
                          });
                          pushToast('Saved photo details.', 'success');
                          await refreshCms();
                        }}
                        className="rounded bg-[#168BFF] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#0E74E0]"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/admin/gallery/images/${img.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ isCover: !img.isCover }),
                          });
                          await loadCms();
                        }}
                        className={`rounded border px-2 py-1 text-[11px] ${
                          img.isCover ? 'border-[#168BFF] text-[#168BFF] dark:text-[#00C8FF]' : 'border-slate-200 dark:border-[#242424] text-slate-500 dark:text-[#A1A1AA]'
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
                          await Promise.all([loadCms(), refreshCms()]);
                        }}
                        className="rounded border border-slate-200 dark:border-[#242424] px-2 py-1 text-[11px] text-slate-500 dark:text-[#A1A1AA]"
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
                          className="rounded border border-slate-200 dark:border-[#242424] px-1.5 py-1 text-[10px] text-slate-600 dark:text-[#A1A1AA]"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteImgId(img.id)}
                        className="rounded border border-slate-200 dark:border-[#242424] p-1 text-slate-500 dark:text-[#A1A1AA] hover:text-red-500 dark:hover:text-red-400"
                        title="Delete photo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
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
                <div className="relative aspect-[16/10] overflow-hidden rounded-xl border border-slate-200 dark:border-[#242424] bg-slate-100 dark:bg-[#050505]">
                  <img src={step.imageUrl} alt={step.title} className="h-full w-full object-cover" />
                  <label className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-lg border border-[#242424] bg-black/80 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer hover:border-[#168BFF]">
                    <Upload className="w-3 h-3 text-[#00C8FF]" /> Replace Photo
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
                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#A1A1AA]">
                  <span className="inline-flex items-center gap-1 font-mono text-[#168BFF] dark:text-[#00C8FF]">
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
                  className={`w-full rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#050505] px-3 py-2 text-slate-700 dark:text-[#A1A1AA]`}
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
                  className={`w-full rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#050505] px-3 py-2 text-slate-700 dark:text-[#A1A1AA]`}
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-slate-800 dark:text-white cursor-pointer">
                    <input
                      type="checkbox"
                      checked={step.visible}
                      onChange={(e) =>
                        setSteps((prev) =>
                          prev.map((s) => (s.id === step.id ? { ...s, visible: e.target.checked } : s))
                        )
                      }
                      className="accent-[#168BFF]"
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
                      pushToast(`Updated Step ${idx + 1}: ${step.title}`, 'success');
                      await loadCms();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#168BFF] px-4 py-2 font-semibold text-white hover:bg-[#0E74E0]"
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
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">Recent CMS Revisions</h3>
          {revisions.length === 0 ? (
            <p className="text-slate-500 dark:text-[#A1A1AA]">No CMS revisions recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-[#242424]">
              {revisions.map((rev) => (
                <div key={rev.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{rev.summary}</p>
                    <p className="text-[11px] text-slate-500 dark:text-[#A1A1AA]">
                      {rev.action} · {rev.actorEmail}
                    </p>
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-[#A1A1AA] tabular-nums">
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
