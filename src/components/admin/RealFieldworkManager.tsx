import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  FolderOpen,
  GripVertical,
  History,
  Loader2,
  Monitor,
  Moon,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Smartphone,
  Star,
  Sun,
  Trash2,
  Upload,
  UploadCloud,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  GALLERY_PORTFOLIO_CATEGORIES,
} from '../../lib/galleryFirebase';
import {
  editedResultToFile,
  optimizeRawImageFile,
  replaceMediaFileInPlace,
  safeDeleteOldStorageIfUnshared,
  uploadAndRegisterMediaAsset,
} from '../../lib/mediaUploadHelpers';
import {
  DEFAULT_PER_IMAGE_STYLE,
  DEFAULT_REAL_FIELDWORK_FULL_CONFIG,
  fetchControlModule,
  publishControlModule,
  resetControlModuleToDefault,
  saveControlModuleDraft,
} from '../../lib/websiteControlCentre';
import type {
  CaptionPositionMode,
  FramingAspectRatio,
  PerImageStyleConfig,
  RealFieldworkFullConfig,
  RealFieldworkItem,
} from '../../types/cmsControl';
import { ImageEditorModal, type EditedImageResult } from './ImageEditorModal';
import { MediaPickerModal, type SelectedMediaAsset } from './MediaPickerModal';
import { RevisionHistoryModal } from './RevisionHistoryModal';
import { RealFieldworkSection } from '../sections/RealFieldworkSection';

type SubTab = 'active' | 'archived' | 'section' | 'preview';

export const RealFieldworkManager: React.FC = () => {
  const { pushToast } = useApp();
  const [loading, setLoading] = useState(true);
  const [savingDraft, setSavingDraft] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [subTab, setSubTab] = useState<SubTab>('active');

  const [savedConfig, setSavedConfig] = useState<RealFieldworkFullConfig>(
    DEFAULT_REAL_FIELDWORK_FULL_CONFIG
  );
  const [draft, setDraft] = useState<RealFieldworkFullConfig>(
    DEFAULT_REAL_FIELDWORK_FULL_CONFIG
  );
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [previewTheme, setPreviewTheme] = useState<'light' | 'dark'>('dark');

  // Drag reorder
  const [dragItemId, setDragItemId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);

  // Image Cropper + Upload state (single replace or new item)
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const addInputRef = useRef<HTMLInputElement | null>(null);
  const bulkInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingReplaceId, setPendingReplaceId] = useState<string | null>(null);
  const [cropTarget, setCropTarget] = useState<{
    mode: 'new' | 'replace';
    itemId?: string;
    file: File;
  } | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [replaceProgress, setReplaceProgress] = useState<number | null>(null);
  const [replaceError, setReplaceError] = useState<string | null>(null);
  const [bulkStatus, setBulkStatus] = useState<string | null>(null);
  const [pendingInlineFile, setPendingInlineFile] = useState<{
    itemId: string;
    file: File;
    previewUrl: string;
  } | null>(null);
  const inlineReplaceInputRef = useRef<HTMLInputElement | null>(null);

  // Media Picker target ('new' or specific itemId)
  const [pickerTarget, setPickerTarget] = useState<null | 'new' | string>(null);

  // Item Detail + Per-Image Styling Drawer
  const [editingItem, setEditingItem] = useState<RealFieldworkItem | null>(null);

  const clearPendingInlineFile = useCallback(() => {
    setPendingInlineFile((prev) => {
      if (prev) {
        try {
          URL.revokeObjectURL(prev.previewUrl);
        } catch {
          // ignore revoke failure
        }
      }
      return null;
    });
    setReplaceError(null);
    setReplaceProgress(null);
  }, []);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    try {
      const cfg = await fetchControlModule('fieldwork', { mode: 'draft', force: true });
      const normalizedItems = [...(cfg.items || [])].sort((a, b) => a.sortOrder - b.sortOrder);
      const next = { ...cfg, items: normalizedItems };
      setSavedConfig(next);
      setDraft(next);
    } catch {
      pushToast('Could not load Real Fieldwork settings. Loaded defaults.', 'warning');
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const activeItems = draft.items
    .filter((i) => !i.archived)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const archivedItems = draft.items
    .filter((i) => i.archived)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const updateItemById = (id: string, patch: Partial<RealFieldworkItem>) => {
    setDraft((prev) => ({
      ...prev,
      items: prev.items.map((it) => (it.id === id ? { ...it, ...patch } : it)),
    }));
  };

  const updateItemStyle = (id: string, patch: Partial<PerImageStyleConfig>) => {
    setDraft((prev) => ({
      ...prev,
      items: prev.items.map((it) =>
        it.id === id ? { ...it, style: { ...DEFAULT_PER_IMAGE_STYLE, ...it.style, ...patch } } : it
      ),
    }));
    if (editingItem && editingItem.id === id) {
      setEditingItem((prev) =>
        prev ? { ...prev, style: { ...DEFAULT_PER_IMAGE_STYLE, ...prev.style, ...patch } } : null
      );
    }
  };

  const moveActiveItem = (id: string, dir: -1 | 1) => {
    const idx = activeItems.findIndex((i) => i.id === id);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= activeItems.length) return;
    const reordered = [...activeItems];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(target, 0, moved);
    const orderMap = new Map(reordered.map((it, i) => [it.id, i + 1]));
    setDraft((prev) => ({
      ...prev,
      items: prev.items.map((it) =>
        orderMap.has(it.id) ? { ...it, sortOrder: orderMap.get(it.id)! } : it
      ),
    }));
  };

  const handleDropReorder = (targetId: string) => {
    if (!dragItemId || dragItemId === targetId) {
      setDragItemId(null);
      return;
    }
    const fromIdx = activeItems.findIndex((i) => i.id === dragItemId);
    const toIdx = activeItems.findIndex((i) => i.id === targetId);
    if (fromIdx < 0 || toIdx < 0) {
      setDragItemId(null);
      return;
    }
    const reordered = [...activeItems];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);
    const orderMap = new Map(reordered.map((it, i) => [it.id, i + 1]));
    setDraft((prev) => ({
      ...prev,
      items: prev.items.map((it) =>
        orderMap.has(it.id) ? { ...it, sortOrder: orderMap.get(it.id)! } : it
      ),
    }));
    setDragItemId(null);
  };

  const commitInPlaceReplacement = async (
    itemId: string,
    file: File,
    onDone?: () => void
  ) => {
    const existing = draft.items.find((i) => i.id === itemId);
    if (!existing) return;
    const oldStoragePath = existing.storagePath;
    const oldUrl = existing.url;

    setUploadingImage(true);
    setReplaceProgress(8);
    setReplaceError(null);
    try {
      let uploadFile = file;
      if (uploadFile.size > 1.5 * 1024 * 1024) {
        try {
          const opt = await optimizeRawImageFile(uploadFile, 1800, 0.85);
          uploadFile = opt.file;
        } catch {
          // Proceed with original file if browser optimization fails
        }
      }

      const replaced = await replaceMediaFileInPlace({
        file: uploadFile,
        storageCategory: 'gallery',
        title: existing.title || 'Fieldwork Photograph',
        caption: existing.caption || '',
        location: existing.location || '',
        portfolioCategory: existing.category || '',
        section: 'field_operations',
        oldUrl,
        oldStoragePath,
        existingMediaId: existing.mediaId,
        onProgress: (p) => setReplaceProgress(Math.max(10, Math.min(95, p.percent))),
      });

      const updatedItem: RealFieldworkItem = {
        ...existing,
        url: replaced.url,
        storagePath: replaced.storagePath,
        mediaId: replaced.mediaId || existing.mediaId,
        origin: 'uploaded',
      };

      const nextConfig: RealFieldworkFullConfig = {
        ...draft,
        items: draft.items.map((it) => (it.id === itemId ? updatedItem : it)),
      };

      await publishControlModule(
        'fieldwork',
        nextConfig,
        `Replaced image for "${existing.title || itemId}"`
      );

      setDraft(nextConfig);
      setSavedConfig(nextConfig);
      if (editingItem && editingItem.id === itemId) {
        setEditingItem(updatedItem);
      }

      // Safely delete old storage file ONLY after replacement upload & DB publish succeed
      const otherPaths = nextConfig.items
        .filter((it) => it.id !== itemId)
        .map((it) => it.storagePath);
      void safeDeleteOldStorageIfUnshared(oldStoragePath, replaced.storagePath, otherPaths);

      setReplaceProgress(100);
      onDone?.();
      pushToast('Image replaced and published live!', 'success');
    } catch (err) {
      const msg = (err as Error).message || 'Upload failed — previous image kept unchanged.';
      setReplaceError(msg);
      pushToast(msg, 'error');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleCropConfirm = async (result: EditedImageResult) => {
    const target = cropTarget;
    setCropTarget(null);
    if (!target) return;

    const optimized = editedResultToFile(result);

    if (target.mode === 'replace' && target.itemId) {
      await commitInPlaceReplacement(target.itemId, optimized);
      return;
    }

    setUploadingImage(true);
    try {
      const cleanTitle =
        result.fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() ||
        'Field Survey Operation';

      const uploaded = await uploadAndRegisterMediaAsset({
        file: optimized,
        storageCategory: 'gallery',
        title: cleanTitle,
        caption: '',
        altText: cleanTitle,
        focalPosition: 'center',
        portfolioCategory: '',
        section: 'field_operations',
        location: '',
        published: true,
      });

      const newItem: RealFieldworkItem = {
        id: `fw-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        url: uploaded.url,
        storagePath: uploaded.storagePath,
        mediaId: uploaded.mediaId,
        title: cleanTitle.slice(0, 120),
        category: '',
        location: '',
        caption: '',
        date: new Date().toISOString().slice(0, 10),
        altText: cleanTitle.slice(0, 180),
        focalPosition: 'center',
        featured: false,
        published: true,
        archived: false,
        sortOrder: activeItems.length + 1,
        origin: 'uploaded',
        style: { ...DEFAULT_PER_IMAGE_STYLE },
      };
      setDraft((prev) => ({
        ...prev,
        items: [...prev.items, newItem],
      }));
      pushToast('New photo added to Real Fieldwork draft.', 'success');
    } catch (err) {
      pushToast((err as Error).message || 'Upload failed — previous image kept unchanged.', 'error');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleBulkUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).filter((f) =>
      ['image/jpeg', 'image/png', 'image/webp'].includes(f.type)
    );
    e.target.value = '';
    if (files.length === 0) {
      pushToast('Select one or more JPG, PNG, or WEBP images.', 'warning');
      return;
    }
    setUploadingImage(true);
    const added: RealFieldworkItem[] = [];
    try {
      for (let i = 0; i < files.length; i += 1) {
        setBulkStatus(`Uploading ${i + 1} of ${files.length}…`);
        const opt = await optimizeRawImageFile(files[i], 1800, 0.85);
        const cleanTitle =
          files[i].name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Fieldwork Photo';
        const uploaded = await uploadAndRegisterMediaAsset({
          file: opt.file,
          storageCategory: 'gallery',
          title: cleanTitle.slice(0, 120),
          portfolioCategory: '',
          section: 'field_operations',
          location: '',
          published: true,
        });
        added.push({
          id: `fw-${Date.now()}-${i}`,
          url: uploaded.url,
          storagePath: uploaded.storagePath,
          mediaId: uploaded.mediaId,
          title: cleanTitle.slice(0, 120),
          category: '',
          location: '',
          caption: '',
          date: new Date().toISOString().slice(0, 10),
          altText: cleanTitle.slice(0, 180),
          focalPosition: 'center',
          featured: false,
          published: true,
          archived: false,
          sortOrder: activeItems.length + i + 1,
          origin: 'uploaded',
          style: { ...DEFAULT_PER_IMAGE_STYLE },
        });
      }
      setDraft((prev) => ({ ...prev, items: [...prev.items, ...added] }));
      pushToast(`Added ${added.length} fieldwork image(s) to draft. Publish Live when ready.`, 'success');
    } catch (err) {
      pushToast((err as Error).message || 'Bulk upload encountered an error.', 'error');
    } finally {
      setUploadingImage(false);
      setBulkStatus(null);
    }
  };

  const handlePickerSelect = async (asset: SelectedMediaAsset) => {
    const target = pickerTarget;
    setPickerTarget(null);
    if (!target) return;
    if (target === 'new') {
      const newItem: RealFieldworkItem = {
        id: `fw-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        url: asset.url,
        storagePath: asset.storagePath,
        title: asset.title || 'Fieldwork Operation',
        category: asset.category || '',
        location: '',
        caption: asset.caption || '',
        date: new Date().toISOString().slice(0, 10),
        altText: asset.altText || asset.title,
        focalPosition: 'center',
        featured: false,
        published: true,
        archived: false,
        sortOrder: activeItems.length + 1,
        origin: 'uploaded',
        style: { ...DEFAULT_PER_IMAGE_STYLE },
      };
      setDraft((prev) => ({ ...prev, items: [...prev.items, newItem] }));
      pushToast('Added photo from Media Library to Real Fieldwork draft.', 'info');
    } else {
      const existing = draft.items.find((i) => i.id === target);
      if (!existing) return;
      const oldStoragePath = existing.storagePath;
      const updatedItem: RealFieldworkItem = {
        ...existing,
        url: asset.url,
        storagePath: asset.storagePath,
        altText: existing.altText || asset.altText || asset.title,
        origin: 'uploaded',
      };
      const nextConfig: RealFieldworkFullConfig = {
        ...draft,
        items: draft.items.map((it) => (it.id === target ? updatedItem : it)),
      };
      setUploadingImage(true);
      try {
        await publishControlModule(
          'fieldwork',
          nextConfig,
          `Replaced image for "${existing.title || target}" from Media Library`
        );
        setDraft(nextConfig);
        setSavedConfig(nextConfig);
        if (editingItem && editingItem.id === target) {
          setEditingItem(updatedItem);
        }
        const otherPaths = nextConfig.items
          .filter((it) => it.id !== target)
          .map((it) => it.storagePath);
        void safeDeleteOldStorageIfUnshared(oldStoragePath, asset.storagePath, otherPaths);
        pushToast('Image replaced from Media Library and published live!', 'success');
      } catch (err) {
        pushToast((err as Error).message || 'Could not publish replacement image.', 'error');
      } finally {
        setUploadingImage(false);
      }
    }
  };

  const handleSaveDraft = async () => {
    setSavingDraft(true);
    try {
      await saveControlModuleDraft('fieldwork', draft, 'Saved Real Fieldwork draft');
      setSavedConfig(draft);
      pushToast('Real Fieldwork draft saved.', 'success');
    } catch (err) {
      pushToast((err as Error).message || 'Could not save draft.', 'error');
    } finally {
      setSavingDraft(false);
    }
  };

  const handlePublish = async () => {
    setPublishing(true);
    try {
      await publishControlModule('fieldwork', draft, 'Published Real Fieldwork changes');
      setSavedConfig(draft);
      pushToast('Real Fieldwork published live!', 'success');
    } catch (err) {
      pushToast((err as Error).message || 'Could not publish Real Fieldwork.', 'error');
    } finally {
      setPublishing(false);
    }
  };

  const handleCancelChanges = () => {
    setDraft(savedConfig);
    pushToast('Discarded unsaved Real Fieldwork edits.', 'info');
  };

  const handleResetDefault = async () => {
    setPublishing(true);
    try {
      const def = await resetControlModuleToDefault('fieldwork', true);
      setSavedConfig(def);
      setDraft(def);
      setConfirmReset(false);
      pushToast('Restored default Real Fieldwork photos and layout.', 'success');
    } catch (err) {
      pushToast((err as Error).message || 'Reset failed.', 'error');
    } finally {
      setPublishing(false);
    }
  };

  const updateColorToken = (
    themeMode: 'lightColors' | 'darkColors',
    key: keyof RealFieldworkFullConfig['lightColors'],
    val: string
  ) => {
    setDraft((prev) => ({
      ...prev,
      [themeMode]: { ...prev[themeMode], [key]: val },
    }));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-14 gap-2 text-xs text-[#6E5A49]">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading Real Fieldwork Manager…
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <input
        ref={replaceInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f && pendingReplaceId) {
            setCropTarget({ mode: 'replace', itemId: pendingReplaceId, file: f });
          }
          setPendingReplaceId(null);
        }}
        className="hidden"
      />
      <input
        ref={addInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) setCropTarget({ mode: 'new', file: f });
        }}
        className="hidden"
      />
      <input
        ref={bulkInputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => void handleBulkUpload(e)}
        className="hidden"
      />

      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-display text-lg font-bold text-[#181411] dark:text-white">
              Real Fieldwork Manager
            </h2>
            <button
              type="button"
              onClick={() => setDraft((p) => ({ ...p, visible: !p.visible }))}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                draft.visible
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'
              }`}
            >
              {draft.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              {draft.visible ? 'Section Visible' : 'Section Hidden'}
            </button>
          </div>
          <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA] mt-0.5">
            Replace, upload, drag-reorder, archive, and style every Real Fieldwork image individually. Changes go live only when you click Publish Live.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] px-3 py-2 text-xs font-semibold text-[#181411] dark:text-white"
          >
            <History className="w-3.5 h-3.5" /> History
          </button>
          <button
            type="button"
            onClick={handleCancelChanges}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] px-3 py-2 text-xs font-semibold text-[#6E5A49] dark:text-[#CBD5E1]"
          >
            Cancel
          </button>
          {confirmReset ? (
            <div className="flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5">
              <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">Reset all?</span>
              <button
                type="button"
                onClick={() => void handleResetDefault()}
                className="rounded-lg bg-amber-600 px-2 py-1 text-[11px] font-bold text-white"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg px-2 py-1 text-[11px]"
              >
                No
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] px-3 py-2 text-xs font-semibold text-[#181411] dark:text-white"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          )}
          <button
            type="button"
            disabled={savingDraft || publishing}
            onClick={() => void handleSaveDraft()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#181411]/20 dark:border-[#168BFF]/40 bg-[#FFF9F2] dark:bg-[#111A2B] px-3.5 py-2 text-xs font-bold text-[#181411] dark:text-[#38BDF8]"
          >
            {savingDraft ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            Save Draft
          </button>
          <button
            type="button"
            disabled={savingDraft || publishing}
            onClick={() => void handlePublish()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-[#168BFF] dark:hover:bg-[#0E74E0] px-4 py-2 text-xs font-bold text-white shadow-sm"
          >
            {publishing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5 text-[#D49B2A] dark:text-white" />}
            Publish Live
          </button>
        </div>
      </div>

      {/* Sub-Navigation Tabs + Add Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-white dark:bg-[#0A0A0A] border border-[#EAD8C5] dark:border-[#242424] p-1">
          {[
            { id: 'active' as SubTab, label: `Active Cards (${activeItems.length})` },
            { id: 'archived' as SubTab, label: `Archived (${archivedItems.length})` },
            { id: 'section' as SubTab, label: 'Layout, Colors & Motion' },
            { id: 'preview' as SubTab, label: 'Live Preview' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
                subTab === tab.id
                  ? 'bg-[#181411] dark:bg-[#168BFF] text-white'
                  : 'text-[#6E5A49] dark:text-[#A1A1AA] hover:text-[#181411] dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={uploadingImage}
            onClick={() => setPickerTarget('new')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#0A0A0A] px-3 py-2 text-xs font-bold text-[#181411] dark:text-white"
          >
            <FolderOpen className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#38BDF8]" /> Pick from Library
          </button>
          <button
            type="button"
            disabled={uploadingImage}
            onClick={() => bulkInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#0A0A0A] px-3 py-2 text-xs font-bold text-[#181411] dark:text-white"
          >
            <UploadCloud className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#38BDF8]" />
            {bulkStatus || 'Bulk Upload'}
          </button>
          <button
            type="button"
            disabled={uploadingImage}
            onClick={() => addInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#181411] dark:bg-[#168BFF] px-3.5 py-2 text-xs font-bold text-white"
          >
            {uploadingImage ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            Add Photo
          </button>
        </div>
      </div>

      {/* TAB 1: ACTIVE FIELDWORK CARDS */}
      {subTab === 'active' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {activeItems.map((item, idx) => (
            <article
              key={item.id}
              draggable
              onDragStart={() => setDragItemId(item.id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDropReorder(item.id)}
              className={`rounded-2xl border bg-white dark:bg-[#0A0A0A] overflow-hidden shadow-sm flex flex-col justify-between transition-all ${
                dragItemId === item.id
                  ? 'border-[#D49B2A] dark:border-[#168BFF] opacity-70 scale-[0.98]'
                  : 'border-[#EAD8C5] dark:border-[#242424]'
              } ${!item.published ? 'opacity-75' : ''}`}
            >
              <div>
                <div className="relative aspect-[4/3] w-full bg-[#F5EFE6] dark:bg-[#050505] overflow-hidden">
                  <img
                    src={item.url}
                    alt={item.altText || item.title}
                    style={{
                      objectFit: item.style?.objectFit || draft.objectFit || 'contain',
                      objectPosition: item.focalPosition || 'center',
                    }}
                    className="h-full w-full"
                    loading="lazy"
                  />
                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1">
                    <span
                      title="Drag card to reorder"
                      className="inline-flex h-7 w-7 cursor-grab items-center justify-center rounded-lg bg-black/65 text-white"
                    >
                      <GripVertical className="w-3.5 h-3.5" />
                    </span>
                    <span className="rounded-lg bg-black/65 px-2 py-1 text-[10px] font-bold text-white tabular-nums">
                      #{idx + 1}
                    </span>
                  </div>
                  <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => updateItemById(item.id, { featured: !item.featured })}
                      title={item.featured ? 'Featured highlight' : 'Mark as featured'}
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-lg ${
                        item.featured ? 'bg-amber-500 text-white' : 'bg-black/60 text-white/80'
                      }`}
                    >
                      <Star className={`w-3.5 h-3.5 ${item.featured ? 'fill-white' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateItemById(item.id, { published: !item.published })}
                      title={item.published ? 'Visible on website (click to hide)' : 'Hidden (click to show)'}
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-lg ${
                        item.published ? 'bg-emerald-600 text-white' : 'bg-zinc-700 text-zinc-200'
                      }`}
                    >
                      {item.published ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div className="p-4 space-y-1.5">
                  <p className="text-[11px] font-medium text-[#8C6521] dark:text-[#38BDF8]">
                    {item.category ? `${item.category} · ` : ''}{item.published ? 'Published' : 'Hidden'}
                    {item.featured ? ' · Featured' : ''}
                  </p>
                  <h3 className="font-display text-sm font-bold text-[#181411] dark:text-white truncate">
                    {item.title}
                  </h3>
                  {(item.caption || item.location) && (
                    <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA] line-clamp-2">
                      {item.caption || item.location}
                    </p>
                  )}
                </div>
              </div>

              <div className="border-t border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] p-3 space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setPendingReplaceId(item.id);
                      replaceInputRef.current?.click();
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-[#181411] dark:bg-[#168BFF] px-2.5 py-2 text-[11px] font-bold text-white"
                  >
                    <Upload className="w-3 h-3" /> Replace Photo
                  </button>
                  <button
                    type="button"
                    onClick={() => setPickerTarget(item.id)}
                    title="Pick replacement from Media Library"
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#0A0A0A] px-2.5 py-2 text-[11px] font-semibold text-[#181411] dark:text-white"
                  >
                    <FolderOpen className="w-3 h-3" /> Library
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingItem(item)}
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#0A0A0A] px-2.5 py-2 text-[11px] font-semibold text-[#181411] dark:text-white"
                  >
                    <Pencil className="w-3 h-3" /> Edit / Style
                  </button>
                </div>

                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveActiveItem(item.id, -1)}
                      aria-label="Move earlier"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] disabled:opacity-35"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === activeItems.length - 1}
                      onClick={() => moveActiveItem(item.id, 1)}
                      aria-label="Move later"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] disabled:opacity-35"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateItemById(item.id, { archived: true })}
                      title="Archive card"
                      className="inline-flex items-center gap-1 rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] px-2 py-1 text-[10px] font-semibold text-[#6E5A49] dark:text-[#CBD5E1]"
                    >
                      <Archive className="w-3 h-3" /> Archive
                    </button>
                    {confirmDeleteId === item.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setDraft((p) => ({
                              ...p,
                              items: p.items.filter((x) => x.id !== item.id),
                            }));
                            setConfirmDeleteId(null);
                          }}
                          className="rounded-lg bg-red-600 px-2 py-1 text-[10px] font-bold text-white"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg border border-[#EAD8C5] px-2 py-1 text-[10px]"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        aria-label="Delete card"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* TAB 2: ARCHIVED */}
      {subTab === 'archived' && (
        <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5">
          {archivedItems.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
              No archived Real Fieldwork cards. Archived items stay preserved here so you can restore them anytime.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {archivedItems.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] overflow-hidden"
                >
                  <div className="aspect-[16/10] w-full bg-black/10 overflow-hidden">
                    <img src={item.url} alt={item.title} className="w-full h-full object-cover opacity-80" />
                  </div>
                  <div className="p-3.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#181411] dark:text-white truncate">{item.title}</p>
                      <p className="text-[10px] text-[#6E5A49] dark:text-[#A1A1AA]">{item.category}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateItemById(item.id, { archived: false, published: true })}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#181411] dark:bg-[#168BFF] px-2.5 py-1.5 text-[11px] font-bold text-white shrink-0"
                    >
                      <RotateCcw className="w-3 h-3" /> Restore
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: SECTION LAYOUT, COLORS & MOTION */}
      {subTab === 'section' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-6 space-y-4">
            <h3 className="font-display text-sm font-bold text-[#181411] dark:text-white">
              Section Heading, Grid &amp; Motion Controls
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              <label className="space-y-1">
                <span className="font-bold">Eyebrow</span>
                <input
                  value={draft.eyebrow}
                  onChange={(e) => setDraft({ ...draft, eyebrow: e.target.value })}
                  className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
                />
              </label>
              <label className="space-y-1 md:col-span-2">
                <span className="font-bold">Main Heading</span>
                <input
                  value={draft.heading}
                  onChange={(e) => setDraft({ ...draft, heading: e.target.value })}
                  className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
                />
              </label>
              <label className="space-y-1 md:col-span-3">
                <span className="font-bold">Description</span>
                <textarea
                  rows={2}
                  value={draft.description}
                  onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                  className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold">Layout Mode</span>
                <select
                  value={draft.layoutMode}
                  onChange={(e) => setDraft({ ...draft, layoutMode: e.target.value as 'editorial' | 'grid' })}
                  className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
                >
                  <option value="editorial">Editorial Showcase</option>
                  <option value="grid">Uniform Aligned Grid</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-bold">Desktop Columns (Grid)</span>
                <select
                  value={draft.columnsDesktop}
                  onChange={(e) => setDraft({ ...draft, columnsDesktop: Number(e.target.value) as 2 | 3 | 4 })}
                  className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
                >
                  <option value={2}>2 Columns</option>
                  <option value={3}>3 Columns</option>
                  <option value={4}>4 Columns</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-bold">Default Aspect Ratio</span>
                <select
                  value={draft.aspectRatio}
                  onChange={(e) => setDraft({ ...draft, aspectRatio: e.target.value as FramingAspectRatio })}
                  className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
                >
                  <option value="4/3">4:3 Standard</option>
                  <option value="16/10">16:10 Wide</option>
                  <option value="16/9">16:9 Widescreen</option>
                  <option value="3/2">3:2 Photo</option>
                  <option value="1/1">1:1 Square</option>
                  <option value="3/4">3:4 Portrait</option>
                  <option value="21/9">21:9 Cinema</option>
                  <option value="auto">Natural / Auto</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-bold">Default Image Fit</span>
                <select
                  value={draft.objectFit}
                  onChange={(e) => setDraft({ ...draft, objectFit: e.target.value as 'cover' | 'contain' })}
                  className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
                >
                  <option value="cover">Cover (Fill Frame Edge-to-Edge)</option>
                  <option value="contain">Contain (Full Uncropped)</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-bold">Caption Placement</span>
                <select
                  value={draft.captionPosition || 'below'}
                  onChange={(e) =>
                    setDraft({ ...draft, captionPosition: e.target.value as CaptionPositionMode })
                  }
                  className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
                >
                  <option value="below">Clean Card Below Photo</option>
                  <option value="overlay">Overlay Scrim on Image</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-bold">Entrance Animation</span>
                <select
                  value={draft.animationStyle}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      animationStyle: e.target.value as RealFieldworkFullConfig['animationStyle'],
                    })
                  }
                  className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
                >
                  <option value="fade-up">Fade Up</option>
                  <option value="scale-in">Scale In</option>
                  <option value="slide-in">Slide In</option>
                  <option value="none">None</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-bold tabular-nums">Card Gap: {draft.gapPx}px</span>
                <input
                  type="range"
                  min={8}
                  max={40}
                  value={draft.gapPx}
                  onChange={(e) => setDraft({ ...draft, gapPx: Number(e.target.value) })}
                  className="w-full"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold tabular-nums">Hover Zoom: {draft.hoverZoomIntensity}x</span>
                <input
                  type="range"
                  min={1}
                  max={1.15}
                  step={0.01}
                  value={draft.hoverZoomIntensity}
                  onChange={(e) => setDraft({ ...draft, hoverZoomIntensity: Number(e.target.value) })}
                  className="w-full"
                />
              </label>
              <label className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  checked={draft.showCaptions}
                  onChange={(e) => setDraft({ ...draft, showCaptions: e.target.checked })}
                />
                <span className="font-semibold">Show Descriptions</span>
              </label>
              <label className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  checked={draft.showLocations}
                  onChange={(e) => setDraft({ ...draft, showLocations: e.target.checked })}
                />
                <span className="font-semibold">Show Site Locations</span>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {(
              [
                { key: 'lightColors', title: 'Light Mode Section Colors', Icon: Sun },
                { key: 'darkColors', title: 'Dark Mode Section Colors', Icon: Moon },
              ] as const
            ).map(({ key, title, Icon }) => (
              <div
                key={key}
                className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 space-y-3"
              >
                <div className="flex items-center gap-2">
                  <Icon className="w-4 h-4 text-[#B47B1B] dark:text-[#38BDF8]" />
                  <h4 className="font-display text-sm font-bold text-[#181411] dark:text-white">{title}</h4>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  {(
                    [
                      ['background', 'Background'],
                      ['headingColor', 'Heading'],
                      ['descriptionColor', 'Description'],
                      ['eyebrowColor', 'Eyebrow'],
                      ['cardBg', 'Card Surface'],
                      ['cardBorder', 'Card Border'],
                      ['accentColor', 'Accent'],
                    ] as const
                  ).map(([field, label]) => (
                    <label key={field} className="flex items-center justify-between gap-2 rounded-xl border border-[#EAD8C5] dark:border-[#242424] px-3 py-2">
                      <span className="font-medium truncate">{label}</span>
                      <input
                        type="color"
                        value={draft[key][field]}
                        onChange={(e) => updateColorToken(key, field, e.target.value)}
                        className="h-6 w-9 cursor-pointer rounded border-0 bg-transparent"
                      />
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: LIVE PREVIEW */}
      {subTab === 'preview' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] px-4 py-3">
            <p className="text-xs font-bold text-[#181411] dark:text-white">
              Draft Live Preview (Inspecting unsaved &amp; draft cards)
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewViewport('desktop')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                  previewViewport === 'desktop' ? 'bg-[#181411] dark:bg-[#168BFF] text-white' : 'border border-[#EAD8C5] dark:border-[#242424]'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" /> Desktop
              </button>
              <button
                type="button"
                onClick={() => setPreviewViewport('mobile')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                  previewViewport === 'mobile' ? 'bg-[#181411] dark:bg-[#168BFF] text-white' : 'border border-[#EAD8C5] dark:border-[#242424]'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" /> Mobile
              </button>
              <button
                type="button"
                onClick={() => setPreviewTheme((t) => (t === 'light' ? 'dark' : 'light'))}
                className="inline-flex items-center gap-1 rounded-lg border border-[#EAD8C5] dark:border-[#242424] px-2.5 py-1.5 text-xs font-semibold"
              >
                {previewTheme === 'light' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                {previewTheme === 'light' ? 'Light' : 'Dark'}
              </button>
            </div>
          </div>
          <div
            className={`mx-auto rounded-2xl border border-[#EAD8C5] dark:border-[#242424] overflow-hidden ${
              previewViewport === 'mobile' ? 'max-w-[400px]' : 'w-full'
            } ${previewTheme === 'dark' ? 'dark' : ''}`}
          >
            <RealFieldworkSection previewFullConfig={draft} previewThemeMode={previewTheme} />
          </div>
        </div>
      )}

      {/* PER-IMAGE DETAIL + APPEARANCE DRAWER MODAL */}
      {editingItem &&
        createPortal(
          <div className="fixed inset-0 z-[10055] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
            <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between border-b border-[#EAD8C5] dark:border-[#242424] px-5 py-4">
                <h3 className="font-display text-base font-bold text-[#181411] dark:text-white">
                  Edit Card Details &amp; Individual Image Styling
                </h3>
                <button
                  type="button"
                  disabled={uploadingImage}
                  onClick={() => {
                    clearPendingInlineFile();
                    setEditingItem(null);
                  }}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#242424] disabled:opacity-40"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
                {/* Preview + Verified In-Place Replace Image Flow */}
                <input
                  ref={inlineReplaceInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f || !editingItem) return;
                    const okType =
                      ['image/jpeg', 'image/png', 'image/webp'].includes(f.type) ||
                      /\.(jpe?g|png|webp)$/i.test(f.name);
                    if (!okType) {
                      setReplaceError('Please select a JPG, JPEG, PNG, or WebP image.');
                      return;
                    }
                    if (f.size > 16 * 1024 * 1024) {
                      setReplaceError('Image exceeds 16 MB limit.');
                      return;
                    }
                    clearPendingInlineFile();
                    setPendingInlineFile({
                      itemId: editingItem.id,
                      file: f,
                      previewUrl: URL.createObjectURL(f),
                    });
                  }}
                  className="hidden"
                />

                <div className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="flex items-center gap-3">
                      <div className="space-y-1">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6E5A49] dark:text-[#94A3B8]">
                          Current
                        </p>
                        <img
                          src={editingItem.url}
                          alt={editingItem.altText || editingItem.title}
                          className="h-24 w-36 rounded-lg object-contain bg-black/5 dark:bg-black/40 border border-[#EAD8C5] dark:border-[#242424]"
                        />
                      </div>
                      {pendingInlineFile && pendingInlineFile.itemId === editingItem.id && (
                        <div className="space-y-1">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                            New Preview
                          </p>
                          <img
                            src={pendingInlineFile.previewUrl}
                            alt="New replacement preview"
                            className="h-24 w-36 rounded-lg object-contain bg-black/5 dark:bg-black/40 border-2 border-emerald-500"
                          />
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-[200px] space-y-2">
                      <p className="font-bold text-[#181411] dark:text-white">{editingItem.title}</p>
                      <div className="flex flex-wrap gap-2">
                        {pendingInlineFile && pendingInlineFile.itemId === editingItem.id ? (
                          <>
                            <button
                              type="button"
                              disabled={uploadingImage}
                              onClick={() =>
                                void commitInPlaceReplacement(
                                  pendingInlineFile.itemId,
                                  pendingInlineFile.file,
                                  clearPendingInlineFile
                                )
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3.5 py-1.5 text-[11px] font-bold text-white disabled:opacity-60"
                            >
                              {uploadingImage ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Check className="w-3.5 h-3.5" />
                              )}
                              {uploadingImage ? 'Replacing…' : 'Replace Image'}
                            </button>
                            <button
                              type="button"
                              disabled={uploadingImage}
                              onClick={clearPendingInlineFile}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] px-3 py-1.5 text-[11px] font-semibold disabled:opacity-50"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={uploadingImage}
                              onClick={() => inlineReplaceInputRef.current?.click()}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#181411] dark:bg-[#168BFF] px-3 py-1.5 text-[11px] font-bold text-white disabled:opacity-60"
                            >
                              <Upload className="w-3 h-3" /> Choose New Image
                            </button>
                            <button
                              type="button"
                              disabled={uploadingImage}
                              onClick={() => {
                                setPendingReplaceId(editingItem.id);
                                replaceInputRef.current?.click();
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] px-3 py-1.5 text-[11px] font-semibold disabled:opacity-50"
                            >
                              Crop &amp; Replace
                            </button>
                            <button
                              type="button"
                              disabled={uploadingImage}
                              onClick={() => setPickerTarget(editingItem.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] px-3 py-1.5 text-[11px] font-semibold disabled:opacity-50"
                            >
                              <FolderOpen className="w-3 h-3" /> Pick from Library
                            </button>
                          </>
                        )}
                      </div>
                      {pendingInlineFile && pendingInlineFile.itemId === editingItem.id && (
                        <p className="text-[11px] text-[#6E5A49] dark:text-[#94A3B8] truncate">
                          Selected: {pendingInlineFile.file.name} ({Math.max(1, Math.round(pendingInlineFile.file.size / 1024))} KB) — click Replace Image to save &amp; publish live immediately.
                        </p>
                      )}
                    </div>
                  </div>

                  {uploadingImage && replaceProgress !== null && (
                    <div className="space-y-1">
                      <div className="h-1.5 w-full rounded-full bg-[#EAD8C5]/70 dark:bg-[#1E2532] overflow-hidden">
                        <div
                          className="h-full bg-emerald-600 transition-all duration-200"
                          style={{ width: `${replaceProgress}%` }}
                        />
                      </div>
                      <p className="text-[11px] font-medium text-[#6E5A49] dark:text-[#94A3B8] tabular-nums">
                        Uploading &amp; publishing replacement… {replaceProgress}%
                      </p>
                    </div>
                  )}

                  {replaceError && (
                    <p className="text-[11px] font-medium text-red-600 dark:text-red-400">
                      {replaceError}
                    </p>
                  )}
                </div>

                {/* Metadata Fields */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <span className="font-bold">Card Title</span>
                    <input
                      value={editingItem.title}
                      onChange={(e) => {
                        const v = e.target.value;
                        setEditingItem({ ...editingItem, title: v });
                        updateItemById(editingItem.id, { title: v });
                      }}
                      className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-bold">Category (Optional)</span>
                    <select
                      value={editingItem.category || ''}
                      onChange={(e) => {
                        const v = e.target.value;
                        setEditingItem({ ...editingItem, category: v });
                        updateItemById(editingItem.id, { category: v });
                      }}
                      className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
                    >
                      <option value="">No category (optional)</option>
                      {GALLERY_PORTFOLIO_CATEGORIES.filter(Boolean).map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="font-bold">Location (Optional)</span>
                    <input
                      value={editingItem.location}
                      placeholder="Leave blank if none"
                      onChange={(e) => {
                        const v = e.target.value;
                        setEditingItem({ ...editingItem, location: v });
                        updateItemById(editingItem.id, { location: v });
                      }}
                      className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-bold">Date (Optional)</span>
                    <input
                      value={editingItem.date}
                      onChange={(e) => {
                        const v = e.target.value;
                        setEditingItem({ ...editingItem, date: v });
                        updateItemById(editingItem.id, { date: v });
                      }}
                      placeholder="e.g. 2026-03"
                      className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
                    />
                  </label>
                  <label className="space-y-1 sm:col-span-2">
                    <span className="font-bold">Alt Text</span>
                    <input
                      value={editingItem.altText}
                      onChange={(e) => {
                        const v = e.target.value;
                        setEditingItem({ ...editingItem, altText: v });
                        updateItemById(editingItem.id, { altText: v });
                      }}
                      className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
                    />
                  </label>
                  <label className="space-y-1 sm:col-span-2">
                    <span className="font-bold">Caption / Description</span>
                    <textarea
                      rows={2}
                      value={editingItem.caption}
                      onChange={(e) => {
                        const v = e.target.value;
                        setEditingItem({ ...editingItem, caption: v });
                        updateItemById(editingItem.id, { caption: v });
                      }}
                      className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
                    />
                  </label>
                </div>

                {/* Per-Image Style Settings */}
                <div className="border-t border-[#EAD8C5] dark:border-[#242424] pt-4 space-y-3">
                  <p className="font-display text-sm font-bold text-[#181411] dark:text-white">
                    Per-Image Appearance Controls
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <label className="space-y-1">
                      <span className="font-semibold tabular-nums">Width: {editingItem.style?.widthPct ?? 100}%</span>
                      <input
                        type="range"
                        min={50}
                        max={100}
                        value={editingItem.style?.widthPct ?? 100}
                        onChange={(e) => updateItemStyle(editingItem.id, { widthPct: Number(e.target.value) })}
                        className="w-full"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-semibold tabular-nums">
                        Height: {editingItem.style?.heightPx ? `${editingItem.style.heightPx}px` : 'Auto'}
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={560}
                        step={20}
                        value={editingItem.style?.heightPx ?? 0}
                        onChange={(e) => updateItemStyle(editingItem.id, { heightPx: Number(e.target.value) })}
                        className="w-full"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-semibold tabular-nums">
                        Corner Radius: {editingItem.style?.borderRadiusPx ?? 16}px
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={32}
                        value={editingItem.style?.borderRadiusPx ?? 16}
                        onChange={(e) =>
                          updateItemStyle(editingItem.id, { borderRadiusPx: Number(e.target.value) })
                        }
                        className="w-full"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-semibold">Aspect Ratio</span>
                      <select
                        value={editingItem.style?.aspectRatio || 'auto'}
                        onChange={(e) =>
                          updateItemStyle(editingItem.id, {
                            aspectRatio: e.target.value as PerImageStyleConfig['aspectRatio'],
                          })
                        }
                        className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-2.5 py-1.5"
                      >
                        <option value="auto">Inherit Section</option>
                        <option value="4/3">4:3 Standard</option>
                        <option value="16/10">16:10 Wide</option>
                        <option value="16/9">16:9 Widescreen</option>
                        <option value="3/2">3:2 Photo</option>
                        <option value="1/1">1:1 Square</option>
                        <option value="3/4">3:4 Portrait</option>
                        <option value="21/9">21:9 Cinema</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="font-semibold">Object Fit</span>
                      <select
                        value={editingItem.style?.objectFit || 'contain'}
                        onChange={(e) =>
                          updateItemStyle(editingItem.id, {
                            objectFit: e.target.value as 'cover' | 'contain',
                          })
                        }
                        className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-2.5 py-1.5"
                      >
                        <option value="contain">Contain (Full Image)</option>
                        <option value="cover">Cover (Fill Frame)</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="font-semibold">Caption Placement</span>
                      <select
                        value={editingItem.style?.captionPosition || ''}
                        onChange={(e) =>
                          updateItemStyle(editingItem.id, {
                            captionPosition: (e.target.value || undefined) as CaptionPositionMode | undefined,
                          })
                        }
                        className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-2.5 py-1.5"
                      >
                        <option value="">Inherit Section</option>
                        <option value="below">Below Image</option>
                        <option value="overlay">Overlay on Image</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="font-semibold">Focal Point</span>
                      <select
                        value={editingItem.focalPosition || 'center'}
                        onChange={(e) => {
                          const v = e.target.value;
                          setEditingItem({ ...editingItem, focalPosition: v });
                          updateItemById(editingItem.id, { focalPosition: v });
                        }}
                        className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-2.5 py-1.5"
                      >
                        <option value="center">Center</option>
                        <option value="top">Top</option>
                        <option value="bottom">Bottom</option>
                        <option value="left">Left</option>
                        <option value="right">Right</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="font-semibold">Alignment</span>
                      <select
                        value={editingItem.style?.alignment || 'center'}
                        onChange={(e) =>
                          updateItemStyle(editingItem.id, {
                            alignment: e.target.value as 'left' | 'center' | 'right',
                          })
                        }
                        className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-2.5 py-1.5"
                      >
                        <option value="left">Left</option>
                        <option value="center">Center</option>
                        <option value="right">Right</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="font-semibold tabular-nums">Padding: {editingItem.style?.paddingPx ?? 0}px</span>
                      <input
                        type="range"
                        min={0}
                        max={24}
                        value={editingItem.style?.paddingPx ?? 0}
                        onChange={(e) => updateItemStyle(editingItem.id, { paddingPx: Number(e.target.value) })}
                        className="w-full"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-semibold tabular-nums">
                        Zoom: {(editingItem.style?.zoomIntensity ?? 1.03).toFixed(2)}x
                      </span>
                      <input
                        type="range"
                        min={1}
                        max={1.15}
                        step={0.01}
                        value={editingItem.style?.zoomIntensity ?? 1.03}
                        onChange={(e) =>
                          updateItemStyle(editingItem.id, { zoomIntensity: Number(e.target.value) })
                        }
                        className="w-full"
                      />
                    </label>
                  </div>
                  <label className="inline-flex items-center gap-2 pt-1">
                    <input
                      type="checkbox"
                      checked={editingItem.style?.showCaption ?? true}
                      onChange={(e) => updateItemStyle(editingItem.id, { showCaption: e.target.checked })}
                    />
                    <span className="font-semibold">Show caption &amp; details for this card</span>
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#EAD8C5] dark:border-[#242424] px-5 py-3.5">
                <button
                  type="button"
                  disabled={uploadingImage}
                  onClick={() => {
                    clearPendingInlineFile();
                    setEditingItem(null);
                  }}
                  className="rounded-xl bg-[#181411] dark:bg-[#168BFF] px-4 py-2 text-xs font-bold text-white disabled:opacity-60"
                >
                  Done Editing Card
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      <ImageEditorModal
        open={Boolean(cropTarget)}
        file={cropTarget?.file || null}
        title={cropTarget?.mode === 'replace' ? 'Crop & Optimize Replacement Image' : 'Crop & Optimize New Fieldwork Image'}
        onCancel={() => setCropTarget(null)}
        onConfirm={(res) => void handleCropConfirm(res)}
      />

      <MediaPickerModal
        open={Boolean(pickerTarget)}
        title="Choose Image for Real Fieldwork"
        defaultSection="field_operations"
        onClose={() => setPickerTarget(null)}
        onSelect={(asset) => void handlePickerSelect(asset)}
      />

      <RevisionHistoryModal
        open={historyOpen}
        moduleKey="fieldwork"
        title="Real Fieldwork Revision History"
        onClose={() => setHistoryOpen(false)}
        onRestored={() => void loadConfig()}
      />
    </div>
  );
};
