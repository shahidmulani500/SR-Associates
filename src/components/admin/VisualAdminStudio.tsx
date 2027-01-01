import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  Briefcase,
  Camera,
  Crosshair,
  FolderOpen,
  FolderKanban,
  GripVertical,
  Home,
  Images,
  Layers,
  LayoutTemplate,
  Loader2,
  MapPin,
  Palette,
  Pencil,
  Phone,
  Plus,
  Save,
  Star,
  Trash2,
  Upload,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useApp } from '../../contexts/AppContext';
import { invalidateGalleryCache } from '../../lib/galleryCache';
import {
  isFirebaseStorageConfigured,
  uploadMediaToFirebaseStorage,
  deleteMediaFromFirebaseStorage,
} from '../../lib/firebaseStorage';
import {
  batchUpdateGallerySortOrder,
  createGalleryMediaDoc,
  deleteGalleryMediaDoc,
  fetchAllFirestoreMediaForAdmin,
  GALLERY_PORTFOLIO_CATEGORIES,
  isVideoContentType,
  normalizeCategoryLabel,
  updateGalleryMediaDoc,
  type FirebaseGalleryMediaItem,
  type GallerySectionPlacement,
} from '../../lib/galleryFirebase';
import { AdminGalleryUploadBar } from './AdminGalleryUploadBar';
import { TeamProfilesManager } from './TeamProfilesManager';
import { EquipmentShowcaseManager } from './EquipmentShowcaseManager';
import { ImageEditorModal, type EditedImageResult } from './ImageEditorModal';
import { GalleryStudioAdmin } from './GalleryStudioAdmin';
import { RealFieldworkManager } from './RealFieldworkManager';
import { MediaLibraryManager } from './MediaLibraryManager';
import { SurveyProjectsAdminPanel } from './SurveyProjectsAdminPanel';
import { DesignAndAnimationStudio } from './DesignAndAnimationStudio';
import {
  ContactQuotationEditor,
  GalleryItemsCuratedEditor,
  HeaderFooterEditor,
  HeroIntroEditor,
  ServicesSectionEditor,
} from './WebsiteSectionEditors';
import type {
  CmsSiteConfig,
  GalleryCategoryItem,
  GalleryImageItem,
  ProcessStepItem,
  Project,
} from '../../types/platform';

export type StudioSection =
  | 'header_footer'
  | 'hero_intro'
  | 'fieldwork'
  | 'gallery'
  | 'services'
  | 'equipment'
  | 'team'
  | 'process'
  | 'gis_resources'
  | 'contact'
  | 'media_library'
  | 'design'
  | 'animation'
  | 'projects';

interface VisualAdminStudioProps {
  projects?: Project[];
  onOpenFullProjects?: () => void;
  onRefreshAll?: () => void;
}

export const VisualAdminStudio: React.FC<VisualAdminStudioProps> = ({
  projects = [],
  onOpenFullProjects,
  onRefreshAll,
}) => {
  const { pushToast, businessSettings, saveBusinessSettings, refreshCms } = useApp();
  const [section, setSection] = useState<StudioSection>('fieldwork');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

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

  // Gallery Add/Edit Modal (supports Cloud SQL + Firebase Storage/Firestore)
  const [fbMedia, setFbMedia] = useState<FirebaseGalleryMediaItem[]>([]);
  const [galleryModal, setGalleryModal] = useState<'new' | GalleryImageItem | null>(null);
  const [editingFbId, setEditingFbId] = useState<string | null>(null);
  const [galTitle, setGalTitle] = useState('');
  const [galProjectName, setGalProjectName] = useState('');
  const [galLocation, setGalLocation] = useState('');
  const [galCaption, setGalCaption] = useState('');
  const [galCategoryId, setGalCategoryId] = useState<number>(0);
  const [galPortfolioCat, setGalPortfolioCat] = useState<string>('');
  const [galSection, setGalSection] = useState<GallerySectionPlacement>('gallery');
  const [galSortOrder, setGalSortOrder] = useState<number>(10);
  const [galPublished, setGalPublished] = useState<boolean>(true);
  const [galFeatured, setGalFeatured] = useState<boolean>(false);
  const [galPreview, setGalPreview] = useState<string>('');
  const [galRawFile, setGalRawFile] = useState<File | null>(null);
  const [galUploadProgress, setGalUploadProgress] = useState<number | null>(null);
  const [galUploadPayload, setGalUploadPayload] = useState<{ base64: string; mimeType: string } | null>(null);
  const [confirmDeleteGalId, setConfirmDeleteGalId] = useState<number | null>(null);
  const [confirmDeleteFbId, setConfirmDeleteFbId] = useState<string | null>(null);
  const [dragFbId, setDragFbId] = useState<string | null>(null);
  const [dragOverFbId, setDragOverFbId] = useState<string | null>(null);
  const [fbOrderDirty, setFbOrderDirty] = useState<boolean>(false);
  const [savingOrder, setSavingOrder] = useState<boolean>(false);
  const [dragSqlId, setDragSqlId] = useState<number | null>(null);
  const [sqlOrderDirty, setSqlOrderDirty] = useState<boolean>(false);
  const [multiUploading, setMultiUploading] = useState<boolean>(false);
  const [multiSectionTarget, setMultiSectionTarget] = useState<GallerySectionPlacement>('gallery');
  const galFileRef = useRef<HTMLInputElement | null>(null);
  const multiFileRef = useRef<HTMLInputElement | null>(null);

  // Process Step Edit Modal
  const [editingStep, setEditingStep] = useState<ProcessStepItem | null>(null);
  const [stepTitle, setStepTitle] = useState('');
  const [stepShortDesc, setStepShortDesc] = useState('');
  const [stepFullDesc, setStepFullDesc] = useState('');
  const [stepPreview, setStepPreview] = useState('');
  const [stepUploadPayload, setStepUploadPayload] = useState<{ base64: string; mimeType: string } | null>(null);
  const stepFileRef = useRef<HTMLInputElement | null>(null);

  // Shared Crop/Resize/Quality Image Editor state
  const [editorTarget, setEditorTarget] = useState<{
    kind: 'gallery' | 'step';
    file: File;
  } | null>(null);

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
      setCategories(data.categories || []);
      setImages(data.images || []);
      setSteps(data.processSteps || []);
      const cloudList = await fetchAllFirestoreMediaForAdmin();
      setFbMedia(cloudList);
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

  // Legacy homepage handler removed — Hero & Company Intro are managed via HeroIntroEditor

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
    setEditingFbId(null);
    setGalTitle('');
    setGalProjectName('');
    setGalLocation('');
    setGalCaption('');
    setGalCategoryId(0);
    setGalPortfolioCat('');
    setGalSection('gallery');
    setGalSortOrder((images.length + fbMedia.length + 1) * 10);
    setGalPublished(true);
    setGalFeatured(false);
    setGalPreview('');
    setGalRawFile(null);
    setGalUploadPayload(null);
    setGalUploadProgress(null);
  };

  const openEditPhoto = (img: GalleryImageItem) => {
    setGalleryModal(img);
    setEditingFbId(null);
    setGalTitle(img.projectTitle || '');
    setGalProjectName(img.projectName || '');
    setGalLocation(img.location || '');
    setGalCaption(img.caption || '');
    setGalCategoryId(img.categoryId || categories[0]?.id || 0);
    setGalPortfolioCat(normalizeCategoryLabel(img.surveyType));
    setGalSection(
      (img.assignedSections || []).includes('field_operations') &&
        (img.assignedSections || []).includes('gallery')
        ? 'both'
        : (img.assignedSections || []).includes('field_operations')
        ? 'field_operations'
        : 'gallery'
    );
    setGalSortOrder(img.sortOrder ?? 10);
    setGalPublished(img.status !== 'draft');
    setGalPreview(img.imageUrl);
    setGalRawFile(null);
    setGalUploadPayload(null);
    setGalUploadProgress(null);
  };

  const openEditFbPhoto = (item: FirebaseGalleryMediaItem) => {
    setGalleryModal('new');
    setEditingFbId(item.id);
    setGalTitle(item.title);
    setGalProjectName('');
    setGalLocation(item.location || '');
    setGalCaption(item.caption || '');
    setGalPortfolioCat(item.category);
    setGalSection(item.section);
    setGalSortOrder(item.sortOrder);
    setGalPublished(item.published);
    setGalFeatured(Boolean(item.featured));
    setGalPreview(item.downloadUrl);
    setGalRawFile(null);
    setGalUploadPayload(null);
    setGalUploadProgress(null);
  };

  const handleGalleryFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setGalRawFile(file);
    setEditorTarget({ kind: 'gallery', file });
  };

  const handleEditorConfirm = (result: EditedImageResult) => {
    const kind = editorTarget?.kind;
    setEditorTarget(null);
    if (kind === 'gallery') {
      setGalPreview(result.preview);
      setGalUploadPayload({ base64: result.base64, mimeType: result.mimeType });
      pushToast(`Image ready (${result.width}×${result.height}, ${Math.round(result.sizeBytes / 1024)} KB)`, 'info');
    } else if (kind === 'step') {
      setStepPreview(result.preview);
      setStepUploadPayload({ base64: result.base64, mimeType: result.mimeType });
      pushToast(`Step image ready (${result.width}×${result.height}, ${Math.round(result.sizeBytes / 1024)} KB)`, 'info');
    }
  };

  const handleSaveGalleryItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!galTitle.trim()) {
      pushToast('Please enter a photo title.', 'warning');
      return;
    }
    setSaving(true);
    setGalUploadProgress(null);
    try {
      const assignedSections =
        galSection === 'both'
          ? ['gallery', 'field_operations']
          : [galSection === 'field_operations' ? 'field_operations' : 'gallery'];

      // Path A: Edit existing Firestore gallery_media item
      if (editingFbId) {
        let newDownloadUrl: string | undefined;
        let newStoragePath: string | undefined;
        let newContentType: string | undefined;
        let newSizeBytes: number | undefined;
        if (galRawFile && isFirebaseStorageConfigured()) {
          const uploaded = await uploadMediaToFirebaseStorage({
            category: galSection === 'field_operations' ? 'gallery' : 'gallery',
            file: galRawFile,
            onProgress: (p) => setGalUploadProgress(p.percent),
          });
          newDownloadUrl = uploaded.downloadUrl;
          newStoragePath = uploaded.storagePath;
          newContentType = uploaded.contentType;
          newSizeBytes = uploaded.sizeBytes;
        }
        await updateGalleryMediaDoc(editingFbId, {
          title: galTitle.trim(),
          caption: galCaption.trim(),
          category: galPortfolioCat,
          section: galSection,
          location: galLocation.trim(),
          sortOrder: galSortOrder,
          published: galPublished,
          featured: galFeatured,
          ...(newDownloadUrl ? { downloadUrl: newDownloadUrl, storagePath: newStoragePath, contentType: newContentType, sizeBytes: newSizeBytes } : {}),
        });
        invalidateGalleryCache();
        setGalleryModal(null);
        setEditingFbId(null);
        await loadStudio();
        pushToast('Updated Successfully', 'success');
        return;
      }

      if (galleryModal === 'new') {
        if (!galUploadPayload && !galRawFile) {
          pushToast('Please choose a photo to upload.', 'warning');
          setSaving(false);
          return;
        }

        // Try Firebase Cloud Storage + Firestore first when configured
        let storedInFirebase = false;
        if (galRawFile && isFirebaseStorageConfigured()) {
          try {
            const uploaded = await uploadMediaToFirebaseStorage({
              category: 'gallery',
              file: galRawFile,
              maxRetries: 0,
              onProgress: (p) => setGalUploadProgress(p.percent),
            });
            await createGalleryMediaDoc(`media_${Date.now()}`, {
              title: galTitle.trim(),
              caption: galCaption.trim(),
              category: galPortfolioCat,
              section: galSection,
              location: galLocation.trim(),
              dateOfWork: new Date().toISOString().slice(0, 10),
              downloadUrl: uploaded.downloadUrl,
              storagePath: uploaded.storagePath,
              contentType: uploaded.contentType,
              sizeBytes: uploaded.sizeBytes,
              sortOrder: galSortOrder,
              published: galPublished,
              featured: galFeatured,
            });
            storedInFirebase = true;
          } catch (fbErr) {
            // Fall back transparently to existing Cloud SQL backend if Storage bucket/billing isn't active yet
            pushToast(
              `Firebase Storage unavailable (${(fbErr as Error).message}). Saving via server database fallback…`,
              'warning'
            );
          }
        }

        if (!storedInFirebase && galUploadPayload) {
          await apiFetch('/api/admin/gallery/upload', {
            method: 'POST',
            body: JSON.stringify({
              categoryId: galCategoryId || undefined,
              projectTitle: galTitle.trim(),
              projectName: galProjectName.trim(),
              location: galLocation.trim(),
              caption: galCaption.trim(),
              surveyType: galPortfolioCat,
              sortOrder: galSortOrder,
              imageBase64: galUploadPayload.base64,
              mimeType: galUploadPayload.mimeType,
              status: galPublished ? 'published' : 'draft',
              assignedSections,
            }),
          });
        }
      } else if (galleryModal) {
        await apiFetch(`/api/admin/gallery/images/${galleryModal.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            categoryId: galCategoryId || galleryModal.categoryId,
            projectTitle: galTitle.trim(),
            projectName: galProjectName.trim(),
            location: galLocation.trim(),
            caption: galCaption.trim(),
            surveyType: galPortfolioCat,
            sortOrder: galSortOrder,
            assignedSections,
            status: galPublished ? 'published' : 'draft',
            ...(galUploadPayload
              ? { imageBase64: galUploadPayload.base64, mimeType: galUploadPayload.mimeType }
              : {}),
          }),
        });
      }
      invalidateGalleryCache();
      setGalleryModal(null);
      setEditingFbId(null);
      await loadStudio();
      pushToast('Updated Successfully', 'success');
    } catch (err) {
      pushToast((err as Error).message || 'Could not save photo.', 'error');
    } finally {
      setSaving(false);
      setGalUploadProgress(null);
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

  const handleDeleteFbItem = async (item: FirebaseGalleryMediaItem) => {
    try {
      if (item.storagePath) {
        await deleteMediaFromFirebaseStorage(item.storagePath).catch(() => undefined);
      }
      await deleteGalleryMediaDoc(item.id);
      invalidateGalleryCache();
      setConfirmDeleteFbId(null);
      await loadStudio();
      pushToast('Updated Successfully', 'success');
    } catch (err) {
      pushToast((err as Error).message || 'Could not delete Firebase media.', 'error');
    }
  };

  const handleToggleFbFeatured = async (item: FirebaseGalleryMediaItem) => {
    try {
      const nextFeatured = !item.featured;
      await updateGalleryMediaDoc(item.id, { featured: nextFeatured });
      setFbMedia((prev) => prev.map((m) => (m.id === item.id ? { ...m, featured: nextFeatured } : m)));
      invalidateGalleryCache();
      pushToast(nextFeatured ? 'Marked as featured.' : 'Removed from featured.', 'success');
    } catch (err) {
      pushToast((err as Error).message || 'Could not update featured state.', 'error');
    }
  };

  const moveFbItem = (id: string, direction: -1 | 1) => {
    setFbMedia((prev) => {
      const idx = prev.findIndex((m) => m.id === id);
      const nextIdx = idx + direction;
      if (idx < 0 || nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, moved);
      return copy.map((m, i) => ({ ...m, sortOrder: (i + 1) * 10 }));
    });
    setFbOrderDirty(true);
  };

  const handleDropFbReorder = (targetId: string) => {
    if (!dragFbId || dragFbId === targetId) {
      setDragFbId(null);
      setDragOverFbId(null);
      return;
    }
    const fromIdx = fbMedia.findIndex((m) => m.id === dragFbId);
    const toIdx = fbMedia.findIndex((m) => m.id === targetId);
    if (fromIdx < 0 || toIdx < 0) {
      setDragFbId(null);
      setDragOverFbId(null);
      return;
    }
    const reordered = [...fbMedia];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);
    const updated = reordered.map((m, idx) => ({ ...m, sortOrder: (idx + 1) * 10 }));
    setFbMedia(updated);
    setFbOrderDirty(true);
    setDragFbId(null);
    setDragOverFbId(null);
  };

  const handleSaveFbOrder = async () => {
    if (fbMedia.length === 0) return;
    setSavingOrder(true);
    try {
      await batchUpdateGallerySortOrder(fbMedia.map((m) => m.id));
      invalidateGalleryCache();
      setFbOrderDirty(false);
      pushToast('Gallery order saved across website & mobile app.', 'success');
    } catch (err) {
      pushToast((err as Error).message || 'Could not save gallery order.', 'error');
    } finally {
      setSavingOrder(false);
    }
  };

  const moveSqlItem = (id: number, direction: -1 | 1) => {
    setImages((prev) => {
      const idx = prev.findIndex((m) => m.id === id);
      const nextIdx = idx + direction;
      if (idx < 0 || nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, moved);
      return copy.map((m, i) => ({ ...m, sortOrder: i + 1 }));
    });
    setSqlOrderDirty(true);
  };

  const handleDropSqlReorder = (targetId: number) => {
    if (dragSqlId === null || dragSqlId === targetId) {
      setDragSqlId(null);
      return;
    }
    const fromIdx = images.findIndex((m) => m.id === dragSqlId);
    const toIdx = images.findIndex((m) => m.id === targetId);
    if (fromIdx < 0 || toIdx < 0) {
      setDragSqlId(null);
      return;
    }
    const reordered = [...images];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);
    setImages(reordered.map((m, i) => ({ ...m, sortOrder: i + 1 })));
    setSqlOrderDirty(true);
    setDragSqlId(null);
  };

  const handleSaveSqlOrder = async () => {
    if (images.length === 0) return;
    setSavingOrder(true);
    try {
      await apiFetch('/api/admin/gallery/images/reorder', {
        method: 'POST',
        body: JSON.stringify({ orderedIds: images.map((m) => m.id) }),
      });
      invalidateGalleryCache();
      setSqlOrderDirty(false);
      pushToast('Server gallery order saved.', 'success');
    } catch (err) {
      pushToast((err as Error).message || 'Could not save order.', 'error');
    } finally {
      setSavingOrder(false);
    }
  };

  const handleMultiFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).filter((f) =>
      ['image/jpeg', 'image/png', 'image/webp'].includes(f.type)
    );
    e.target.value = '';
    if (files.length === 0) {
      pushToast('Select one or more JPG, PNG, or WEBP images.', 'warning');
      return;
    }
    if (!isFirebaseStorageConfigured()) {
      pushToast('Firebase Storage is not configured yet. Use "Add New Photo" for single uploads.', 'warning');
      return;
    }
    setMultiUploading(true);
    let successCount = 0;
    try {
      const baseOrder = (fbMedia.length + images.length + 1) * 10;
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i];
        const uploaded = await uploadMediaToFirebaseStorage({
          category: 'gallery',
          file,
        });
        const cleanTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Survey Photograph';
        await createGalleryMediaDoc(`media_${Date.now()}_${i}`, {
          title: cleanTitle.slice(0, 120),
          caption: '',
          category: '',
          section: multiSectionTarget,
          location: '',
          dateOfWork: new Date().toISOString().slice(0, 10),
          downloadUrl: uploaded.downloadUrl,
          storagePath: uploaded.storagePath,
          contentType: uploaded.contentType,
          sizeBytes: uploaded.sizeBytes,
          sortOrder: baseOrder + i * 10,
          published: true,
          featured: false,
        });
        successCount += 1;
      }
      invalidateGalleryCache();
      await loadStudio();
      pushToast(`Uploaded ${successCount} image${successCount === 1 ? '' : 's'} to Firebase Storage.`, 'success');
    } catch (err) {
      pushToast((err as Error).message || `Uploaded ${successCount} images before an error occurred.`, 'error');
    } finally {
      setMultiUploading(false);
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

  const handleStepFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setEditorTarget({ kind: 'step', file });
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
    { id: 'fieldwork', label: 'Real Fieldwork', icon: Camera },
    { id: 'header_footer', label: 'Header & Footer', icon: LayoutTemplate },
    { id: 'hero_intro', label: 'Hero & Intro', icon: Home },
    { id: 'gallery', label: 'Gallery', icon: Images },
    { id: 'services', label: 'Services', icon: Briefcase },
    { id: 'equipment', label: 'Equipment', icon: Crosshair },
    { id: 'team', label: 'Team', icon: Users },
    { id: 'process', label: 'Process', icon: Layers },
    { id: 'gis_resources', label: 'GIS & Links', icon: MapPin },
    { id: 'contact', label: 'Contact & Quote', icon: Phone },
    { id: 'media_library', label: 'Media Library', icon: FolderOpen },
    { id: 'design', label: 'Design & Colors', icon: Palette },
    { id: 'animation', label: 'Animation', icon: Activity },
    { id: 'projects', label: 'Projects', icon: FolderKanban },
  ];

  const skipStudioSpinner =
    section !== 'gallery' && section !== 'process' && section !== 'projects';

  return (
    <div className="space-y-5">
      {/* Unified Website Control Centre Navigation */}
      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7 gap-2">
        {STUDIO_SECTIONS.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl border px-2.5 py-3 text-[11px] font-bold transition-all ${
                active
                  ? 'bg-[#181411] dark:bg-[#168BFF] border-[#181411] dark:border-[#168BFF] text-white shadow-sm'
                  : 'bg-white dark:bg-[#0A0A0A] border-[#EAD8C5] dark:border-[#242424] text-[#6E5A49] dark:text-[#A1A1AA] hover:border-[#D49B2A] hover:text-[#181411] dark:hover:text-white'
              }`}
            >
              <Icon className={`w-4 h-4 ${active ? 'text-[#D49B2A] dark:text-white' : 'text-[#B47B1B] dark:text-[#00C8FF]'}`} />
              <span className="truncate max-w-full">{item.label}</span>
            </button>
          );
        })}
      </div>

      {loading && !skipStudioSpinner ? (
        <div className="flex items-center justify-center py-12 gap-2 text-xs text-[#6E5A49]">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading Website Control Centre…
        </div>
      ) : (
        <>
          {/* 1. HEADER & FOOTER */}
          {section === 'header_footer' && <HeaderFooterEditor />}

          {/* 2. HERO & COMPANY INTRO */}
          {section === 'hero_intro' && <HeroIntroEditor />}

          {/* 3. REAL FIELDWORK MANAGER */}
          {section === 'fieldwork' && <RealFieldworkManager />}

          {/* 4. SERVICES SECTION MANAGER */}
          {section === 'services' && <ServicesSectionEditor />}

          {/* 5. CENTRALIZED MEDIA LIBRARY */}
          {section === 'media_library' && <MediaLibraryManager />}

          {/* 6. DESIGN & ANIMATION STUDIO */}
          {section === 'design' && <DesignAndAnimationStudio initialTab="design" />}
          {section === 'animation' && (
            <div className="space-y-6">
              <DesignAndAnimationStudio initialTab="animation" />
              <GalleryStudioAdmin mode="animation" />
              <GalleryStudioAdmin mode="homepage-motion" />
            </div>
          )}

          {/* 2. PROJECTS */}
          {section === 'projects' && (
            <div className="space-y-6">
              <SurveyProjectsAdminPanel />
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 shadow-sm">
                <div>
                  <h2 className="font-display text-base font-bold text-[#181411] dark:text-white">Internal Client Jobs ({projects.length})</h2>
                  <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">Open the operations tracker to manage private client milestones and field assignments.</p>
                </div>
                {onOpenFullProjects && (
                  <button
                    type="button"
                    onClick={onOpenFullProjects}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#111] px-4 py-2 text-xs font-bold text-[#181411] dark:text-white"
                  >
                    <Pencil className="w-3.5 h-3.5 text-[#D49B2A] dark:text-[#38BDF8]" />
                    Open Internal Tracker
                  </button>
                )}
              </div>
            </div>
          )}

          {/* 1B. EQUIPMENT (Leica Total Station & Trimble GPS Photos) */}
          {section === 'equipment' && <EquipmentShowcaseManager onUpdated={onRefreshAll} />}

          {/* 3. TEAM */}
          {section === 'team' && <TeamProfilesManager onUpdated={onRefreshAll} />}

          {/* 3B. GIS & LAND RESOURCES */}
          {section === 'gis_resources' && <GalleryStudioAdmin mode="gis-resources" />}

          {/* 4. GALLERY (DIRECT PHOTO & VIDEO UPLOAD + DRAG/TOUCH SORT + LAYOUT) */}
          {section === 'gallery' && (
            <div className="space-y-6">
              <AdminGalleryUploadBar
                existingCount={fbMedia.length + images.length}
                onUploaded={loadStudio}
                onToast={pushToast}
              />

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 shadow-sm">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#181411] dark:text-white">
                    Gallery &amp; Fieldwork Manager ({images.length + fbMedia.length})
                  </h2>
                  <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
                    Drag cards or use the arrow buttons to arrange photos and videos, then click Save Order to sync identically to the website and mobile app.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={multiSectionTarget}
                    onChange={(e) => setMultiSectionTarget(e.target.value as GallerySectionPlacement)}
                    aria-label="Target section for bulk upload"
                    className="rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-xs text-[#181411] dark:text-white"
                  >
                    <option value="gallery">Bulk → Gallery</option>
                    <option value="field_operations">Bulk → Real Fieldwork</option>
                    <option value="both">Bulk → Both Sections</option>
                  </select>
                  <input
                    ref={multiFileRef}
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => void handleMultiFileUpload(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={multiUploading}
                    onClick={() => multiFileRef.current?.click()}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#EAD8C5] dark:border-[#168BFF]/50 bg-[#FDF1E6] dark:bg-[#168BFF]/15 px-3.5 py-2.5 text-xs font-bold text-[#181411] dark:text-[#38BDF8] disabled:opacity-60"
                  >
                    {multiUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UploadCloud className="w-4 h-4" />}
                    {multiUploading ? 'Uploading…' : 'Firebase Multi-Upload'}
                  </button>
                  <button
                    type="button"
                    onClick={openNewPhoto}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-[#168BFF] px-4 py-2.5 text-xs font-bold text-white"
                  >
                    <Plus className="w-4 h-4 text-[#D49B2A] dark:text-white" />
                    Add &amp; Crop Photo
                  </button>
                </div>
              </div>

              {fbMedia.length > 0 && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#8C6521] dark:text-[#38BDF8]">
                      Gallery Media ({fbMedia.length}) · Drag or use ↑↓ arrows to reorder
                    </p>
                    <button
                      type="button"
                      disabled={savingOrder || !fbOrderDirty}
                      onClick={() => void handleSaveFbOrder()}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
                        fbOrderDirty
                          ? 'bg-[#0E7490] hover:bg-[#0B5F75] text-white shadow-sm'
                          : 'border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] text-[#8E7763] dark:text-[#A1A1AA] opacity-70'
                      }`}
                    >
                      {savingOrder ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                      {fbOrderDirty ? 'Save Order' : 'Order Saved'}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {fbMedia.map((item, idx) => {
                      const isVid = isVideoContentType(item.contentType, item.downloadUrl);
                      return (
                        <article
                          key={item.id}
                          draggable
                          onDragStart={() => setDragFbId(item.id)}
                          onDragOver={(e) => {
                            e.preventDefault();
                            if (dragFbId && dragFbId !== item.id) setDragOverFbId(item.id);
                          }}
                          onDragLeave={() => {
                            if (dragOverFbId === item.id) setDragOverFbId(null);
                          }}
                          onDrop={() => void handleDropFbReorder(item.id)}
                          onDragEnd={() => {
                            setDragFbId(null);
                            setDragOverFbId(null);
                          }}
                          className={`rounded-2xl border bg-white dark:bg-[#0A0A0A] overflow-hidden shadow-sm flex flex-col justify-between transition-all cursor-grab active:cursor-grabbing ${
                            dragFbId === item.id
                              ? 'border-[#D49B2A] dark:border-[#168BFF] opacity-60 scale-[0.98]'
                              : dragOverFbId === item.id
                              ? 'border-[#0E7490] ring-2 ring-[#0E7490]/40'
                              : 'border-[#EAD8C5] dark:border-[#242424]'
                          }`}
                        >
                          <div>
                            <div className="relative aspect-[4/3] w-full bg-[#F5EFE6] dark:bg-[#050505] overflow-hidden p-2 flex items-center justify-center">
                              {isVid ? (
                                <video
                                  src={item.downloadUrl}
                                  controls
                                  preload="metadata"
                                  playsInline
                                  className="h-full w-full object-contain rounded-lg bg-black"
                                />
                              ) : (
                                <img
                                  src={item.downloadUrl}
                                  alt={item.title}
                                  className="h-full w-full object-contain rounded-lg"
                                />
                              )}
                              <span
                                title="Drag to reorder"
                                className="absolute top-3 left-3 inline-flex h-7 w-7 items-center justify-center rounded-lg bg-black/60 text-white"
                              >
                                <GripVertical className="w-3.5 h-3.5" />
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (!dragFbId) void handleToggleFbFeatured(item);
                                }}
                                title={item.featured ? 'Featured (click to remove)' : 'Mark as featured'}
                                aria-label={item.featured ? 'Remove featured' : 'Mark as featured'}
                                className={`absolute top-3 right-3 inline-flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
                                  item.featured ? 'bg-amber-500 text-white' : 'bg-black/60 text-white/80 hover:text-white'
                                }`}
                              >
                                <Star className={`w-3.5 h-3.5 ${item.featured ? 'fill-white' : ''}`} />
                              </button>
                            </div>
                            <div className="p-4 space-y-1">
                              <p className="text-[11px] font-medium text-[#8C6521] dark:text-[#38BDF8]">
                                {[
                                  isVid ? 'Video' : 'Photo',
                                  normalizeCategoryLabel(item.category),
                                  item.published ? 'Published' : 'Draft',
                                  `#${idx + 1}`,
                                  item.featured ? 'Featured' : '',
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                              <h3 className="font-display text-sm font-bold text-[#181411] dark:text-white truncate">{item.title}</h3>
                              {(item.caption || item.location) && (
                                <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA] line-clamp-2">
                                  {item.caption && item.caption.trim().toLowerCase() !== item.title.trim().toLowerCase()
                                    ? item.caption
                                    : item.location}
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="border-t border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] p-3 flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveFbItem(item.id, -1)}
                              aria-label="Move earlier"
                              title="Move up"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] text-[#181411] dark:text-white disabled:opacity-35"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === fbMedia.length - 1}
                              onClick={() => moveFbItem(item.id, 1)}
                              aria-label="Move later"
                              title="Move down"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] text-[#181411] dark:text-white disabled:opacity-35"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (!dragFbId) openEditFbPhoto(item);
                              }}
                              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#181411] dark:bg-[#168BFF] px-3 py-1.5 text-xs font-bold text-white"
                            >
                              <Pencil className="w-3.5 h-3.5" /> Edit
                            </button>
                            {confirmDeleteFbId === item.id ? (
                              <div className="flex items-center gap-1">
                                <button type="button" onClick={() => void handleDeleteFbItem(item)} className="rounded-lg bg-red-600 px-2.5 py-1.5 text-[11px] font-bold text-white">Delete</button>
                                <button type="button" onClick={() => setConfirmDeleteFbId(null)} className="rounded-lg border border-[#EAD8C5] px-2 py-1.5 text-[11px]">No</button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  if (!dragFbId) setConfirmDeleteFbId(item.id);
                                }}
                                aria-label="Delete item"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] text-red-600"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              )}

              {images.length === 0 && fbMedia.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-12 text-center space-y-3">
                  <div className="mx-auto h-14 w-14 rounded-2xl bg-[#FDF1E6] dark:bg-[#111111] flex items-center justify-center text-[#B47B1B] dark:text-[#00C8FF]">
                    <Images className="w-7 h-7" />
                  </div>
                  <p className="font-display text-base font-bold text-[#181411] dark:text-white">No photos or videos published yet</p>
                  <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">Use &ldquo;Upload Images&rdquo; or &ldquo;Upload Videos&rdquo; above to add genuine surveying media.</p>
                </div>
              ) : images.length > 0 ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#8C6521] dark:text-[#38BDF8]">
                      Uploaded Server Media ({images.length}) · Drag or use ↑↓ arrows to reorder
                    </p>
                    <button
                      type="button"
                      disabled={savingOrder || !sqlOrderDirty}
                      onClick={() => void handleSaveSqlOrder()}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
                        sqlOrderDirty
                          ? 'bg-[#0E7490] hover:bg-[#0B5F75] text-white shadow-sm'
                          : 'border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] text-[#8E7763] dark:text-[#A1A1AA] opacity-70'
                      }`}
                    >
                      {savingOrder ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                      {sqlOrderDirty ? 'Save Order' : 'Order Saved'}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {images.map((img, idx) => {
                      const isVid = isVideoContentType(img.mimeType, img.imageUrl);
                      return (
                        <article
                          key={img.id}
                          draggable
                          onDragStart={() => setDragSqlId(img.id)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={() => handleDropSqlReorder(img.id)}
                          onDragEnd={() => setDragSqlId(null)}
                          className={`rounded-2xl border bg-white dark:bg-[#0A0A0A] overflow-hidden shadow-sm flex flex-col justify-between cursor-grab active:cursor-grabbing ${
                            dragSqlId === img.id
                              ? 'border-[#D49B2A] opacity-60 scale-[0.98]'
                              : 'border-[#EAD8C5] dark:border-[#242424]'
                          }`}
                        >
                          <div>
                            <div className="relative aspect-[4/3] w-full bg-[#FDF1E6] dark:bg-[#050505] overflow-hidden p-2 flex items-center justify-center">
                              {isVid ? (
                                <video
                                  src={img.imageUrl}
                                  controls
                                  preload="metadata"
                                  playsInline
                                  className="h-full w-full object-contain rounded-lg bg-black"
                                />
                              ) : (
                                <img src={img.imageUrl} alt={img.projectTitle} className="h-full w-full object-contain rounded-lg" />
                              )}
                              <span className="absolute top-3 left-3 inline-flex h-7 w-7 items-center justify-center rounded-lg bg-black/60 text-white">
                                <GripVertical className="w-3.5 h-3.5" />
                              </span>
                            </div>
                            <div className="p-4 space-y-1">
                              <p className="text-[11px] font-medium text-[#8C6521] dark:text-[#38BDF8]">
                                {[
                                  isVid ? 'Video' : 'Photo',
                                  normalizeCategoryLabel(img.surveyType),
                                  `#${idx + 1}`,
                                  img.status || 'published',
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                              <h3 className="font-display text-sm font-bold text-[#181411] dark:text-white truncate">{img.projectTitle}</h3>
                              {(img.caption || img.location) && (
                                <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA] line-clamp-2">
                                  {img.caption && img.caption.trim().toLowerCase() !== img.projectTitle.trim().toLowerCase()
                                    ? img.caption
                                    : img.location}
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="border-t border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] p-3 flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveSqlItem(img.id, -1)}
                              aria-label="Move earlier"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] text-[#181411] dark:text-white disabled:opacity-35"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === images.length - 1}
                              onClick={() => moveSqlItem(img.id, 1)}
                              aria-label="Move later"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] text-[#181411] dark:text-white disabled:opacity-35"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (dragSqlId === null) openEditPhoto(img);
                              }}
                              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#181411] dark:bg-[#168BFF] px-3 py-1.5 text-xs font-bold text-white"
                            >
                              <Pencil className="w-3.5 h-3.5" /> Edit
                            </button>
                            {confirmDeleteGalId === img.id ? (
                              <div className="flex items-center gap-1">
                                <button type="button" onClick={() => void handleDeleteGalleryItem(img.id)} className="rounded-lg bg-red-600 px-2.5 py-1.5 text-[11px] font-bold text-white">Delete</button>
                                <button type="button" onClick={() => setConfirmDeleteGalId(null)} className="rounded-lg border border-[#EAD8C5] px-2 py-1.5 text-[11px]">No</button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  if (dragSqlId === null) setConfirmDeleteGalId(img.id);
                                }}
                                aria-label="Delete item"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] text-red-600"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              <GalleryItemsCuratedEditor />
              <GalleryStudioAdmin mode="gallery-layout" />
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

          {/* 6. CONTACT & QUOTATION SETTINGS */}
          {section === 'contact' && (
            <div className="space-y-6">
              <ContactQuotationEditor />
              <form onSubmit={handleSaveContact} className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-6 space-y-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAD8C5] dark:border-[#242424] pb-4">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#181411] dark:text-white">SQL Business Directory Fallback</h2>
                    <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">Syncs company metadata used in server-generated reports and quotes.</p>
                  </div>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-[#168BFF] px-5 py-2.5 text-xs font-bold text-white"
                  >
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4 text-[#D49B2A] dark:text-white" />}
                    Sync SQL Directory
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
            </div>
          )}
        </>
      )}

      {/* Gallery Add/Edit Modal */}
      {galleryModal !== null && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 p-4 overflow-y-auto" role="dialog" aria-modal="true">
          <form onSubmit={handleSaveGalleryItem} className="w-full max-w-lg max-h-[92vh] flex flex-col rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#0A0A0A] shadow-2xl overflow-hidden my-auto">
            <div className="shrink-0 flex items-center justify-between border-b border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] px-5 py-3.5">
              <h3 className="font-display text-base font-bold text-[#181411] dark:text-white">
                {galleryModal === 'new' ? 'Add New Gallery Photo' : 'Edit Gallery Photo'}
              </h3>
              <button
                type="button"
                onClick={() => setGalleryModal(null)}
                aria-label="Close photo dialog"
                className="h-8 w-8 rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#141414] text-[#181411] dark:text-white hover:bg-[#FDF1E6] dark:hover:bg-[#1F1F1F] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 p-5 space-y-4 text-xs overflow-y-auto">
              <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] p-3 text-center space-y-2">
                {galPreview ? (
                  <img src={galPreview} alt="Preview" className="w-full aspect-[4/3] object-contain bg-[#F5EFE6] dark:bg-[#111] rounded-xl" />
                ) : (
                  <div className="w-full aspect-[4/3] rounded-xl bg-[#FDF1E6] dark:bg-[#111111] flex flex-col items-center justify-center gap-1.5 text-[#8E7763] dark:text-[#A1A1AA]">
                    <Images className="w-8 h-8" />
                    <span>No image selected</span>
                  </div>
                )}
                <input ref={galFileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={handleGalleryFileChange} className="hidden" />
                <button type="button" onClick={() => galFileRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-[#168BFF] dark:hover:bg-[#0E74E0] px-4 py-2 text-xs font-bold text-white">
                  <Upload className="w-3.5 h-3.5" /> {galPreview ? 'Replace & Crop Image' : 'Choose & Crop Photo'}
                </button>
              </div>
              <label className="block space-y-1">
                <span className="font-bold text-[#181411] dark:text-white">Photo Title *</span>
                <input required value={galTitle} onChange={(e) => setGalTitle(e.target.value)} placeholder="e.g. Boundary Survey — Pune" className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#050505] text-[#181411] dark:text-white px-3 py-2.5" />
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-bold text-[#181411] dark:text-white">Category (Optional)</span>
                  <select value={galPortfolioCat} onChange={(e) => setGalPortfolioCat(e.target.value)} className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#050505] text-[#181411] dark:text-white px-3 py-2.5">
                    <option value="">No category (optional)</option>
                    {GALLERY_PORTFOLIO_CATEGORIES.filter(Boolean).map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="font-bold text-[#181411] dark:text-white">Display Section</span>
                  <select value={galSection} onChange={(e) => setGalSection(e.target.value as GallerySectionPlacement)} className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#050505] text-[#181411] dark:text-white px-3 py-2.5">
                    <option value="gallery">Interactive Gallery Only</option>
                    <option value="field_operations">Real Fieldwork Only</option>
                    <option value="both">Gallery &amp; Real Fieldwork</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="font-bold text-[#181411] dark:text-white">Location</span>
                  <input value={galLocation} onChange={(e) => setGalLocation(e.target.value)} className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#050505] text-[#181411] dark:text-white px-3 py-2.5" />
                </label>
                <label className="block space-y-1">
                  <span className="font-bold text-[#181411] dark:text-white">Display Order</span>
                  <input type="number" min="0" max="99999" value={galSortOrder} onChange={(e) => setGalSortOrder(Number(e.target.value) || 0)} className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#050505] text-[#181411] dark:text-white px-3 py-2.5 tabular-nums" />
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2 font-semibold text-[#181411] dark:text-white cursor-pointer">
                  <input type="checkbox" checked={galPublished} onChange={(e) => setGalPublished(e.target.checked)} className="rounded" />
                  <span>Publish immediately</span>
                </label>
                <label className="flex items-center gap-2 font-semibold text-[#181411] dark:text-white cursor-pointer">
                  <input type="checkbox" checked={galFeatured} onChange={(e) => setGalFeatured(e.target.checked)} className="rounded" />
                  <span>Featured highlight</span>
                </label>
              </div>
              {galUploadProgress !== null && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-[#5B4B3D] dark:text-[#94A3B8]">
                    <span>Uploading original image to Firebase Storage…</span>
                    <span className="tabular-nums font-bold">{galUploadProgress}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#EAD8C5]/50 dark:bg-[#1E2532] overflow-hidden">
                    <div className="h-full bg-[#0E7490] transition-all" style={{ width: `${galUploadProgress}%` }} />
                  </div>
                </div>
              )}
              <label className="block space-y-1">
                <span className="font-bold text-[#181411] dark:text-white">Description / Caption</span>
                <textarea rows={2} value={galCaption} onChange={(e) => setGalCaption(e.target.value)} placeholder="Short note about this project photograph." className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#050505] text-[#181411] dark:text-white px-3 py-2.5" />
              </label>
            </div>
            <div className="shrink-0 flex justify-end gap-2 border-t border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] px-5 py-3.5">
              <button type="button" onClick={() => setGalleryModal(null)} className="rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#141414] px-4 py-2 text-xs font-semibold text-[#181411] dark:text-white">Cancel</button>
              <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-[#168BFF] dark:hover:bg-[#0E74E0] px-5 py-2 text-xs font-bold text-white disabled:opacity-60">
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5 text-[#D49B2A] dark:text-white" />}
                Save &amp; Publish
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}

      {/* Working Process Step Edit Modal */}
      {editingStep && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 p-4 overflow-y-auto" role="dialog" aria-modal="true">
          <form onSubmit={handleSaveStep} className="w-full max-w-lg max-h-[92vh] flex flex-col rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#0A0A0A] shadow-2xl overflow-hidden my-auto">
            <div className="shrink-0 flex items-center justify-between border-b border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] px-5 py-3.5">
              <h3 className="font-display text-base font-bold text-[#181411] dark:text-white">Edit Step {editingStep.stepNumber}</h3>
              <button
                type="button"
                onClick={() => setEditingStep(null)}
                aria-label="Close step dialog"
                className="h-8 w-8 rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#141414] text-[#181411] dark:text-white hover:bg-[#FDF1E6] dark:hover:bg-[#1F1F1F] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 p-5 space-y-4 text-xs overflow-y-auto">
              <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] p-3 text-center space-y-2">
                {stepPreview && <img src={stepPreview} alt="Preview" className="w-full aspect-[16/10] object-cover rounded-xl" />}
                <input ref={stepFileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={handleStepFileChange} className="hidden" />
                <button type="button" onClick={() => stepFileRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-[#168BFF] dark:hover:bg-[#0E74E0] px-4 py-2 text-xs font-bold text-white">
                  <Upload className="w-3.5 h-3.5" /> Replace &amp; Crop Image
                </button>
              </div>
              <label className="block space-y-1">
                <span className="font-bold text-[#181411] dark:text-white">Step Title</span>
                <input required value={stepTitle} onChange={(e) => setStepTitle(e.target.value)} className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#050505] text-[#181411] dark:text-white px-3 py-2.5" />
              </label>
              <label className="block space-y-1">
                <span className="font-bold text-[#181411] dark:text-white">Short Summary</span>
                <input value={stepShortDesc} onChange={(e) => setStepShortDesc(e.target.value)} className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#050505] text-[#181411] dark:text-white px-3 py-2.5" />
              </label>
              <label className="block space-y-1">
                <span className="font-bold text-[#181411] dark:text-white">Full Details</span>
                <textarea rows={3} value={stepFullDesc} onChange={(e) => setStepFullDesc(e.target.value)} className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#050505] text-[#181411] dark:text-white px-3 py-2.5" />
              </label>
            </div>
            <div className="shrink-0 flex justify-end gap-2 border-t border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] px-5 py-3.5">
              <button type="button" onClick={() => setEditingStep(null)} className="rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#141414] px-4 py-2 text-xs font-semibold text-[#181411] dark:text-white">Cancel</button>
              <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-[#168BFF] dark:hover:bg-[#0E74E0] px-5 py-2 text-xs font-bold text-white disabled:opacity-60">
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5 text-[#D49B2A] dark:text-white" />}
                Save Changes
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}

      {/* Shared Reusable Crop / Resize / Quality Editor */}
      <ImageEditorModal
        open={editorTarget !== null}
        file={editorTarget?.file || null}
        initialAspect={editorTarget?.kind === 'step' ? '16:9' : '4:3'}
        title={editorTarget?.kind === 'step' ? 'Crop & Optimize Step Image' : 'Crop & Optimize Gallery Photo'}
        onCancel={() => setEditorTarget(null)}
        onConfirm={handleEditorConfirm}
      />
    </div>
  );
};

export default VisualAdminStudio;
