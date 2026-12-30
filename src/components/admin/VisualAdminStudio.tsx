import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Crosshair,
  FolderKanban,
  Home,
  Images,
  Layers,
  Loader2,
  Pencil,
  Phone,
  Plus,
  Save,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useApp } from '../../contexts/AppContext';
import { invalidateGalleryCache } from '../../lib/galleryCache';
import { TeamProfilesManager } from './TeamProfilesManager';
import { EquipmentShowcaseManager } from './EquipmentShowcaseManager';
import type {
  CmsSiteConfig,
  GalleryCategoryItem,
  GalleryImageItem,
  ProcessStepItem,
  Project,
} from '../../types/platform';

export type StudioSection = 'homepage' | 'equipment' | 'projects' | 'team' | 'gallery' | 'process' | 'contact';

interface VisualAdminStudioProps {
  projects?: Project[];
  onOpenFullProjects?: () => void;
  onRefreshAll?: () => void;
}

async function optimizeUpload(file: File): Promise<{ base64: string; mimeType: string; preview: string }> {
  const valid = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
  if (!valid.has(file.type)) {
    throw new Error('Please choose a JPG, PNG, or WebP photograph.');
  }
  const bitmap = await createImageBitmap(file);
  const maxWidth = 1600;
  const scale = bitmap.width > maxWidth ? maxWidth / bitmap.width : 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('Browser canvas unavailable.');
  }
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const mime = 'image/jpeg';
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mime, 0.88));
  if (!blob) throw new Error('Image processing failed.');
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image.'));
    reader.readAsDataURL(blob);
  });
  const comma = dataUrl.indexOf(',');
  return { base64: comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl, mimeType: mime, preview: dataUrl };
}

export const VisualAdminStudio: React.FC<VisualAdminStudioProps> = ({
  projects = [],
  onOpenFullProjects,
  onRefreshAll,
}) => {
  const { pushToast, businessSettings, saveBusinessSettings, refreshCms } = useApp();
  const [section, setSection] = useState<StudioSection>('homepage');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [siteConfig, setSiteConfig] = useState<Partial<CmsSiteConfig>>({});
  const [categories, setCategories] = useState<GalleryCategoryItem[]>([]);
  const [images, setImages] = useState<GalleryImageItem[]>([]);
  const [steps, setSteps] = useState<ProcessStepItem[]>([]);

  // Contact simple form
  const [contactForm, setContactForm] = useState({
    companyName: businessSettings.companyName || '',
    tagline: businessSettings.tagline || '',
    phone: businessSettings.phone || '',
    email: businessSettings.email || '',
    address: businessSettings.address || '',
    workingHours: businessSettings.workingHours || '',
    disclaimer: businessSettings.disclaimer || '',
  });

  // Gallery Add/Edit Modal
  const [galleryModal, setGalleryModal] = useState<'new' | GalleryImageItem | null>(null);
  const [galTitle, setGalTitle] = useState('');
  const [galProjectName, setGalProjectName] = useState('');
  const [galLocation, setGalLocation] = useState('Daund, Pune');
  const [galCaption, setGalCaption] = useState('');
  const [galCategoryId, setGalCategoryId] = useState<number>(0);
  const [galPreview, setGalPreview] = useState<string>('');
  const [galUploadPayload, setGalUploadPayload] = useState<{ base64: string; mimeType: string } | null>(null);
  const [confirmDeleteGalId, setConfirmDeleteGalId] = useState<number | null>(null);
  const galFileRef = useRef<HTMLInputElement | null>(null);

  // Process Step Edit Modal
  const [editingStep, setEditingStep] = useState<ProcessStepItem | null>(null);
  const [stepTitle, setStepTitle] = useState('');
  const [stepShortDesc, setStepShortDesc] = useState('');
  const [stepFullDesc, setStepFullDesc] = useState('');
  const [stepPreview, setStepPreview] = useState('');
  const [stepUploadPayload, setStepUploadPayload] = useState<{ base64: string; mimeType: string } | null>(null);
  const stepFileRef = useRef<HTMLInputElement | null>(null);

  const loadStudio = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch<{
        draftConfig: CmsSiteConfig;
        publishedConfig: CmsSiteConfig;
        categories: GalleryCategoryItem[];
        images: GalleryImageItem[];
        processSteps: ProcessStepItem[];
      }>('/api/admin/cms');
      setSiteConfig(data.draftConfig || data.publishedConfig || {});
      setCategories(data.categories || []);
      setImages(data.images || []);
      setSteps(data.processSteps || []);
      if ((data.categories || []).length > 0 && galCategoryId === 0) {
        setGalCategoryId(data.categories[0].id);
      }
    } catch (err) {
      pushToast((err as Error).message || 'Could not load website content.', 'error');
    } finally {
      setLoading(false);
    }
  }, [pushToast, galCategoryId]);

  useEffect(() => {
    void loadStudio();
  }, [loadStudio]);

  useEffect(() => {
    setContactForm({
      companyName: businessSettings.companyName || '',
      tagline: businessSettings.tagline || '',
      phone: businessSettings.phone || '',
      email: businessSettings.email || '',
      address: businessSettings.address || '',
      workingHours: businessSettings.workingHours || '',
      disclaimer: businessSettings.disclaimer || '',
    });
  }, [businessSettings]);

  const handleSaveHomepage = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch('/api/admin/cms/config', {
        method: 'PATCH',
        body: JSON.stringify({ config: siteConfig, publishNow: true }),
      });
      await refreshCms();
      pushToast('Updated Successfully', 'success');
    } catch (err) {
      pushToast((err as Error).message || 'Could not save homepage.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveBusinessSettings({
        ...contactForm,
        serviceRates: businessSettings.serviceRates || {},
      });
      pushToast('Updated Successfully', 'success');
      onRefreshAll?.();
    } catch (err) {
      pushToast((err as Error).message || 'Could not save contact details.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openNewPhoto = () => {
    setGalleryModal('new');
    setGalTitle('');
    setGalProjectName('');
    setGalLocation('Daund, Pune');
    setGalCaption('');
    setGalCategoryId(categories[0]?.id || 0);
    setGalPreview('');
    setGalUploadPayload(null);
  };

  const openEditPhoto = (img: GalleryImageItem) => {
    setGalleryModal(img);
    setGalTitle(img.projectTitle || '');
    setGalProjectName(img.projectName || '');
    setGalLocation(img.location || '');
    setGalCaption(img.caption || '');
    setGalCategoryId(img.categoryId || categories[0]?.id || 0);
    setGalPreview(img.imageUrl);
    setGalUploadPayload(null);
  };

  const handleGalleryFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const processed = await optimizeUpload(file);
      setGalPreview(processed.preview);
      setGalUploadPayload({ base64: processed.base64, mimeType: processed.mimeType });
    } catch (err) {
      pushToast((err as Error).message || 'Invalid image.', 'error');
    }
  };

  const handleSaveGalleryItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!galTitle.trim()) {
      pushToast('Please enter a photo title.', 'warning');
      return;
    }
    setSaving(true);
    try {
      if (galleryModal === 'new') {
        if (!galUploadPayload) {
          pushToast('Please choose a photo to upload.', 'warning');
          setSaving(false);
          return;
        }
        await apiFetch('/api/admin/gallery/images', {
          method: 'POST',
          body: JSON.stringify({
            categoryId: galCategoryId || categories[0]?.id,
            projectTitle: galTitle.trim(),
            projectName: galProjectName.trim() || galTitle.trim(),
            location: galLocation.trim(),
            caption: galCaption.trim(),
            imageBase64: galUploadPayload.base64,
            mimeType: galUploadPayload.mimeType,
            status: 'published',
            assignedSections: ['gallery', 'field_operations'],
          }),
        });
      } else if (galleryModal) {
        await apiFetch(`/api/admin/gallery/images/${galleryModal.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            categoryId: galCategoryId || galleryModal.categoryId,
            projectTitle: galTitle.trim(),
            projectName: galProjectName.trim(),
            location: galLocation.trim(),
            caption: galCaption.trim(),
            status: 'published',
            ...(galUploadPayload
              ? { imageBase64: galUploadPayload.base64, mimeType: galUploadPayload.mimeType }
              : {}),
          }),
        });
      }
      invalidateGalleryCache();
      setGalleryModal(null);
      await loadStudio();
      pushToast('Updated Successfully', 'success');
    } catch (err) {
      pushToast((err as Error).message || 'Could not save photo.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteGalleryItem = async (id: number) => {
    try {
      await apiFetch(`/api/admin/gallery/images/${id}`, { method: 'DELETE' });
      invalidateGalleryCache();
      setConfirmDeleteGalId(null);
      await loadStudio();
      pushToast('Updated Successfully', 'success');
    } catch (err) {
      pushToast((err as Error).message || 'Could not delete photo.', 'error');
    }
  };

  const openEditStep = (st: ProcessStepItem) => {
    setEditingStep(st);
    setStepTitle(st.title || '');
    setStepShortDesc(st.subtitle || st.caption || '');
    setStepFullDesc(st.detail || '');
    setStepPreview(st.imageUrl || '');
    setStepUploadPayload(null);
  };

  const handleStepFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const processed = await optimizeUpload(file);
      setStepPreview(processed.preview);
      setStepUploadPayload({ base64: processed.base64, mimeType: processed.mimeType });
    } catch (err) {
      pushToast((err as Error).message || 'Invalid image.', 'error');
    }
  };

  const handleSaveStep = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStep) return;
    setSaving(true);
    try {
      await apiFetch(`/api/admin/process-steps/${editingStep.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: stepTitle.trim(),
          subtitle: stepShortDesc.trim(),
          caption: stepShortDesc.trim(),
          detail: stepFullDesc.trim(),
          ...(stepUploadPayload
            ? { imageBase64: stepUploadPayload.base64, mimeType: stepUploadPayload.mimeType }
            : {}),
        }),
      });
      await refreshCms();
      setEditingStep(null);
      await loadStudio();
      pushToast('Updated Successfully', 'success');
    } catch (err) {
      pushToast((err as Error).message || 'Could not update step.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const STUDIO_SECTIONS: Array<{ id: StudioSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'homepage', label: 'Homepage', icon: Home },
    { id: 'equipment', label: 'Equipment', icon: Crosshair },
    { id: 'projects', label: 'Projects', icon: FolderKanban },
    { id: 'team', label: 'Team', icon: Users },
    { id: 'gallery', label: 'Gallery', icon: Images },
    { id: 'process', label: 'Working Process', icon: Layers },
    { id: 'contact', label: 'Contact', icon: Phone },
  ];

  return (
    <div className="space-y-5">
      {/* Clean Visual Section Switcher */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
        {STUDIO_SECTIONS.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`flex flex-col items-center justify-center gap-2 rounded-2xl border px-3 py-3.5 text-xs font-bold transition-all ${
                active
                  ? 'bg-[#181411] dark:bg-[#168BFF] border-[#181411] dark:border-[#168BFF] text-white shadow-sm'
                  : 'bg-white dark:bg-[#0A0A0A] border-[#EAD8C5] dark:border-[#242424] text-[#6E5A49] dark:text-[#A1A1AA] hover:border-[#D49B2A] hover:text-[#181411] dark:hover:text-white'
              }`}
            >
              <Icon className={`w-5 h-5 ${active ? 'text-[#D49B2A] dark:text-white' : 'text-[#B47B1B] dark:text-[#00C8FF]'}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {loading && section !== 'team' && section !== 'contact' ? (
        <div className="flex items-center justify-center py-12 gap-2 text-xs text-[#6E5A49]">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading visual editor…
        </div>
      ) : (
        <>
          {/* 1. HOMEPAGE */}
          {section === 'homepage' && (
            <form onSubmit={handleSaveHomepage} className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-6 space-y-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAD8C5] dark:border-[#242424] pb-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#181411] dark:text-white">Homepage Heading &amp; Banner</h2>
                  <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">Edit the main text visitors see first when opening SR Associates.</p>
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-[#168BFF] px-5 py-2.5 text-xs font-bold text-white"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4 text-[#D49B2A] dark:text-white" />}
                  Save Changes
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <label className="space-y-1">
                  <span className="font-bold text-[#181411] dark:text-white">Top Small Label</span>
                  <input
                    value={siteConfig.heroEyebrow || ''}
                    onChange={(e) => setSiteConfig({ ...siteConfig, heroEyebrow: e.target.value })}
                    placeholder="e.g. Precision Land Surveying"
                    className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2.5"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-[#181411] dark:text-white">Main Button Text</span>
                  <input
                    value={siteConfig.heroPrimaryCta || ''}
                    onChange={(e) => setSiteConfig({ ...siteConfig, heroPrimaryCta: e.target.value })}
                    placeholder="e.g. Request a Survey"
                    className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2.5"
                  />
                </label>
                <label className="space-y-1 md:col-span-2">
                  <span className="font-bold text-[#181411] dark:text-white">Main Headline</span>
                  <input
                    value={siteConfig.heroHeadline || ''}
                    onChange={(e) => setSiteConfig({ ...siteConfig, heroHeadline: e.target.value })}
                    placeholder="Your main homepage headline"
                    className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2.5 text-sm font-semibold"
                  />
                </label>
                <label className="space-y-1 md:col-span-2">
                  <span className="font-bold text-[#181411] dark:text-white">Short Description</span>
                  <textarea
                    rows={3}
                    value={siteConfig.heroSubheadline || ''}
                    onChange={(e) => setSiteConfig({ ...siteConfig, heroSubheadline: e.target.value })}
                    placeholder="Describe SR Associates surveying services clearly."
                    className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2.5"
                  />
                </label>
              </div>
            </form>
          )}

          {/* 2. PROJECTS */}
          {section === 'projects' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 shadow-sm">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#181411] dark:text-white">Survey Projects ({projects.length})</h2>
                  <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">Review active client jobs and open the full tracker to update milestones or assign surveyors.</p>
                </div>
                {onOpenFullProjects && (
                  <button
                    type="button"
                    onClick={onOpenFullProjects}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#181411] dark:bg-[#168BFF] px-4 py-2.5 text-xs font-bold text-white"
                  >
                    <Pencil className="w-3.5 h-3.5 text-[#D49B2A] dark:text-white" />
                    Manage Full Projects
                  </button>
                )}
              </div>
              {projects.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-10 text-center text-xs text-[#6E5A49]">
                  No project records yet. Click &ldquo;Manage Full Projects&rdquo; to create your first survey job.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {projects.slice(0, 9).map((p) => (
                    <div key={p.id} className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-4 space-y-2 shadow-sm">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-[#B47B1B] dark:text-[#00C8FF]">{p.code}</span>
                        <span className="rounded-lg bg-[#FDF1E6] dark:bg-[#111111] px-2 py-0.5 font-bold text-[#181411] dark:text-white tabular-nums">{p.progressPct}%</span>
                      </div>
                      <h3 className="font-display text-sm font-bold text-[#181411] dark:text-white truncate">{p.title}</h3>
                      <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA] truncate">{p.clientName} · {p.location}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 1B. EQUIPMENT (Leica Total Station & Trimble GPS Photos) */}
          {section === 'equipment' && <EquipmentShowcaseManager onUpdated={onRefreshAll} />}

          {/* 3. TEAM */}
          {section === 'team' && <TeamProfilesManager onUpdated={onRefreshAll} />}

          {/* 4. GALLERY (EXCLUSIVE ADMIN MANAGER) */}
          {section === 'gallery' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 shadow-sm">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#181411] dark:text-white">Gallery Manager ({images.length})</h2>
                  <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
                    Upload, edit, replace, or delete published project photos. Visitors on the public Gallery page only see what you publish here.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openNewPhoto}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-[#168BFF] px-4 py-2.5 text-xs font-bold text-white"
                >
                  <Plus className="w-4 h-4 text-[#D49B2A] dark:text-white" />
                  Add New Photo
                </button>
              </div>

              {images.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-12 text-center space-y-3">
                  <div className="mx-auto h-14 w-14 rounded-2xl bg-[#FDF1E6] dark:bg-[#111111] flex items-center justify-center text-[#B47B1B] dark:text-[#00C8FF]">
                    <Images className="w-7 h-7" />
                  </div>
                  <p className="font-display text-base font-bold text-[#181411] dark:text-white">No photos published yet</p>
                  <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">Click &ldquo;Add New Photo&rdquo; to publish your first genuine surveying project photograph.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {images.map((img) => (
                    <article key={img.id} className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] overflow-hidden shadow-sm flex flex-col justify-between">
                      <div>
                        <div className="aspect-[4/3] w-full bg-[#FDF1E6] dark:bg-[#050505] overflow-hidden">
                          <img src={img.imageUrl} alt={img.projectTitle} className="h-full w-full object-cover" />
                        </div>
                        <div className="p-4 space-y-1">
                          <h3 className="font-display text-sm font-bold text-[#181411] dark:text-white truncate">{img.projectTitle}</h3>
                          <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA] line-clamp-2">{img.caption || img.location || 'Published gallery photo'}</p>
                        </div>
                      </div>
                      <div className="border-t border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] p-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => openEditPhoto(img)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#181411] dark:bg-[#168BFF] px-3 py-2 text-xs font-bold text-white"
                        >
                          <Pencil className="w-3.5 h-3.5" /> Edit / Replace
                        </button>
                        {confirmDeleteGalId === img.id ? (
                          <div className="flex items-center gap-1.5">
                            <button type="button" onClick={() => void handleDeleteGalleryItem(img.id)} className="rounded-lg bg-red-600 px-2.5 py-1.5 text-[11px] font-bold text-white">Delete</button>
                            <button type="button" onClick={() => setConfirmDeleteGalId(null)} className="rounded-lg border border-[#EAD8C5] px-2.5 py-1.5 text-[11px]">Cancel</button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteGalId(img.id)}
                            aria-label="Delete photo"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 5. WORKING PROCESS */}
          {section === 'process' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 shadow-sm">
                <h2 className="font-display text-lg font-bold text-[#181411] dark:text-white">Working Process Steps</h2>
                <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">Click Edit on any stage to change its title, description, or photo.</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {steps.map((st) => (
                  <article key={st.id} className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] overflow-hidden shadow-sm flex flex-col justify-between">
                    <div>
                      <div className="relative aspect-[16/10] w-full bg-[#FDF1E6] dark:bg-[#111111] overflow-hidden">
                        {st.imageUrl ? (
                          <img src={st.imageUrl} alt={st.title} className="h-full w-full object-cover" />
                        ) : (
                          <div className="h-full w-full flex items-center justify-center text-xs text-[#8E7763]">No image</div>
                        )}
                        <span className="absolute top-2.5 left-2.5 rounded-lg bg-[#181411] px-2.5 py-0.5 text-[10px] font-bold text-[#D49B2A]">
                          STEP {st.stepNumber}
                        </span>
                      </div>
                      <div className="p-4 space-y-1">
                        <h3 className="font-display text-sm font-bold text-[#181411] dark:text-white">{st.title}</h3>
                        <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA] line-clamp-2">{st.subtitle || st.caption}</p>
                      </div>
                    </div>
                    <div className="border-t border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] p-3">
                      <button
                        type="button"
                        onClick={() => openEditStep(st)}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-[#168BFF] px-3 py-2 text-xs font-bold text-white"
                      >
                        <Camera className="w-3.5 h-3.5 text-[#D49B2A] dark:text-white" /> Edit / Replace Image
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}

          {/* 6. CONTACT */}
          {section === 'contact' && (
            <form onSubmit={handleSaveContact} className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-6 space-y-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAD8C5] dark:border-[#242424] pb-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#181411] dark:text-white">Contact &amp; Office Details</h2>
                  <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">Updates phone, email, address, and working hours across the whole website and mobile app.</p>
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-[#168BFF] px-5 py-2.5 text-xs font-bold text-white"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4 text-[#D49B2A] dark:text-white" />}
                  Save Changes
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <label className="space-y-1">
                  <span className="font-bold text-[#181411] dark:text-white">Company Name</span>
                  <input value={contactForm.companyName} onChange={(e) => setContactForm({ ...contactForm, companyName: e.target.value })} className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2.5" />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-[#181411] dark:text-white">Tagline</span>
                  <input value={contactForm.tagline} onChange={(e) => setContactForm({ ...contactForm, tagline: e.target.value })} className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2.5" />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-[#181411] dark:text-white">Phone Number</span>
                  <input value={contactForm.phone} onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })} className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2.5" />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-[#181411] dark:text-white">Email Address</span>
                  <input value={contactForm.email} onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })} className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2.5" />
                </label>
                <label className="space-y-1 md:col-span-2">
                  <span className="font-bold text-[#181411] dark:text-white">Office Address</span>
                  <input value={contactForm.address} onChange={(e) => setContactForm({ ...contactForm, address: e.target.value })} className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2.5" />
                </label>
                <label className="space-y-1 md:col-span-2">
                  <span className="font-bold text-[#181411] dark:text-white">Working Hours</span>
                  <input value={contactForm.workingHours} onChange={(e) => setContactForm({ ...contactForm, workingHours: e.target.value })} className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2.5" />
                </label>
                <label className="space-y-1 md:col-span-2">
                  <span className="font-bold text-[#181411] dark:text-white">Footer Legal Note</span>
                  <textarea rows={2} value={contactForm.disclaimer} onChange={(e) => setContactForm({ ...contactForm, disclaimer: e.target.value })} className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2.5" />
                </label>
              </div>
            </form>
          )}
        </>
      )}

      {/* Gallery Add/Edit Modal */}
      {galleryModal !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleSaveGalleryItem} className="w-full max-w-lg rounded-3xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#0A0A0A] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] px-5 py-4">
              <h3 className="font-display text-base font-bold text-[#181411] dark:text-white">
                {galleryModal === 'new' ? 'Add New Gallery Photo' : 'Edit Gallery Photo'}
              </h3>
              <button type="button" onClick={() => setGalleryModal(null)} className="h-8 w-8 rounded-lg border border-[#EAD8C5] flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs max-h-[75vh] overflow-y-auto">
              <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] p-3 text-center space-y-2">
                {galPreview ? (
                  <img src={galPreview} alt="Preview" className="w-full aspect-[4/3] object-cover rounded-xl" />
                ) : (
                  <div className="w-full aspect-[4/3] rounded-xl bg-[#FDF1E6] dark:bg-[#111111] flex flex-col items-center justify-center gap-1.5 text-[#8E7763]">
                    <Images className="w-8 h-8" />
                    <span>No image selected</span>
                  </div>
                )}
                <input ref={galFileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void handleGalleryFileChange(e)} className="hidden" />
                <button type="button" onClick={() => galFileRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-xl bg-[#181411] dark:bg-[#168BFF] px-4 py-2 text-xs font-bold text-white">
                  <Upload className="w-3.5 h-3.5" /> {galPreview ? 'Replace Image' : 'Choose Photo'}
                </button>
              </div>
              <label className="block space-y-1">
                <span className="font-bold text-[#181411] dark:text-white">Photo Title *</span>
                <input required value={galTitle} onChange={(e) => setGalTitle(e.target.value)} placeholder="e.g. Boundary Survey — Lingali" className="w-full rounded-xl border border-[#EAD8C5] bg-white px-3 py-2.5" />
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-bold text-[#181411] dark:text-white">Category</span>
                  <select value={galCategoryId} onChange={(e) => setGalCategoryId(Number(e.target.value))} className="w-full rounded-xl border border-[#EAD8C5] bg-white px-3 py-2.5">
                    {categories.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="font-bold text-[#181411] dark:text-white">Location</span>
                  <input value={galLocation} onChange={(e) => setGalLocation(e.target.value)} className="w-full rounded-xl border border-[#EAD8C5] bg-white px-3 py-2.5" />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="font-bold text-[#181411] dark:text-white">Description</span>
                <textarea rows={2} value={galCaption} onChange={(e) => setGalCaption(e.target.value)} placeholder="Short note about this project photograph." className="w-full rounded-xl border border-[#EAD8C5] bg-white px-3 py-2.5" />
              </label>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#EAD8C5] bg-white dark:bg-[#050505] px-5 py-3.5">
              <button type="button" onClick={() => setGalleryModal(null)} className="rounded-xl border border-[#EAD8C5] px-4 py-2 text-xs font-semibold">Cancel</button>
              <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-xl bg-[#181411] dark:bg-[#168BFF] px-5 py-2 text-xs font-bold text-white">
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5 text-[#D49B2A] dark:text-white" />}
                Save &amp; Publish
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Working Process Step Edit Modal */}
      {editingStep && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleSaveStep} className="w-full max-w-lg rounded-3xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#0A0A0A] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#EAD8C5] bg-white dark:bg-[#050505] px-5 py-4">
              <h3 className="font-display text-base font-bold text-[#181411] dark:text-white">Edit Step {editingStep.stepNumber}</h3>
              <button type="button" onClick={() => setEditingStep(null)} className="h-8 w-8 rounded-lg border border-[#EAD8C5] flex items-center justify-center"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-4 text-xs max-h-[75vh] overflow-y-auto">
              <div className="rounded-2xl border border-[#EAD8C5] bg-white p-3 text-center space-y-2">
                {stepPreview && <img src={stepPreview} alt="Preview" className="w-full aspect-[16/10] object-cover rounded-xl" />}
                <input ref={stepFileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void handleStepFileChange(e)} className="hidden" />
                <button type="button" onClick={() => stepFileRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-xl bg-[#181411] px-4 py-2 text-xs font-bold text-white">
                  <Upload className="w-3.5 h-3.5" /> Replace Image
                </button>
              </div>
              <label className="block space-y-1">
                <span className="font-bold text-[#181411]">Step Title</span>
                <input required value={stepTitle} onChange={(e) => setStepTitle(e.target.value)} className="w-full rounded-xl border border-[#EAD8C5] bg-white px-3 py-2.5" />
              </label>
              <label className="block space-y-1">
                <span className="font-bold text-[#181411]">Short Summary</span>
                <input value={stepShortDesc} onChange={(e) => setStepShortDesc(e.target.value)} className="w-full rounded-xl border border-[#EAD8C5] bg-white px-3 py-2.5" />
              </label>
              <label className="block space-y-1">
                <span className="font-bold text-[#181411]">Full Details</span>
                <textarea rows={3} value={stepFullDesc} onChange={(e) => setStepFullDesc(e.target.value)} className="w-full rounded-xl border border-[#EAD8C5] bg-white px-3 py-2.5" />
              </label>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#EAD8C5] bg-white px-5 py-3.5">
              <button type="button" onClick={() => setEditingStep(null)} className="rounded-xl border border-[#EAD8C5] px-4 py-2 text-xs font-semibold">Cancel</button>
              <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-xl bg-[#181411] px-5 py-2 text-xs font-bold text-white">
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5 text-[#D49B2A]" />}
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default VisualAdminStudio;
