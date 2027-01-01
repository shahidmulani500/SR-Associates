import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Film,
  FolderOpen,
  GripVertical,
  Image as ImageIcon,
  Loader2,
  MapPin,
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
  batchUpdateGallerySortOrder,
  deleteGalleryMediaDoc,
  fetchAllFirestoreMediaForAdmin,
  GALLERY_PORTFOLIO_CATEGORIES,
  isVideoContentType,
  updateGalleryMediaDoc,
  type FirebaseGalleryMediaItem,
  type GallerySectionPlacement,
} from '../../lib/galleryFirebase';
import {
  editedResultToFile,
  isVideoFile,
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

const ACCEPTED_MEDIA =
  'image/jpeg,image/jpg,image/png,image/webp,video/mp4,video/webm';

interface StagedMediaItem {
  tempId: string;
  file: File;
  previewUrl: string;
  isVideo: boolean;
  title: string;
  caption: string;
  location: string;
  category: string;
  section: GallerySectionPlacement;
}

export const MediaLibraryManager: React.FC = () => {
  const { pushToast } = useApp();
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<FirebaseGalleryMediaItem[]>([]);
  const [usageMap, setUsageMap] = useState<Map<string, string[]>>(new Map());
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('ALL');
  const [mediaKindFilter, setMediaKindFilter] = useState<'ALL' | 'IMAGE' | 'VIDEO'>('ALL');
  const [showArchived, setShowArchived] = useState(false);

  // Drag-and-drop sorting
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [savingOrder, setSavingOrder] = useState(false);

  // Upload / Replace refs
  const singleFileRef = useRef<HTMLInputElement | null>(null);
  const batchFileRef = useRef<HTMLInputElement | null>(null);
  const replaceFileRef = useRef<HTMLInputElement | null>(null);
  const [cropState, setCropState] = useState<{
    mode: 'new' | 'replace';
    targetItem?: FirebaseGalleryMediaItem;
    file: File;
  } | null>(null);
  const [stagedQueue, setStagedQueue] = useState<StagedMediaItem[]>([]);
  const [busyUpload, setBusyUpload] = useState(false);
  const [batchProgress, setBatchProgress] = useState<string | null>(null);

  // Edit Metadata Modal
  const [editingItem, setEditingItem] = useState<FirebaseGalleryMediaItem | null>(null);
  const [metaTitle, setMetaTitle] = useState('');
  const [metaCaption, setMetaCaption] = useState('');
  const [metaAlt, setMetaAlt] = useState('');
  const [metaLocation, setMetaLocation] = useState('');
  const [metaCategory, setMetaCategory] = useState<string>('');
  const [metaSection, setMetaSection] = useState<GallerySectionPlacement>('gallery');
  const [metaFocal, setMetaFocal] = useState('center');
  const [savingMeta, setSavingMeta] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [replaceTarget, setReplaceTarget] = useState<FirebaseGalleryMediaItem | null>(null);

  // Clean up object URLs on unmount
  useEffect(() => {
    return () => {
      stagedQueue.forEach((s) => URL.revokeObjectURL(s.previewUrl));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
      const vid = isVideoContentType(item.contentType, item.downloadUrl);
      if (mediaKindFilter === 'IMAGE' && vid) return false;
      if (mediaKindFilter === 'VIDEO' && !vid) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.caption.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [items, showArchived, catFilter, mediaKindFilter, search]);

  const canReorder = !showArchived && catFilter === 'ALL' && mediaKindFilter === 'ALL' && !search.trim();

  const persistOrder = useCallback(
    async (nextActive: FirebaseGalleryMediaItem[]) => {
      const updatedMap = new Map(nextActive.map((item, idx) => [item.id, (idx + 1) * 10]));
      setItems((prev) =>
        prev
          .map((item) =>
            updatedMap.has(item.id) ? { ...item, sortOrder: updatedMap.get(item.id)! } : item
          )
          .sort((a, b) => a.sortOrder - b.sortOrder)
      );
      setSavingOrder(true);
      try {
        await batchUpdateGallerySortOrder(nextActive.map((i) => i.id));
        pushToast('Custom gallery order saved.', 'success');
      } catch (err) {
        pushToast((err as Error).message || 'Could not save new order.', 'error');
        await loadLibrary();
      } finally {
        setSavingOrder(false);
      }
    },
    [pushToast, loadLibrary]
  );

  const handleDropReorder = useCallback(
    (targetId: string) => {
      if (!dragId || dragId === targetId || !canReorder) {
        setDragId(null);
        setDragOverId(null);
        return;
      }
      const fromIdx = filtered.findIndex((i) => i.id === dragId);
      const toIdx = filtered.findIndex((i) => i.id === targetId);
      setDragId(null);
      setDragOverId(null);
      if (fromIdx < 0 || toIdx < 0) return;
      const reordered = [...filtered];
      const [moved] = reordered.splice(fromIdx, 1);
      reordered.splice(toIdx, 0, moved);
      void persistOrder(reordered);
    },
    [dragId, canReorder, filtered, persistOrder]
  );

  const handleStepMove = useCallback(
    (index: number, delta: -1 | 1) => {
      const targetIdx = index + delta;
      if (targetIdx < 0 || targetIdx >= filtered.length || !canReorder) return;
      const reordered = [...filtered];
      const [moved] = reordered.splice(index, 1);
      reordered.splice(targetIdx, 0, moved);
      void persistOrder(reordered);
    },
    [filtered, canReorder, persistOrder]
  );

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
          portfolioCategory: '',
          section: 'gallery',
          sortOrder: (items.length + 1) * 10,
          published: true,
        });
        pushToast('Image cropped, optimized, and published to Gallery.', 'success');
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
        await updateGalleryMediaDoc(target.id, {
          downloadUrl: uploaded.url,
          storagePath: uploaded.storagePath,
          contentType: result.mimeType,
          sizeBytes: result.sizeBytes,
        });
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
        pushToast('Asset replaced across Media Library and live placements.', 'success');
      }
      await loadLibrary();
    } catch (err) {
      pushToast((err as Error).message || 'Upload failed. Original asset preserved.', 'error');
    } finally {
      setBusyUpload(false);
    }
  };

  const replaceWithVideoFile = async (target: FirebaseGalleryMediaItem, file: File) => {
    setBusyUpload(true);
    try {
      const uploaded = await uploadAndRegisterMediaAsset({
        file,
        storageCategory: 'gallery',
        title: target.title,
        caption: target.caption,
        altText: target.altText || target.title,
        portfolioCategory: target.category,
        section: target.section,
        location: target.location,
        sortOrder: target.sortOrder,
        published: target.published,
      });
      await updateGalleryMediaDoc(target.id, {
        downloadUrl: uploaded.url,
        storagePath: uploaded.storagePath,
        contentType: file.type || 'video/mp4',
        sizeBytes: file.size,
      });
      pushToast('Video replaced successfully.', 'success');
      await loadLibrary();
    } catch (err) {
      pushToast((err as Error).message || 'Video replacement failed.', 'error');
    } finally {
      setBusyUpload(false);
    }
  };

  const handleStageBatchFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFiles = Array.from(e.target.files || []);
    e.target.value = '';
    const valid = rawFiles.filter((f) => {
      const okImg = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(f.type);
      const okVid = isVideoFile(f);
      return okImg || okVid;
    });
    if (valid.length === 0) {
      pushToast('Select JPG, JPEG, PNG, WEBP images or MP4/WEBM videos.', 'warning');
      return;
    }
    const defaultCat = catFilter === 'ALL' ? '' : catFilter;
    const staged: StagedMediaItem[] = valid.map((file, idx) => ({
      tempId: `${Date.now()}-${idx}-${file.name}`,
      file,
      previewUrl: URL.createObjectURL(file),
      isVideo: isVideoFile(file),
      title: file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 120) || 'Field Media',
      caption: '',
      location: '',
      category: defaultCat,
      section: 'gallery',
    }));
    setStagedQueue(staged);
  };

  const clearStagedQueue = () => {
    stagedQueue.forEach((s) => URL.revokeObjectURL(s.previewUrl));
    setStagedQueue([]);
  };

  const handlePublishStaged = async () => {
    if (stagedQueue.length === 0) return;
    setBusyUpload(true);
    let done = 0;
    try {
      for (let i = 0; i < stagedQueue.length; i += 1) {
        const entry = stagedQueue[i];
        setBatchProgress(
          `Uploading ${entry.isVideo ? 'video' : 'image'} ${i + 1} of ${stagedQueue.length}…`
        );
        const fileToUpload = entry.isVideo
          ? entry.file
          : entry.file.size > 350 * 1024
          ? (await optimizeRawImageFile(entry.file, 1600, 0.82)).file
          : entry.file;
        await uploadAndRegisterMediaAsset({
          file: fileToUpload,
          storageCategory: 'gallery',
          title: entry.title.trim() || (entry.isVideo ? 'Field Video' : 'Field Photo'),
          caption: entry.caption.trim(),
          altText: entry.title.trim() || 'S.R. Associates field media',
          location: entry.location.trim(),
          portfolioCategory: entry.category,
          section: entry.section,
          sortOrder: (items.length + i + 1) * 10,
          published: true,
        });
        done += 1;
      }
      pushToast(`Published ${done} media item${done === 1 ? '' : 's'} to Gallery.`, 'success');
      clearStagedQueue();
      await loadLibrary();
    } catch (err) {
      pushToast((err as Error).message || `Uploaded ${done} items before error.`, 'error');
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
      pushToast('Media details updated.', 'success');
      await loadLibrary();
    } catch (err) {
      pushToast((err as Error).message || 'Could not update details.', 'error');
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
        accept={ACCEPTED_MEDIA}
        onChange={handleStageBatchFiles}
        className="hidden"
      />
      <input
        ref={replaceFileRef}
        type="file"
        accept={ACCEPTED_MEDIA}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f && replaceTarget) {
            if (isVideoFile(f)) {
              void replaceWithVideoFile(replaceTarget, f);
            } else {
              setCropState({ mode: 'replace', targetItem: replaceTarget, file: f });
            }
          }
          setReplaceTarget(null);
        }}
        className="hidden"
      />

      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 shadow-sm">
        <div>
          <h2 className="font-display text-lg font-bold text-[#181411] dark:text-white">
            Gallery &amp; Video Manager ({items.filter((i) => !i.archived).length} Active · {items.filter((i) => i.archived).length} Archived)
          </h2>
          <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA] mt-0.5">
            Upload multiple photos (JPG, PNG, WEBP) or videos (MP4, WEBM), preview before publishing, and drag or use arrows to set the live gallery order.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busyUpload}
            onClick={() => batchFileRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl border border-[#EAD8C5] dark:border-[#168BFF]/40 bg-[#FFF9F2] dark:bg-[#168BFF]/15 px-3.5 py-2.5 text-xs font-bold text-[#181411] dark:text-[#38BDF8] disabled:opacity-50 whitespace-nowrap"
          >
            <UploadCloud className="w-4 h-4" />
            {batchProgress || 'Upload Images / Videos'}
          </button>
          <button
            type="button"
            disabled={busyUpload}
            onClick={() => singleFileRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-[#168BFF] dark:hover:bg-[#0E74E0] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50 whitespace-nowrap"
          >
            {busyUpload ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4 text-[#D49B2A] dark:text-white" />}
            Crop &amp; Upload Photo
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
          value={mediaKindFilter}
          onChange={(e) => setMediaKindFilter(e.target.value as 'ALL' | 'IMAGE' | 'VIDEO')}
          aria-label="Filter media type"
          className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-xs text-[#181411] dark:text-white"
        >
          <option value="ALL">All Media</option>
          <option value="IMAGE">Photos Only</option>
          <option value="VIDEO">Videos Only</option>
        </select>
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
              !showArchived ? 'bg-[#181411] dark:bg-[#168BFF] text-white' : 'text-[#6E5A49] dark:text-[#A1A1AA]'
            }`}
          >
            Active
          </button>
          <button
            type="button"
            onClick={() => setShowArchived(true)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              showArchived ? 'bg-[#181411] dark:bg-[#168BFF] text-white' : 'text-[#6E5A49] dark:text-[#A1A1AA]'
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

      {canReorder && filtered.length > 1 && (
        <div className="flex items-center justify-between gap-2 text-xs text-[#6E5A49] dark:text-[#A1A1AA] px-1">
          <span>Drag cards or tap the Up/Down arrows to reorder how items appear on the public gallery.</span>
          {savingOrder && (
            <span className="inline-flex items-center gap-1 text-[#0E7490] dark:text-[#38BDF8] font-semibold">
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving order…
            </span>
          )}
        </div>
      )}

      {/* Uploaded Media Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-14 gap-2 text-xs text-[#6E5A49]">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading media library…
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-10 text-center space-y-2">
          <FolderOpen className="w-7 h-7 mx-auto text-[#B47B1B] dark:text-[#38BDF8]" />
          <p className="text-sm font-bold text-[#181411] dark:text-white">
            {showArchived ? 'No archived media assets' : 'No matching uploaded media yet'}
          </p>
          <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
            Use &ldquo;Upload Images / Videos&rdquo; above to add photos or MP4/WEBM videos.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((item, idx) => {
            const usedIn = usageMap.get(item.downloadUrl) || [];
            const isVideo = isVideoContentType(item.contentType, item.downloadUrl);
            const isDragTarget = dragOverId === item.id && dragId !== item.id;
            return (
              <article
                key={item.id}
                draggable={canReorder}
                onDragStart={() => canReorder && setDragId(item.id)}
                onDragOver={(e) => {
                  if (!canReorder) return;
                  e.preventDefault();
                  setDragOverId(item.id);
                }}
                onDragLeave={() => setDragOverId((prev) => (prev === item.id ? null : prev))}
                onDrop={() => handleDropReorder(item.id)}
                onDragEnd={() => {
                  setDragId(null);
                  setDragOverId(null);
                }}
                className={`rounded-2xl border bg-white dark:bg-[#0A0A0A] overflow-hidden shadow-sm flex flex-col justify-between transition-all ${
                  isDragTarget
                    ? 'border-[#168BFF] ring-2 ring-[#168BFF]/40 scale-[1.01]'
                    : 'border-[#EAD8C5] dark:border-[#242424]'
                } ${dragId === item.id ? 'opacity-60' : ''}`}
              >
                <div>
                  <div className="relative aspect-[4/3] w-full bg-[#F5EFE6] dark:bg-[#050505] overflow-hidden flex items-center justify-center p-2">
                    {isVideo ? (
                      <video
                        src={item.downloadUrl}
                        controls
                        preload="metadata"
                        className="h-full w-full object-contain rounded-lg bg-black"
                      />
                    ) : (
                      <img
                        src={item.downloadUrl}
                        alt={item.altText || item.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-contain rounded-lg"
                        loading="lazy"
                      />
                    )}
                    {canReorder && (
                      <span
                        title="Drag to reorder"
                        className="absolute top-3 left-3 inline-flex h-7 w-7 cursor-grab items-center justify-center rounded-lg bg-black/65 text-white"
                      >
                        <GripVertical className="w-3.5 h-3.5" />
                      </span>
                    )}
                    {isVideo && (
                      <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-md bg-black/75 px-2 py-0.5 text-[10px] font-bold text-white">
                        <Film className="w-3 h-3" /> Video
                      </span>
                    )}
                  </div>
                  <div className="p-4 space-y-1.5">
                    <p className="text-[11px] font-medium text-[#8C6521] dark:text-[#38BDF8]">
                      {[`#${idx + 1}`, item.category?.trim(), `${(item.sizeBytes / 1024).toFixed(0)} KB`]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    <h3 className="font-display text-sm font-bold text-[#181411] dark:text-white truncate">
                      {item.title}
                    </h3>
                    {item.caption &&
                      item.caption.trim() &&
                      item.caption.trim().toLowerCase() !== item.title.trim().toLowerCase() && (
                        <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA] line-clamp-2">
                          {item.caption}
                        </p>
                      )}
                    {item.location && item.location.trim() && (
                      <p className="inline-flex items-center gap-1 text-[11px] text-[#6E5A49] dark:text-[#A1A1AA] truncate">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span className="truncate">{item.location}</span>
                      </p>
                    )}
                    {usedIn.length > 0 && (
                      <p className="text-[11px] pt-1">
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                          <CheckCircle2 className="w-3 h-3 shrink-0" />
                          Used in: {usedIn.join(' · ')}
                        </span>
                      </p>
                    )}
                  </div>
                </div>

                <div className="border-t border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] p-3 flex flex-wrap gap-1.5">
                  {canReorder && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleStepMove(idx, -1)}
                        aria-label="Move earlier"
                        className="inline-flex h-8 w-7 items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#0A0A0A] text-[#181411] dark:text-white disabled:opacity-35"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === filtered.length - 1}
                        onClick={() => handleStepMove(idx, 1)}
                        aria-label="Move later"
                        className="inline-flex h-8 w-7 items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#0A0A0A] text-[#181411] dark:text-white disabled:opacity-35"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => openMetaEditor(item)}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-[#181411] dark:bg-[#168BFF] px-2.5 py-2 text-[11px] font-bold text-white"
                  >
                    <Pencil className="w-3 h-3" /> Edit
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
                        {usedIn.length > 0 ? `In use (${usedIn.length})! Delete?` : 'Delete permanently?'}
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
            Built-in Reference Photos ({CURATED_SURVEY_PHOTOS.length})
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
                <div className="aspect-square w-full bg-[#F5EFE6] dark:bg-[#050505] p-1">
                  <img
                    src={p.url}
                    alt={p.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                    loading="lazy"
                  />
                </div>
                <p className="p-1.5 text-[10px] font-medium text-[#181411] dark:text-white truncate">
                  {p.title}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Preview-Before-Publish Modal for Multi-Image & Multi-Video Uploads */}
      {stagedQueue.length > 0 &&
        createPortal(
          <div className="fixed inset-0 z-[10065] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
            <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between border-b border-[#EAD8C5] dark:border-[#242424] px-5 py-4">
                <div>
                  <h3 className="font-display text-base font-bold text-[#181411] dark:text-white">
                    Preview Before Publishing ({stagedQueue.length})
                  </h3>
                  <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
                    Add optional titles, descriptions, and categories before publishing to your live gallery.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyUpload}
                  onClick={clearStagedQueue}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#242424]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {stagedQueue.map((entry, idx) => (
                  <div
                    key={entry.tempId}
                    className="grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-4 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] p-3"
                  >
                    <div className="aspect-[4/3] w-full rounded-lg bg-[#EFE7DB] dark:bg-[#111] overflow-hidden flex items-center justify-center">
                      {entry.isVideo ? (
                        <video
                          src={entry.previewUrl}
                          controls
                          className="h-full w-full object-contain bg-black"
                        />
                      ) : (
                        <img
                          src={entry.previewUrl}
                          alt={entry.title}
                          className="h-full w-full object-contain"
                        />
                      )}
                    </div>
                    <div className="space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#8C6521] dark:text-[#38BDF8]">
                          {entry.isVideo ? 'Video' : 'Image'} · {(entry.file.size / 1024 / 1024).toFixed(2)} MB
                        </span>
                        <button
                          type="button"
                          disabled={busyUpload}
                          onClick={() => {
                            URL.revokeObjectURL(entry.previewUrl);
                            setStagedQueue((prev) => prev.filter((s) => s.tempId !== entry.tempId));
                          }}
                          className="text-red-600 hover:underline font-semibold"
                        >
                          Remove
                        </button>
                      </div>
                      <input
                        value={entry.title}
                        onChange={(e) =>
                          setStagedQueue((prev) =>
                            prev.map((s, i) => (i === idx ? { ...s, title: e.target.value } : s))
                          )
                        }
                        placeholder="Title (optional)"
                        className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#0A0A0A] px-3 py-1.5 text-[#181411] dark:text-white"
                      />
                      <textarea
                        rows={2}
                        value={entry.caption}
                        onChange={(e) =>
                          setStagedQueue((prev) =>
                            prev.map((s, i) => (i === idx ? { ...s, caption: e.target.value } : s))
                          )
                        }
                        placeholder="Description / caption (optional)"
                        className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#0A0A0A] px-3 py-1.5 text-[#181411] dark:text-white"
                      />
                      <div className="relative">
                        <MapPin className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#8E7763]" />
                        <input
                          value={entry.location}
                          onChange={(e) =>
                            setStagedQueue((prev) =>
                              prev.map((s, i) => (i === idx ? { ...s, location: e.target.value } : s))
                            )
                          }
                          placeholder="Location (optional)"
                          aria-label="Location (optional)"
                          className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#0A0A0A] pl-7 pr-3 py-1.5 text-[#181411] dark:text-white"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={entry.category}
                          onChange={(e) =>
                            setStagedQueue((prev) =>
                              prev.map((s, i) =>
                                i === idx
                                  ? { ...s, category: e.target.value }
                                  : s
                              )
                            )
                          }
                          className="rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#0A0A0A] px-2 py-1.5 text-[#181411] dark:text-white"
                        >
                          <option value="">No category (optional)</option>
                          {GALLERY_PORTFOLIO_CATEGORIES.filter(Boolean).map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                        <select
                          value={entry.section}
                          onChange={(e) =>
                            setStagedQueue((prev) =>
                              prev.map((s, i) =>
                                i === idx
                                  ? { ...s, section: e.target.value as GallerySectionPlacement }
                                  : s
                              )
                            )
                          }
                          className="rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#0A0A0A] px-2 py-1.5 text-[#181411] dark:text-white"
                        >
                          <option value="gallery">Gallery Page</option>
                          <option value="field_operations">Fieldwork Section</option>
                          <option value="both">Both Sections</option>
                          <option value="media_library">Library Only</option>
                        </select>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-5 py-3.5">
                <span className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
                  {batchProgress || `${stagedQueue.length} item${stagedQueue.length === 1 ? '' : 's'} ready`}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busyUpload}
                    onClick={clearStagedQueue}
                    className="rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] px-4 py-2 text-xs font-semibold text-[#181411] dark:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busyUpload}
                    onClick={() => void handlePublishStaged()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#181411] dark:bg-[#168BFF] px-5 py-2 text-xs font-bold text-white disabled:opacity-50"
                  >
                    {busyUpload && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Publish All
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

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
                    className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white"
                  />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="font-bold text-[#181411] dark:text-white">Alt Text</span>
                  <input
                    value={metaAlt}
                    onChange={(e) => setMetaAlt(e.target.value)}
                    className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-[#181411] dark:text-white">Category (Optional)</span>
                  <select
                    value={metaCategory}
                    onChange={(e) => setMetaCategory(e.target.value)}
                    className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white"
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
                  <span className="font-bold text-[#181411] dark:text-white">Placement</span>
                  <select
                    value={metaSection}
                    onChange={(e) => setMetaSection(e.target.value as GallerySectionPlacement)}
                    className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white"
                  >
                    <option value="gallery">Gallery Page</option>
                    <option value="field_operations">Fieldwork Section</option>
                    <option value="both">Both Sections</option>
                    <option value="media_library">Library Only</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-[#181411] dark:text-white">Focal Point</span>
                  <select
                    value={metaFocal}
                    onChange={(e) => setMetaFocal(e.target.value)}
                    className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white"
                  >
                    {FOCAL_OPTIONS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-[#181411] dark:text-white">Location</span>
                  <input
                    value={metaLocation}
                    onChange={(e) => setMetaLocation(e.target.value)}
                    className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white"
                  />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="font-bold text-[#181411] dark:text-white">Description</span>
                  <textarea
                    rows={3}
                    value={metaCaption}
                    onChange={(e) => setMetaCaption(e.target.value)}
                    className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white"
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] px-4 py-2 text-xs font-semibold text-[#181411] dark:text-white"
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
