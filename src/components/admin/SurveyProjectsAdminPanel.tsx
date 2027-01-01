import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  Film,
  GripVertical,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  RotateCcw,
  Tags,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { optimizeRawImageFile, uploadAndRegisterMediaAsset } from '../../lib/mediaUploadHelpers';
import { AdaptiveImage } from '../ui/AdaptiveImage';
import {
  DEFAULT_PROJECT_CATEGORIES,
  fetchProjectCategories,
  saveProjectCategories,
} from '../../lib/projectCategories';
import type { PublicSurveyProject, PublicSurveyProjectImage } from '../../pages/SurveyProjectsPage';

const STATUS_OPTIONS: Array<'Completed' | 'Ongoing' | 'Planned'> = [
  'Completed',
  'Ongoing',
  'Planned',
];

export const SurveyProjectsAdminPanel: React.FC = () => {
  const { pushToast } = useApp();
  const [projects, setProjects] = useState<PublicSurveyProject[]>([]);
  const [categories, setCategories] = useState<string[]>(DEFAULT_PROJECT_CATEGORIES);
  const [showCategoriesPanel, setShowCategoriesPanel] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingCatIdx, setEditingCatIdx] = useState<number | null>(null);
  const [editingCatValue, setEditingCatValue] = useState('');
  const [savingCats, setSavingCats] = useState(false);

  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const [title, setTitle] = useState('');
  const [projectType, setProjectType] = useState(DEFAULT_PROJECT_CATEGORIES[0]);
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [projectDate, setProjectDate] = useState('');
  const [status, setStatus] = useState<'Completed' | 'Ongoing' | 'Planned'>('Completed');
  const [technicalDetails, setTechnicalDetails] = useState('');
  const [published, setPublished] = useState(true);
  const [siteImages, setSiteImages] = useState<PublicSurveyProjectImage[]>([]);
  const [videos, setVideos] = useState<PublicSurveyProjectImage[]>([]);

  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [uploadingVideos, setUploadingVideos] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [replaceIndex, setReplaceIndex] = useState<number | null>(null);

  // Drag-and-drop sorting state for BOTH projects and photos inside a project
  const [dragProjIdx, setDragProjIdx] = useState<number | null>(null);
  const [dropProjIdx, setDropProjIdx] = useState<number | null>(null);
  const [dragImgIdx, setDragImgIdx] = useState<number | null>(null);
  const [dropImgIdx, setDropImgIdx] = useState<number | null>(null);

  const addPhotoRef = useRef<HTMLInputElement | null>(null);
  const addVideoRef = useRef<HTMLInputElement | null>(null);
  const replacePhotoRef = useRef<HTMLInputElement | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [projRes, cats] = await Promise.all([
        fetch('/api/admin/survey-projects', { credentials: 'include' }),
        fetchProjectCategories(),
      ]);
      if (cats.length > 0) setCategories(cats);
      if (!projRes.ok) throw new Error('Could not load survey projects');
      const data = (await projRes.json()) as { projects?: PublicSurveyProject[] };
      setProjects(Array.isArray(data.projects) ? data.projects : []);
    } catch (err) {
      pushToast((err as Error).message || 'Failed to load survey projects.', 'error');
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const persistCategories = async (next: string[], msg: string) => {
    setSavingCats(true);
    try {
      const saved = await saveProjectCategories(next);
      setCategories(saved);
      pushToast(msg, 'success');
    } catch {
      pushToast('Could not save categories.', 'error');
    } finally {
      setSavingCats(false);
    }
  };

  const handleAddCategory = () => {
    const clean = newCategoryName.trim();
    if (!clean) return;
    if (categories.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      pushToast('Category already exists.', 'warning');
      return;
    }
    setNewCategoryName('');
    void persistCategories([...categories, clean], 'Category added.');
  };

  const handleRenameCategory = (idx: number) => {
    const clean = editingCatValue.trim();
    if (!clean) return;
    const next = categories.map((c, i) => (i === idx ? clean : c));
    setEditingCatIdx(null);
    setEditingCatValue('');
    void persistCategories(next, 'Category renamed.');
  };

  const handleDeleteCategory = (idx: number) => {
    if (categories.length <= 1) {
      pushToast('At least one category must remain.', 'warning');
      return;
    }
    const next = categories.filter((_, i) => i !== idx);
    void persistCategories(next, 'Category removed.');
  };

  const openCreate = () => {
    setEditingId(null);
    setTitle('');
    setProjectType(categories[0] || DEFAULT_PROJECT_CATEGORIES[0]);
    setLocation('');
    setDescription('');
    setProjectDate('');
    setStatus('Completed');
    setTechnicalDetails('');
    setPublished(true);
    setSiteImages([]);
    setVideos([]);
    setPreviewMode(false);
    setModalOpen(true);
  };

  const openEdit = (p: PublicSurveyProject) => {
    setEditingId(p.id);
    setTitle(p.title);
    setProjectType(p.projectType || categories[0] || DEFAULT_PROJECT_CATEGORIES[0]);
    setLocation(p.location || '');
    setDescription(p.description || '');
    setProjectDate(p.projectDate || '');
    setStatus(p.status || 'Completed');
    setTechnicalDetails(p.technicalDetails || '');
    setPublished(p.published);
    setSiteImages(Array.isArray(p.siteImages) ? [...p.siteImages] : []);
    setVideos(Array.isArray(p.videos) ? [...p.videos] : []);
    setPreviewMode(false);
    setModalOpen(true);
  };

  const handleUploadSitePhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).filter((f) =>
      ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(f.type)
    );
    e.target.value = '';
    if (!files.length) return;
    setUploadingPhotos(true);
    try {
      const added: PublicSurveyProjectImage[] = [];
      for (const file of files) {
        const opt = await optimizeRawImageFile(file, 1600, 0.85);
        const uploaded = await uploadAndRegisterMediaAsset({
          file: opt.file,
          storageCategory: 'gallery',
          title: `${title.trim() || 'Survey Project'} — Site Photo`,
          portfolioCategory: 'Field Operations',
          section: 'media_library',
          published: false,
        });
        added.push({ url: uploaded.url, caption: '', storagePath: uploaded.storagePath });
      }
      setSiteImages((prev) => [...prev, ...added]);
      pushToast(`Uploaded ${added.length} site photo${added.length === 1 ? '' : 's'}.`, 'success');
    } catch (err) {
      pushToast((err as Error).message || 'Could not upload site photo.', 'error');
    } finally {
      setUploadingPhotos(false);
    }
  };

  const handleUploadProjectVideos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).filter(
      (f) =>
        ['video/mp4', 'video/webm', 'video/quicktime'].includes(f.type) ||
        /\.(mp4|webm|mov)$/i.test(f.name)
    );
    e.target.value = '';
    if (!files.length) return;
    setUploadingVideos(true);
    try {
      const added: PublicSurveyProjectImage[] = [];
      for (const file of files) {
        if (file.size > 40 * 1024 * 1024) {
          pushToast(`Skipped ${file.name} (max 40 MB per video).`, 'warning');
          continue;
        }
        const uploaded = await uploadAndRegisterMediaAsset({
          file,
          storageCategory: 'gallery',
          title: `${title.trim() || 'Survey Project'} — Field Video`,
          portfolioCategory: 'Field Operations',
          section: 'media_library',
          published: false,
        });
        added.push({ url: uploaded.url, caption: '', storagePath: uploaded.storagePath });
      }
      if (added.length > 0) {
        setVideos((prev) => [...prev, ...added]);
        pushToast(`Uploaded ${added.length} project video${added.length === 1 ? '' : 's'}.`, 'success');
      }
    } catch (err) {
      pushToast((err as Error).message || 'Could not upload video.', 'error');
    } finally {
      setUploadingVideos(false);
    }
  };

  const handleReplaceSitePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const idx = replaceIndex;
    e.target.value = '';
    setReplaceIndex(null);
    if (!file || idx === null) return;
    setUploadingPhotos(true);
    try {
      const opt = await optimizeRawImageFile(file, 1600, 0.85);
      const uploaded = await uploadAndRegisterMediaAsset({
        file: opt.file,
        storageCategory: 'gallery',
        title: `${title.trim() || 'Survey Project'} — Site Photo`,
        portfolioCategory: 'Field Operations',
        section: 'media_library',
        published: false,
      });
      setSiteImages((prev) =>
        prev.map((img, i) =>
          i === idx ? { ...img, url: uploaded.url, storagePath: uploaded.storagePath } : img
        )
      );
      pushToast('Site photo replaced.', 'success');
    } catch (err) {
      pushToast((err as Error).message || 'Could not replace site photo.', 'error');
    } finally {
      setUploadingPhotos(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      pushToast('Enter a project title.', 'warning');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        projectType,
        location: location.trim(),
        description: description.trim(),
        projectDate: projectDate.trim(),
        status,
        technicalDetails: technicalDetails.trim(),
        published,
        siteImages,
        videos,
      };
      const res = await fetch(
        editingId ? `/api/admin/survey-projects/${editingId}` : '/api/admin/survey-projects',
        {
          method: editingId ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(payload),
        }
      );
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Could not save project.');
      }
      pushToast(editingId ? 'Survey project updated.' : 'Survey project saved.', 'success');
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      pushToast((err as Error).message || 'Could not save project.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const res = await fetch(`/api/admin/survey-projects/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Delete failed');
      setConfirmDeleteId(null);
      pushToast('Survey project deleted.', 'success');
      await loadAll();
    } catch (err) {
      pushToast((err as Error).message || 'Could not delete project.', 'error');
    }
  };

  const togglePublished = async (p: PublicSurveyProject) => {
    try {
      const res = await fetch(`/api/admin/survey-projects/${p.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ published: !p.published }),
      });
      if (!res.ok) throw new Error('Update failed');
      await loadAll();
      pushToast(p.published ? 'Project hidden (Draft).' : 'Project published live.', 'success');
    } catch (err) {
      pushToast((err as Error).message || 'Could not update visibility.', 'error');
    }
  };

  const persistProjectOrder = async (next: PublicSurveyProject[]) => {
    setProjects(next);
    try {
      await fetch('/api/admin/survey-projects/reorder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ orderedIds: next.map((p) => p.id) }),
      });
      pushToast('Project order saved permanently.', 'success');
    } catch {
      await loadAll();
    }
  };

  const moveOrder = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= projects.length) return;
    const next = [...projects];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    void persistProjectOrder(next);
  };

  const handleProjectDrop = (targetIdx: number) => {
    if (dragProjIdx === null || dragProjIdx === targetIdx) {
      setDragProjIdx(null);
      setDropProjIdx(null);
      return;
    }
    const next = [...projects];
    const [moved] = next.splice(dragProjIdx, 1);
    next.splice(targetIdx, 0, moved);
    setDragProjIdx(null);
    setDropProjIdx(null);
    void persistProjectOrder(next);
  };

  const movePhoto = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= siteImages.length) return;
    setSiteImages((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const handlePhotoDrop = (targetIdx: number) => {
    if (dragImgIdx === null || dragImgIdx === targetIdx) {
      setDragImgIdx(null);
      setDropImgIdx(null);
      return;
    }
    setSiteImages((prev) => {
      const next = [...prev];
      const [moved] = next.splice(dragImgIdx, 1);
      next.splice(targetIdx, 0, moved);
      return next;
    });
    setDragImgIdx(null);
    setDropImgIdx(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 shadow-sm">
        <div>
          <h2 className="font-display text-lg font-bold text-[#181411] dark:text-white">
            Survey Projects ({projects.length})
          </h2>
          <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
            Drag cards to reorder projects. Manage categories, multiple site photos, videos, and technical specs independently from the Gallery.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowCategoriesPanel((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#111] px-3.5 py-2.5 text-xs font-bold text-[#181411] dark:text-white"
          >
            <Tags className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#38BDF8]" />
            Categories ({categories.length})
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-[#181411] dark:bg-[#168BFF] px-4 py-2.5 text-xs font-bold text-white"
          >
            <Plus className="w-4 h-4 text-[#D49B2A] dark:text-white" />
            Add Survey Project
          </button>
        </div>
      </div>

      {/* Collapsible Dynamic Categories Manager */}
      {showCategoriesPanel && (
        <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFFDF9] dark:bg-[#0D0D0D] p-4 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-[#181411] dark:text-white">
              Manage Survey Project Categories
            </h3>
            <button
              type="button"
              disabled={savingCats}
              onClick={() => void persistCategories(DEFAULT_PROJECT_CATEGORIES, 'Restored 8 default categories.')}
              className="inline-flex items-center gap-1 rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] px-2.5 py-1 text-[11px] font-semibold"
            >
              <RotateCcw className="w-3 h-3" /> Reset 8 Defaults
            </button>
          </div>
          <div className="flex gap-2">
            <input
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddCategory();
                }
              }}
              placeholder="New category name (e.g. Pipeline Survey)"
              className="flex-1 rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#050505] px-3 py-2"
            />
            <button
              type="button"
              disabled={savingCats}
              onClick={handleAddCategory}
              className="rounded-xl bg-[#181411] dark:bg-[#168BFF] px-4 py-2 font-bold text-white"
            >
              Add
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {categories.map((cat, idx) => (
              <div
                key={`${cat}-${idx}`}
                className="flex items-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] px-2.5 py-1.5"
              >
                {editingCatIdx === idx ? (
                  <>
                    <input
                      value={editingCatValue}
                      onChange={(e) => setEditingCatValue(e.target.value)}
                      className="min-w-0 flex-1 bg-transparent outline-none font-semibold"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => handleRenameCategory(idx)}
                      className="text-emerald-600 p-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingCatIdx(null)}
                      className="text-[#8E7763] p-1"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </>
                ) : (
                  <>
                    <span className="min-w-0 flex-1 truncate font-semibold text-[#181411] dark:text-white">
                      {cat}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCatIdx(idx);
                        setEditingCatValue(cat);
                      }}
                      aria-label={`Rename ${cat}`}
                      className="text-[#6E5A49] hover:text-[#181411] dark:hover:text-white p-1"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCategory(idx)}
                      aria-label={`Delete ${cat}`}
                      className="text-red-500 p-1"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-12 gap-2 text-xs text-[#6E5A49]">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading survey projects…
        </div>
      ) : projects.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-10 text-center text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
          No survey projects yet. Click &ldquo;Add Survey Project&rdquo; to publish your first project.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((p, idx) => {
            const isDragging = dragProjIdx === idx;
            const isDropTarget = dropProjIdx === idx && dragProjIdx !== idx;
            return (
              <article
                key={p.id}
                draggable
                onDragStart={() => setDragProjIdx(idx)}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDropProjIdx(idx);
                }}
                onDragLeave={() => setDropProjIdx((cur) => (cur === idx ? null : cur))}
                onDrop={(e) => {
                  e.preventDefault();
                  handleProjectDrop(idx);
                }}
                onDragEnd={() => {
                  setDragProjIdx(null);
                  setDropProjIdx(null);
                }}
                className={`rounded-2xl border bg-white dark:bg-[#0A0A0A] overflow-hidden shadow-sm flex flex-col justify-between transition-all cursor-grab active:cursor-grabbing ${
                  isDropTarget
                    ? 'border-[#B47B1B] dark:border-[#38BDF8] ring-2 ring-[#B47B1B]/40 dark:ring-[#38BDF8]/40 scale-[1.01]'
                    : isDragging
                    ? 'opacity-45 border-dashed border-[#B47B1B]'
                    : 'border-[#EAD8C5] dark:border-[#242424]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between px-3 py-2 bg-[#FAF4EB] dark:bg-[#111] border-b border-[#EAD8C5] dark:border-[#242424] text-[10px] font-bold">
                    <span className="inline-flex items-center gap-1 text-[#6E5A49] dark:text-[#94A3B8]">
                      <GripVertical className="w-3.5 h-3.5" />#{idx + 1} · Drag to sort
                    </span>
                    <span className={p.published ? 'text-emerald-600' : 'text-amber-600'}>
                      {p.published ? 'Published' : 'Draft'}
                    </span>
                  </div>
                  {p.siteImages.length > 0 && (
                    <div className="w-full bg-[#F5EFE6] dark:bg-[#050505] p-2">
                      <AdaptiveImage
                        src={p.siteImages[0].url}
                        alt={p.title}
                        initialAspect="4 / 3"
                        maxHeightPx={190}
                        className="rounded-lg"
                      />
                    </div>
                  )}
                  <div className="p-4 space-y-1.5">
                    <p className="text-[11px] font-semibold text-[#8C6521] dark:text-[#38BDF8]">
                      {p.projectType}
                      {p.status ? ` · ${p.status}` : ''}
                    </p>
                    <h3 className="font-display text-sm font-bold text-[#181411] dark:text-white">
                      {p.title}
                    </h3>
                    {p.location && (
                      <p className="inline-flex items-center gap-1 text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
                        <MapPin className="w-3 h-3 shrink-0" /> {p.location}
                      </p>
                    )}
                    <p className="text-xs text-[#5C4938] dark:text-[#CBD5E1] line-clamp-2">
                      {p.description || 'No description added'}
                    </p>
                    <p className="text-[11px] text-[#8E7763]">
                      {p.siteImages.length} photo{p.siteImages.length === 1 ? '' : 's'}
                      {(p.videos || []).length > 0
                        ? ` · ${(p.videos || []).length} video${(p.videos || []).length === 1 ? '' : 's'}`
                        : ''}
                      {p.projectDate ? ` · ${p.projectDate}` : ''}
                    </p>
                  </div>
                </div>
                <div className="border-t border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] p-3 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveOrder(idx, -1)}
                    aria-label="Move project up"
                    className="inline-flex h-8 w-7 items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#0A0A0A] disabled:opacity-35"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === projects.length - 1}
                    onClick={() => moveOrder(idx, 1)}
                    aria-label="Move project down"
                    className="inline-flex h-8 w-7 items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#0A0A0A] disabled:opacity-35"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void togglePublished(p)}
                    title={p.published ? 'Hide project' : 'Publish project'}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#0A0A0A]"
                  >
                    {p.published ? (
                      <Eye className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <EyeOff className="w-3.5 h-3.5 text-[#8E7763]" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(p)}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-[#181411] dark:bg-[#168BFF] px-2.5 py-1.5 text-[11px] font-bold text-white"
                  >
                    <Pencil className="w-3 h-3" /> Edit
                  </button>
                  {confirmDeleteId === p.id ? (
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => void handleDelete(p.id)}
                        className="rounded-lg bg-red-600 px-2 py-1 text-[10px] font-bold text-white"
                      >
                        Confirm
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
                      onClick={() => setConfirmDeleteId(p.id)}
                      aria-label="Delete project"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#0A0A0A] text-red-600"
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

      {/* Create / Edit / Preview Modal */}
      {modalOpen &&
        createPortal(
          <div className="fixed inset-0 z-[10065] flex items-center justify-center bg-black/70 p-4 overflow-y-auto">
            <form
              onSubmit={handleSave}
              className="w-full max-w-3xl max-h-[92vh] flex flex-col rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] shadow-2xl overflow-hidden"
            >
              <div className="flex items-center justify-between border-b border-[#EAD8C5] dark:border-[#242424] px-5 py-4 gap-3">
                <h3 className="font-display text-base font-bold text-[#181411] dark:text-white">
                  {editingId ? 'Edit Survey Project' : 'Add Survey Project'}
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewMode((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold ${
                      previewMode
                        ? 'border-[#168BFF] bg-[#168BFF]/15 text-[#168BFF]'
                        : 'border-[#EAD8C5] dark:border-[#2A2A2A] text-[#5C4938] dark:text-[#CBD5E1]'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    {previewMode ? 'Back to Edit' : 'Preview'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#242424]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {previewMode ? (
                <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-[#FAF7F2] dark:bg-[#05070C]">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9A6E24] dark:text-[#38BDF8]">
                    {projectType} · {status}
                    {projectDate ? ` · ${projectDate}` : ''}
                  </p>
                  <h2 className="font-display text-2xl font-bold text-[#181411] dark:text-white">
                    {title || 'Untitled Survey Project'}
                  </h2>
                  {location && (
                    <p className="inline-flex items-center gap-1.5 text-sm text-[#5C4938] dark:text-[#CBD5E1]">
                      <MapPin className="w-4 h-4 text-[#B47B1B]" /> {location}
                    </p>
                  )}
                  {description && (
                    <p className="text-sm text-[#3E3227] dark:text-[#CBD5E1] whitespace-pre-line leading-relaxed">
                      {description}
                    </p>
                  )}
                  {technicalDetails && (
                    <div className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0B0F17] p-4 text-xs">
                      <p className="font-bold uppercase tracking-wider text-[#9A6E24] mb-1">
                        Technical Details
                      </p>
                      <p className="whitespace-pre-line">{technicalDetails}</p>
                    </div>
                  )}
                  {siteImages.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {siteImages.map((img, i) => (
                        <div key={i} className="rounded-xl overflow-hidden border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0B0F17]">
                          <AdaptiveImage src={img.url} alt={img.caption || title} maxHeightPx={240} />
                          {img.caption && <p className="p-2.5 text-xs">{img.caption}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                  {videos.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {videos.map((v, i) => (
                        <div key={i} className="rounded-xl overflow-hidden bg-black">
                          <video src={v.url} controls preload="metadata" className="w-full aspect-video object-contain" />
                          {v.caption && <p className="p-2 text-xs text-white/80">{v.caption}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="space-y-1 sm:col-span-2">
                      <span className="font-bold text-[#181411] dark:text-white">Project Title *</span>
                      <input
                        required
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="e.g. 12-Acre Agricultural Plot Boundary Survey"
                        className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-[#181411] dark:text-white">Category</span>
                      <select
                        value={projectType}
                        onChange={(e) => setProjectType(e.target.value)}
                        className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white"
                      >
                        {categories.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                        {!categories.includes(projectType) && (
                          <option value={projectType}>{projectType}</option>
                        )}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-[#181411] dark:text-white">Site Location</span>
                      <input
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        placeholder="e.g. Daund / Wagholi, Pune"
                        className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-[#181411] dark:text-white">
                        Project Date (Optional)
                      </span>
                      <input
                        value={projectDate}
                        onChange={(e) => setProjectDate(e.target.value)}
                        placeholder="e.g. January 2027"
                        className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-[#181411] dark:text-white">Project Status</span>
                      <select
                        value={status}
                        onChange={(e) =>
                          setStatus(e.target.value as 'Completed' | 'Ongoing' | 'Planned')
                        }
                        className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white"
                      >
                        {STATUS_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1 sm:col-span-2">
                      <span className="font-bold text-[#181411] dark:text-white">Description</span>
                      <textarea
                        rows={3}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Scope of survey work, deliverables, area covered, or site notes."
                        className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white"
                      />
                    </label>
                    <label className="space-y-1 sm:col-span-2">
                      <span className="font-bold text-[#181411] dark:text-white">
                        Technical Details (Optional)
                      </span>
                      <textarea
                        rows={2}
                        value={technicalDetails}
                        onChange={(e) => setTechnicalDetails(e.target.value)}
                        placeholder="e.g. Leica TS10 traverse + Trimble R12i RTK · Total area 12.4 Acres · AutoCAD DWG & PDF contour deliverables"
                        className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white"
                      />
                    </label>
                  </div>

                  <label className="flex items-center gap-2 font-semibold text-[#181411] dark:text-white cursor-pointer">
                    <input
                      type="checkbox"
                      checked={published}
                      onChange={(e) => setPublished(e.target.checked)}
                      className="rounded"
                    />
                    <span>Publish live on Survey Projects page</span>
                  </label>

                  {/* Site Photographs with Drag-and-Drop Reordering */}
                  <div className="space-y-2 border-t border-[#EAD8C5] dark:border-[#242424] pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-[#181411] dark:text-white">
                          Site Photographs ({siteImages.length})
                        </p>
                        <p className="text-[11px] text-[#6E5A49] dark:text-[#A1A1AA]">
                          Drag photos to reorder. Stored independently from the Gallery.
                        </p>
                      </div>
                      <input
                        ref={addPhotoRef}
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => void handleUploadSitePhotos(e)}
                        className="hidden"
                      />
                      <input
                        ref={replacePhotoRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => void handleReplaceSitePhoto(e)}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={uploadingPhotos}
                        onClick={() => addPhotoRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#168BFF]/40 bg-[#FFF9F2] dark:bg-[#168BFF]/15 px-3 py-2 font-bold text-[#181411] dark:text-[#38BDF8]"
                      >
                        {uploadingPhotos ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Upload className="w-3.5 h-3.5" />
                        )}
                        Add Photos
                      </button>
                    </div>

                    {siteImages.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
                        {siteImages.map((img, i) => (
                          <div
                            key={`${img.url}-${i}`}
                            draggable
                            onDragStart={() => setDragImgIdx(i)}
                            onDragOver={(e) => {
                              e.preventDefault();
                              setDropImgIdx(i);
                            }}
                            onDragLeave={() => setDropImgIdx((cur) => (cur === i ? null : cur))}
                            onDrop={(e) => {
                              e.preventDefault();
                              handlePhotoDrop(i);
                            }}
                            onDragEnd={() => {
                              setDragImgIdx(null);
                              setDropImgIdx(null);
                            }}
                            className={`rounded-xl border bg-[#FFF9F2] dark:bg-[#050505] p-2 space-y-2 cursor-grab active:cursor-grabbing transition-all ${
                              dropImgIdx === i && dragImgIdx !== i
                                ? 'border-[#B47B1B] ring-2 ring-[#B47B1B]/40'
                                : dragImgIdx === i
                                ? 'opacity-45 border-dashed border-[#B47B1B]'
                                : 'border-[#EAD8C5] dark:border-[#242424]'
                            }`}
                          >
                            <div className="flex items-center justify-between text-[10px] font-bold text-[#6E5A49]">
                              <span className="inline-flex items-center gap-0.5">
                                <GripVertical className="w-3 h-3" />#{i + 1}
                              </span>
                              <div className="flex gap-1">
                                <button
                                  type="button"
                                  disabled={i === 0}
                                  onClick={() => movePhoto(i, -1)}
                                  className="px-1 rounded border border-[#EAD8C5] dark:border-[#2A2A2A] disabled:opacity-30"
                                >
                                  ↑
                                </button>
                                <button
                                  type="button"
                                  disabled={i === siteImages.length - 1}
                                  onClick={() => movePhoto(i, 1)}
                                  className="px-1 rounded border border-[#EAD8C5] dark:border-[#2A2A2A] disabled:opacity-30"
                                >
                                  ↓
                                </button>
                              </div>
                            </div>
                            <AdaptiveImage
                              src={img.url}
                              alt={img.caption || `Site photo ${i + 1}`}
                              initialAspect="4 / 3"
                              maxHeightPx={130}
                              className="rounded-lg"
                            />
                            <input
                              value={img.caption || ''}
                              onChange={(e) =>
                                setSiteImages((prev) =>
                                  prev.map((item, idx) =>
                                    idx === i ? { ...item, caption: e.target.value } : item
                                  )
                                )
                              }
                              placeholder="Caption (optional)"
                              className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#0A0A0A] px-2 py-1 text-[11px]"
                            />
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setReplaceIndex(i);
                                  replacePhotoRef.current?.click();
                                }}
                                className="flex-1 rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#0A0A0A] py-1 text-[10px] font-semibold"
                              >
                                Replace
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setSiteImages((prev) => prev.filter((_, idx) => idx !== i))
                                }
                                className="rounded-lg bg-red-600/10 text-red-600 px-2 py-1 text-[10px] font-semibold"
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Optional Field Videos */}
                  <div className="space-y-2 border-t border-[#EAD8C5] dark:border-[#242424] pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-[#181411] dark:text-white inline-flex items-center gap-1.5">
                          <Film className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#38BDF8]" />
                          Project Videos (Optional · {videos.length})
                        </p>
                        <p className="text-[11px] text-[#6E5A49] dark:text-[#A1A1AA]">
                          Supports MP4, WEBM, and MOV (up to 40 MB each).
                        </p>
                      </div>
                      <input
                        ref={addVideoRef}
                        type="file"
                        multiple
                        accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
                        onChange={(e) => void handleUploadProjectVideos(e)}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={uploadingVideos}
                        onClick={() => addVideoRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#168BFF]/40 bg-[#FFF9F2] dark:bg-[#168BFF]/15 px-3 py-2 font-bold text-[#181411] dark:text-[#38BDF8]"
                      >
                        {uploadingVideos ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Upload className="w-3.5 h-3.5" />
                        )}
                        Add Videos
                      </button>
                    </div>
                    {videos.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                        {videos.map((v, i) => (
                          <div
                            key={`${v.url}-${i}`}
                            className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] p-2 space-y-2"
                          >
                            <video
                              src={v.url}
                              controls
                              preload="metadata"
                              className="w-full aspect-video rounded-lg bg-black object-contain"
                            />
                            <input
                              value={v.caption || ''}
                              onChange={(e) =>
                                setVideos((prev) =>
                                  prev.map((item, idx) =>
                                    idx === i ? { ...item, caption: e.target.value } : item
                                  )
                                )
                              }
                              placeholder="Video caption (optional)"
                              className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#0A0A0A] px-2 py-1 text-[11px]"
                            />
                            <button
                              type="button"
                              onClick={() => setVideos((prev) => prev.filter((_, idx) => idx !== i))}
                              className="w-full rounded-lg bg-red-600/10 text-red-600 py-1 text-[10px] font-semibold"
                            >
                              Remove Video
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 border-t border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-5 py-3.5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadingPhotos || uploadingVideos}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#181411] dark:bg-[#168BFF] px-5 py-2 text-xs font-bold text-white disabled:opacity-50"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {editingId ? 'Save Changes' : published ? 'Publish Project' : 'Save Draft'}
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}
    </div>
  );
};
