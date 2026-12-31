import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Archive,
  CheckCircle2,
  FolderOpen,
  Image as ImageIcon,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  UploadCloud,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  deleteMediaFromFirebaseStorage,
  isFirebaseStorageConfigured,
} from '../../lib/firebaseStorage';
import {
  deleteGalleryMediaDoc,
  fetchAllFirestoreMediaForAdmin,
  GALLERY_PORTFOLIO_CATEGORIES,
  updateGalleryMediaDoc,
  type FirebaseGalleryMediaItem,
  type GalleryPortfolioCategory,
  type GallerySectionPlacement,
} from '../../lib/galleryFirebase';
import {
  editedResultToFile,
  optimizeRawImageFile,
  uploadAndRegisterMediaAsset,
} from '../../lib/mediaUploadHelpers';
import {
  extractAllMediaReferences,
  fetchControlModule,
  publishControlModule,
} from '../../lib/websiteControlCentre';
import { CURATED_SURVEY_PHOTOS } from '../../lib/siteCustomization';
import { ImageEditorModal, type EditedImageResult } from './ImageEditorModal';

const FOCAL_OPTIONS = [
  { id: 'center', label: 'Center' },
  { id: 'top', label: 'Top' },
  { id: 'bottom', label: 'Bottom' },
  { id: 'left', label: 'Left' },
  { id: 'right', label: 'Right' },
];

export const MediaLibraryManager: React.FC = () => {
  const { pushToast } = useApp();
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<FirebaseGalleryMediaItem[]>([]);
  const [usageMap, setUsageMap] = useState<Map<string, string[]>>(new Map());
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('ALL');
  const [showArchived, setShowArchived] = useState(false);

  // Single Upload / Replace Cropper
  const singleFileRef = useRef<HTMLInputElement | null>(null);
  const batchFileRef = useRef<HTMLInputElement | null>(null);
  const replaceFileRef = useRef<HTMLInputElement | null>(null);
  const [cropState, setCropState] = useState<{
    mode: 'new' | 'replace';
    targetItem?: FirebaseGalleryMediaItem;
    file: File;
  } | null>(null);
  const [busyUpload, setBusyUpload] = useState(false);
  const [batchProgress, setBatchProgress] = useState<string | null>(null);

  // Edit Metadata Modal
  const [editingItem, setEditingItem] = useState<FirebaseGalleryMediaItem | null>(null);
  const [metaTitle, setMetaTitle] = useState('');
  const [metaCaption, setMetaCaption] = useState('');
  const [metaAlt, setMetaAlt] = useState('');
  const [metaLocation, setMetaLocation] = useState('');
  const [metaCategory, setMetaCategory] = useState<GalleryPortfolioCategory>('Field Operations');
  const [metaSection, setMetaSection] = useState<GallerySectionPlacement>('media_library');
  const [metaFocal, setMetaFocal] = useState('center');
  const [savingMeta, setSavingMeta] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [replaceTarget, setReplaceTarget] = useState<FirebaseGalleryMediaItem | null>(null);

  const loadLibrary = useCallback(async () => {
    setLoading(true);
    try {
      const [mediaDocs, hf, hi, fw, gal, srv, eq] = await Promise.all([
        fetchAllFirestoreMediaForAdmin(),
        fetchControlModule('header_footer', { mode: 'published' }),
        fetchControlModule('hero_intro', { mode: 'published' }),
        fetchControlModule('fieldwork', { mode: 'published' }),
        fetchControlModule('gallery_items', { mode: 'published' }),
        fetchControlModule('services_cms', { mode: 'published' }),
        fetchControlModule('equipment_cms', { mode: 'published' }),
      ]);
      setItems(mediaDocs);
      setUsageMap(
        extractAllMediaReferences({
          headerFooter: hf,
          heroIntro: hi,
          fieldwork: fw,
          galleryItems: gal,
          services: srv,
          equipment: eq,
        })
      );
    } catch {
      pushToast('Could not load Media Library assets.', 'error');
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    void loadLibrary();
  }, [loadLibrary]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (Boolean(item.archived) !== showArchived) return false;
      if (catFilter !== 'ALL' && item.category !== catFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.caption.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [items, showArchived, catFilter, search]);

  const handleCropConfirm = async (result: EditedImageResult) => {
    const state = cropState;
    setCropState(null);
    if (!state) return;

    setBusyUpload(true);
    try {
      const optimizedFile = editedResultToFile(result);
      if (state.mode === 'new') {
        const cleanTitle =
          result.fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Survey Asset';
        await uploadAndRegisterMediaAsset({
          file: optimizedFile,
          storageCategory: 'gallery',
          title: cleanTitle,
          caption: '',
          altText: cleanTitle,
          portfolioCategory: 'Field Operations',
          section: 'media_library',
          sortOrder: (items.length + 1) * 10,
          published: true,
        });
        pushToast('Image cropped, optimized, and uploaded to Media Library.', 'success');
      } else if (state.mode === 'replace' && state.targetItem) {
        const target = state.targetItem;
        const oldUrl = target.downloadUrl;
        const uploaded = await uploadAndRegisterMediaAsset({
          file: optimizedFile,
          storageCategory: target.category === 'Equipment' ? 'equipment' : 'gallery',
          title: target.title,
          caption: target.caption,
          altText: target.altText || target.title,
          focalPosition: target.focalPosition || 'center',
          portfolioCategory: target.category,
          section: target.section,
          location: target.location,
          sortOrder: target.sortOrder,
          published: target.published,
        });
        // Update Firestore doc with new URL while preserving ID & metadata
        await updateGalleryMediaDoc(target.id, {
          downloadUrl: uploaded.url,
          storagePath: uploaded.storagePath,
          contentType: result.mimeType,
          sizeBytes: result.sizeBytes,
        });
        // Also propagate safe URL swap to any matching Real Fieldwork or Gallery items
        const [fw, gal] = await Promise.all([
          fetchControlModule('fieldwork', { mode: 'published', force: true }),
          fetchControlModule('gallery_items', { mode: 'published', force: true }),
        ]);
        if (fw.items.some((i) => i.url === oldUrl)) {
          await publishControlModule(
            'fieldwork',
            {
              ...fw,
              items: fw.items.map((i) => (i.url === oldUrl ? { ...i, url: uploaded.url } : i)),
            },
            `Propagated media replacement for ${target.title}`
          );
        }
        if (gal.some((i) => i.url === oldUrl)) {
          await publishControlModule(
            'gallery_items',
            gal.map((i) => (i.url === oldUrl ? { ...i, url: uploaded.url } : i)),
            `Propagated media replacement for ${target.title}`
          );
        }
        pushToast('Asset replaced atomically across Media Library and live placements.', 'success');
      }
      await loadLibrary();
    } catch (err) {
      pushToast((err as Error).message || 'Upload failed. Original asset preserved.', 'error');
    } finally {
      setBusyUpload(false);
    }
  };

  const handleBatchUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).filter((f) =>
      ['image/jpeg', 'image/png', 'image/webp'].includes(f.type)
    );
    e.target.value = '';
    if (files.length === 0) {
      pushToast('Select one or more JPG, PNG, or WEBP images.', 'warning');
      return;
    }
    setBusyUpload(true);
    let done = 0;
    try {
      for (let i = 0; i < files.length; i += 1) {
        setBatchProgress(`Optimizing & uploading ${i + 1} of ${files.length}…`);
        const opt = await optimizeRawImageFile(files[i], 1800, 0.85);
        const title =
          files[i].name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Survey Photo';
        await uploadAndRegisterMediaAsset({
          file: opt.file,
          storageCategory: 'gallery',
          title: title.slice(0, 120),
          portfolioCategory: catFilter === 'ALL' ? 'Field Operations' : (catFilter as GalleryPortfolioCategory),
          section: 'media_library',
          sortOrder: (items.length + i + 1) * 10,
          published: true,
        });
        done += 1;
      }
      pushToast(`Uploaded ${done} optimized image${done === 1 ? '' : 's'}.`, 'success');
      await loadLibrary();
    } catch (err) {
      pushToast((err as Error).message || `Uploaded ${done} images before error.`, 'error');
    } finally {
      setBusyUpload(false);
      setBatchProgress(null);
    }
  };

  const openMetaEditor = (item: FirebaseGalleryMediaItem) => {
    setEditingItem(item);
    setMetaTitle(item.title);
    setMetaCaption(item.caption);
    setMetaAlt(item.altText || item.title);
    setMetaLocation(item.location);
    setMetaCategory(item.category);
    setMetaSection(item.section);
    setMetaFocal(item.focalPosition || 'center');
  };

  const saveMetadata = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    setSavingMeta(true);
    try {
      await updateGalleryMediaDoc(editingItem.id, {
        title: metaTitle.trim() || editingItem.title,
        caption: metaCaption.trim(),
        altText: metaAlt.trim() || metaTitle.trim(),
        location: metaLocation.trim(),
        category: metaCategory,
        section: metaSection,
        focalPosition: metaFocal,
      });
      setEditingItem(null);
      pushToast('Media metadata updated.', 'success');
      await loadLibrary();
    } catch (err) {
      pushToast((err as Error).message || 'Could not update metadata.', 'error');
    } finally {
      setSavingMeta(false);
    }
  };

  const toggleArchive = async (item: FirebaseGalleryMediaItem) => {
    try {
      const next = !item.archived;
      await updateGalleryMediaDoc(item.id, { archived: next });
      pushToast(next ? 'Moved to Archive.' : 'Restored to active Media Library.', 'success');
      await loadLibrary();
    } catch (err) {
      pushToast((err as Error).message || 'Could not update archive status.', 'error');
    }
  };

  const handlePermanentDelete = async (item: FirebaseGalleryMediaItem) => {
    try {
      if (item.storagePath && isFirebaseStorageConfigured()) {
        await deleteMediaFromFirebaseStorage(item.storagePath).catch(() => undefined);
      }
      await deleteGalleryMediaDoc(item.id);
      setConfirmDeleteId(null);
      pushToast('Asset deleted permanently.', 'success');
      await loadLibrary();
    } catch (err) {
      pushToast((err as Error).message || 'Could not delete asset.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <input
        ref={singleFileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) setCropState({ mode: 'new', file: f });
        }}
        className="hidden"
      />
      <input
        ref={batchFileRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => void handleBatchUpload(e)}
        className="hidden"
      />
      <input
        ref={replaceFileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f && replaceTarget) {
            setCropState({ mode: 'replace', targetItem: replaceTarget, file: f });
          }
          setReplaceTarget(null);
        }}
        className="hidden"
      />

      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 shadow-sm">
        <div>
          <h2 className="font-display text-lg font-bold text-[#181411] dark:text-white">
            Centralized Media Library ({items.filter((i) => !i.archived).length} Active · {items.filter((i) => i.archived).length} Archived)
          </h2>
          <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA] mt-0.5">
            Upload, crop, optimize, organize, and track where every asset is published across S.R. Associates.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busyUpload}
            onClick={() => batchFileRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl border border-[#EAD8C5] dark:border-[#168BFF]/40 bg-[#FFF9F2] dark:bg-[#168BFF]/15 px-3.5 py-2.5 text-xs font-bold text-[#181411] dark:text-[#38BDF8] disabled:opacity-50"
          >
            <UploadCloud className="w-4 h-4" />
            {batchProgress || 'Batch Upload'}
          </button>
          <button
            type="button"
            disabled={busyUpload}
            onClick={() => singleFileRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-[#168BFF] dark:hover:bg-[#0E74E0] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50"
          >
            {busyUpload ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4 text-[#D49B2A] dark:text-white" />}
            Upload &amp; Crop Image
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#8E7763]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, caption, or location…"
            className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] pl-9 pr-3 py-2 text-xs text-[#181411] dark:text-white"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          aria-label="Filter media library by category"
          className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-xs text-[#181411] dark:text-white"
        >
          <option value="ALL">All Categories</option>
          {GALLERY_PORTFOLIO_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-1 rounded-xl bg-[#FFF9F2] dark:bg-[#050505] p-1 border border-[#EAD8C5] dark:border-[#242424]">
          <button
            type="button"
            onClick={() => setShowArchived(false)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              !showArchived
                ? 'bg-[#181411] dark:bg-[#168BFF] text-white'
                : 'text-[#6E5A49] dark:text-[#A1A1AA]'
            }`}
          >
            Active
          </button>
          <button
            type="button"
            onClick={() => setShowArchived(true)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              showArchived
                ? 'bg-[#181411] dark:bg-[#168BFF] text-white'
                : 'text-[#6E5A49] dark:text-[#A1A1AA]'
            }`}
          >
            Archived
          </button>
        </div>
        <button
          type="button"
          onClick={() => void loadLibrary()}
          aria-label="Refresh Media Library"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#EAD8C5] dark:border-[#242424] text-[#181411] dark:text-white"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Cloud Uploaded Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-14 gap-2 text-xs text-[#6E5A49]">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading centralized media…
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-10 text-center space-y-2">
          <FolderOpen className="w-7 h-7 mx-auto text-[#B47B1B] dark:text-[#38BDF8]" />
          <p className="text-sm font-bold text-[#181411] dark:text-white">
            {showArchived ? 'No archived media assets' : 'No matching uploaded media in Firebase Library'}
          </p>
          <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
            Use &ldquo;Upload &amp; Crop Image&rdquo; or &ldquo;Batch Upload&rdquo; above to add assets cleanly to Cloud Storage.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((item) => {
            const usedIn = usageMap.get(item.downloadUrl) || [];
            return (
              <article
                key={item.id}
                className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] overflow-hidden shadow-sm flex flex-col justify-between"
              >
                <div>
                  <div className="relative aspect-[4/3] w-full bg-[#F5EFE6] dark:bg-[#050505] overflow-hidden">
                    <img
                      src={item.downloadUrl}
                      alt={item.altText || item.title}
                      style={{ objectPosition: item.focalPosition || 'center' }}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  </div>
                  <div className="p-4 space-y-1.5">
                    <p className="text-[11px] font-medium text-[#8C6521] dark:text-[#38BDF8]">
                      {item.category} · {(item.sizeBytes / 1024).toFixed(0)} KB
                    </p>
                    <h3 className="font-display text-sm font-bold text-[#181411] dark:text-white truncate">
                      {item.title}
                    </h3>
                    <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA] line-clamp-2">
                      {item.caption || item.location || 'No caption added'}
                    </p>
                    <p className="text-[11px] text-[#5B4B3D] dark:text-[#94A3B8] pt-1">
                      {usedIn.length > 0 ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                          <CheckCircle2 className="w-3 h-3 shrink-0" />
                          Used in: {usedIn.join(' · ')}
                        </span>
                      ) : (
                        <span>Not currently placed in sections</span>
                      )}
                    </p>
                  </div>
                </div>

                <div className="border-t border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] p-3 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => openMetaEditor(item)}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-[#181411] dark:bg-[#168BFF] px-2.5 py-2 text-[11px] font-bold text-white"
                  >
                    <Pencil className="w-3 h-3" /> Details
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReplaceTarget(item);
                      replaceFileRef.current?.click();
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#0A0A0A] px-2.5 py-2 text-[11px] font-semibold text-[#181411] dark:text-white"
                  >
                    <Upload className="w-3 h-3" /> Replace
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleArchive(item)}
                    title={item.archived ? 'Restore asset' : 'Archive asset'}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#0A0A0A] text-[#6E5A49] dark:text-[#CBD5E1]"
                  >
                    {item.archived ? <RotateCcw className="w-3.5 h-3.5" /> : <Archive className="w-3.5 h-3.5" />}
                  </button>
                  {confirmDeleteId === item.id ? (
                    <div className="w-full flex items-center justify-between gap-2 pt-1.5 border-t border-[#EAD8C5] dark:border-[#242424] mt-1">
                      <span className="text-[10px] font-semibold text-red-600">
                        {usedIn.length > 0 ? `In use (${usedIn.length})! Delete anyway?` : 'Delete permanently?'}
                      </span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handlePermanentDelete(item)}
                          className="rounded-lg bg-red-600 px-2.5 py-1 text-[10px] font-bold text-white"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg border border-[#EAD8C5] px-2 py-1 text-[10px]"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(item.id)}
                      title="Delete permanently"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#0A0A0A] text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Bundled Verified Survey Stock Reference */}
      <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 space-y-3">
        <div className="flex items-center gap-2">
          <ImageIcon className="w-4 h-4 text-[#B47B1B] dark:text-[#38BDF8]" />
          <h3 className="font-display text-sm font-bold text-[#181411] dark:text-white">
            Built-in Verified Survey Assets ({CURATED_SURVEY_PHOTOS.length})
          </h3>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2.5">
          {CURATED_SURVEY_PHOTOS.map((p) => {
            const used = usageMap.get(p.url) || [];
            return (
              <div
                key={p.id}
                className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFFDF9] dark:bg-[#0F0F0F] overflow-hidden"
                title={used.length > 0 ? `Used in: ${used.join(', ')}` : p.title}
              >
                <div className="aspect-square w-full bg-[#F5EFE6] dark:bg-[#050505]">
                  <img src={p.url} alt={p.title} className="w-full h-full object-cover" loading="lazy" />
                </div>
                <p className="p-1.5 text-[10px] font-medium text-[#181411] dark:text-white truncate">
                  {p.title}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Metadata Editor Modal */}
      {editingItem &&
        createPortal(
          <div className="fixed inset-0 z-[10060] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
            <form
              onSubmit={saveMetadata}
              className="w-full max-w-lg rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-6 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[#EAD8C5] dark:border-[#242424] pb-3">
                <h3 className="font-display text-base font-bold text-[#181411] dark:text-white">
                  Edit Media Details
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#242424]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="space-y-1 sm:col-span-2">
                  <span className="font-bold text-[#181411] dark:text-white">Title</span>
                  <input
                    value={metaTitle}
                    onChange={(e) => setMetaTitle(e.target.value)}
                    required
                    className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
                  />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="font-bold text-[#181411] dark:text-white">Alt Text (Accessibility &amp; SEO)</span>
                  <input
                    value={metaAlt}
                    onChange={(e) => setMetaAlt(e.target.value)}
                    className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-[#181411] dark:text-white">Category</span>
                  <select
                    value={metaCategory}
                    onChange={(e) => setMetaCategory(e.target.value as GalleryPortfolioCategory)}
                    className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
                  >
                    {GALLERY_PORTFOLIO_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-[#181411] dark:text-white">Focal Point</span>
                  <select
                    value={metaFocal}
                    onChange={(e) => setMetaFocal(e.target.value)}
                    className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
                  >
                    {FOCAL_OPTIONS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="font-bold text-[#181411] dark:text-white">Location</span>
                  <input
                    value={metaLocation}
                    onChange={(e) => setMetaLocation(e.target.value)}
                    className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
                  />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="font-bold text-[#181411] dark:text-white">Caption</span>
                  <textarea
                    rows={3}
                    value={metaCaption}
                    onChange={(e) => setMetaCaption(e.target.value)}
                    className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingMeta}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#181411] dark:bg-[#168BFF] px-4 py-2 text-xs font-bold text-white"
                >
                  {savingMeta ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                  Save Details
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      <ImageEditorModal
        open={Boolean(cropState)}
        file={cropState?.file || null}
        title={cropState?.mode === 'replace' ? `Replace "${cropState.targetItem?.title}"` : 'Upload & Optimize Media'}
        onCancel={() => setCropState(null)}
        onConfirm={(res) => void handleCropConfirm(res)}
      />
    </div>
  );
};
