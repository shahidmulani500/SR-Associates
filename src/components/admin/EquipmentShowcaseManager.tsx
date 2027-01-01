import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Box,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  FolderOpen,
  GripVertical,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useApp } from '../../contexts/AppContext';
import {
  DEFAULT_EQUIPMENT_SHOWCASE,
  DEFAULT_SOKKIA_PHOTOS,
  DEFAULT_LEICA_PHOTOS,
  DEFAULT_TRIMBLE_PHOTOS,
  getEffectiveEquipmentShowcase,
  getOrderedEquipmentList,
  isBuiltInEquipmentId,
  type BuiltInEquipmentId,
  type EquipmentInstrumentConfig,
  type EquipmentPhotoSlide,
  type EquipmentShowcaseConfig,
} from '../../config/equipmentShowcase';
import {
  DEFAULT_EQUIPMENT_CMS,
  fetchControlModule,
  publishControlModule,
} from '../../lib/websiteControlCentre';
import type { EquipmentCmsConfig } from '../../types/cmsControl';
import { MediaPickerModal } from './MediaPickerModal';

const LazyGlbEquipmentViewer = lazy(() =>
  import('../three/LazyGlbEquipmentViewer').then((m) => ({
    default: m.LazyGlbEquipmentViewer,
  }))
);

interface PersistedModelMeta {
  instrument: 'sokkia' | 'leica' | 'trimble';
  filename: string;
  format: 'glb' | 'gltf';
  mimeType: string;
  sizeBytes: number;
  updatedAt: string;
  url: string;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

async function fileToCompressedDataUrl(file: File): Promise<string> {
  const valid = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
  if (!valid.has(file.type)) {
    throw new Error('Please choose a JPG, PNG, or WebP photograph.');
  }
  const bitmap = await createImageBitmap(file);
  const maxDim = 1280;
  const scale = Math.max(bitmap.width, bitmap.height) > maxDim
    ? maxDim / Math.max(bitmap.width, bitmap.height)
    : 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('Image processing unavailable.');
  }
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.84);
}

export const EquipmentShowcaseManager: React.FC<{ onUpdated?: () => void }> = ({ onUpdated }) => {
  const { cmsConfig, refreshCms, pushToast } = useApp();
  const [draft, setDraft] = useState<EquipmentShowcaseConfig>(() =>
    getEffectiveEquipmentShowcase(cmsConfig.equipmentShowcase)
  );
  const [activeKey, setActiveKey] = useState<string>(
    () => getEffectiveEquipmentShowcase(cmsConfig.equipmentShowcase).featuredId || 'leica'
  );
  const [saving, setSaving] = useState(false);
  const [uploadingModelFor, setUploadingModelFor] = useState<BuiltInEquipmentId | null>(null);
  const [modelMeta, setModelMeta] = useState<Partial<Record<BuiltInEquipmentId, PersistedModelMeta>>>({});
  const [loadingModels, setLoadingModels] = useState(true);
  const [previewTarget, setPreviewTarget] = useState<BuiltInEquipmentId | null>(null);
  const [confirmDeleteModel, setConfirmDeleteModel] = useState<BuiltInEquipmentId | null>(null);
  const [replaceIdx, setReplaceIdx] = useState<number | null>(null);
  const [equipCms, setEquipCms] = useState<EquipmentCmsConfig>(DEFAULT_EQUIPMENT_CMS);
  const [savingLayout, setSavingLayout] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<null | { kind: 'sliderReplace'; idx: number } | { kind: 'sliderAdd' } | { kind: 'stripImage'; id: BuiltInEquipmentId }>(null);
  const [dragInstIdx, setDragInstIdx] = useState<number | null>(null);
  const [dropInstIdx, setDropInstIdx] = useState<number | null>(null);
  const [dragOrderIdx, setDragOrderIdx] = useState<number | null>(null);
  const [dropOrderIdx, setDropOrderIdx] = useState<number | null>(null);
  const [dragPhotoIdx, setDragPhotoIdx] = useState<number | null>(null);
  const [dropPhotoIdx, setDropPhotoIdx] = useState<number | null>(null);
  const [addingCustom, setAddingCustom] = useState(false);
  const [newCustomName, setNewCustomName] = useState('');
  const [newCustomManufacturer, setNewCustomManufacturer] = useState('');
  const [newCustomModel, setNewCustomModel] = useState('');
  const [newCustomCategory, setNewCustomCategory] = useState('');
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const addInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraft(getEffectiveEquipmentShowcase(cmsConfig.equipmentShowcase));
  }, [cmsConfig.equipmentShowcase]);

  useEffect(() => {
    void fetchControlModule('equipment_cms', { mode: 'published', force: true }).then(setEquipCms);
  }, []);

  const loadPersistedModels = useCallback(async () => {
    setLoadingModels(true);
    try {
      const data = await apiFetch<{ models?: PersistedModelMeta[] }>('/api/equipment/models');
      const map: Partial<Record<BuiltInEquipmentId, PersistedModelMeta>> = {};
      for (const m of data.models || []) {
        if (m.instrument === 'sokkia' || m.instrument === 'leica' || m.instrument === 'trimble') {
          map[m.instrument] = m;
        }
      }
      setModelMeta(map);
    } catch {
      setModelMeta({});
    } finally {
      setLoadingModels(false);
    }
  }, []);

  useEffect(() => {
    void loadPersistedModels();
  }, [loadPersistedModels]);

  const orderedList = getOrderedEquipmentList(draft);
  const active: EquipmentInstrumentConfig =
    orderedList.find((item) => item.id === activeKey) || draft.leica;
  const activeIsBuiltIn = isBuiltInEquipmentId(active.id);

  const updateInstrumentFor = (
    key: string,
    patch: Partial<EquipmentInstrumentConfig>
  ) => {
    setDraft((prev) => {
      if (isBuiltInEquipmentId(key)) {
        return {
          ...prev,
          [key]: {
            ...prev[key],
            ...patch,
          },
        };
      }
      return {
        ...prev,
        customInstruments: (prev.customInstruments || []).map((item) =>
          item.id === key ? { ...item, ...patch } : item
        ),
      };
    });
  };

  const updateInstrument = (patch: Partial<EquipmentInstrumentConfig>) => {
    updateInstrumentFor(active.id, patch);
  };

  const moveShowcaseOrder = (fromIdx: number, toIdx: number) => {
    const list = getOrderedEquipmentList(draft);
    if (toIdx < 0 || toIdx >= list.length || fromIdx === toIdx) return;
    const nextOrder = list.map((x) => x.id);
    const [moved] = nextOrder.splice(fromIdx, 1);
    nextOrder.splice(toIdx, 0, moved);
    setDraft((prev) => ({ ...prev, order: nextOrder }));
  };

  const handleCreateCustomEquipment = () => {
    const name = newCustomName.trim();
    if (!name) {
      pushToast('Enter an equipment name first.', 'warning');
      return;
    }
    const id = `custom-${Date.now()}`;
    const newItem: EquipmentInstrumentConfig = {
      id,
      name,
      shortName: name,
      manufacturer: newCustomManufacturer.trim(),
      model: newCustomModel.trim(),
      category: newCustomCategory.trim() || 'Survey Equipment',
      application: '',
      accuracy: '',
      capabilities: '',
      gnssCapabilities: '',
      subtitle: '',
      highlightSpecs: [],
      photos: [],
      isCustom: true,
      enable3DModel: false,
      model3DUrl: '',
    };
    setDraft((prev) => ({
      ...prev,
      customInstruments: [...(prev.customInstruments || []), newItem],
      order: [...(prev.order || ['leica', 'trimble', 'sokkia']), id],
    }));
    setActiveKey(id);
    setAddingCustom(false);
    setNewCustomName('');
    setNewCustomManufacturer('');
    setNewCustomModel('');
    setNewCustomCategory('');
    pushToast('Custom equipment added — add photos & details, then click Save & Publish.', 'info');
  };

  const handleDeleteCustomEquipment = (id: string) => {
    if (isBuiltInEquipmentId(id)) return;
    setDraft((prev) => {
      const nextCustom = (prev.customInstruments || []).filter((item) => item.id !== id);
      const nextOrder = (prev.order || ['leica', 'trimble', 'sokkia']).filter((x) => x !== id);
      const nextFeatured = prev.featuredId === id ? nextOrder[0] || 'leica' : prev.featuredId;
      return {
        ...prev,
        customInstruments: nextCustom,
        order: nextOrder,
        featuredId: nextFeatured,
      };
    });
    if (activeKey === id) setActiveKey('leica');
    pushToast('Custom equipment removed — click Save & Publish to apply live.', 'info');
  };

  const persistShowcaseConfig = async (nextConfig: EquipmentShowcaseConfig, successMessage: string) => {
    await apiFetch('/api/admin/cms/config', {
      method: 'PATCH',
      body: JSON.stringify({
        config: { equipmentShowcase: nextConfig },
        publishNow: true,
      }),
    });
    await refreshCms();
    onUpdated?.();
    pushToast(successMessage, 'success');
  };

  const updatePhoto = (index: number, patch: Partial<EquipmentPhotoSlide>) => {
    const nextPhotos = active.photos.map((p, i) => (i === index ? { ...p, ...patch } : p));
    updateInstrument({ photos: nextPhotos });
  };

  const movePhoto = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= active.photos.length) return;
    const next = [...active.photos];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    updateInstrument({ photos: next });
  };

  const deletePhoto = (index: number) => {
    if (activeIsBuiltIn && active.photos.length <= 1) {
      pushToast('Keep at least 1 photograph for this instrument.', 'warning');
      return;
    }
    updateInstrument({ photos: active.photos.filter((_, i) => i !== index) });
  };

  const handleReplaceFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || replaceIdx === null) return;
    try {
      const dataUrl = await fileToCompressedDataUrl(file);
      updatePhoto(replaceIdx, { url: dataUrl });
      pushToast('Photo replaced — click Save & Publish to apply live.', 'info');
    } catch (err) {
      pushToast((err as Error).message || 'Could not read image.', 'error');
    } finally {
      setReplaceIdx(null);
    }
  };

  const handleAddFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await fileToCompressedDataUrl(file);
      const newSlide: EquipmentPhotoSlide = {
        id: `${active.id}-${Date.now()}`,
        url: dataUrl,
        title: `${active.shortName} Photo ${active.photos.length + 1}`,
        caption: `Real field photograph of ${active.name}.`,
      };
      updateInstrument({ photos: [...active.photos, newSlide] });
      pushToast('New photo added — click Save & Publish to apply live.', 'info');
    } catch (err) {
      pushToast((err as Error).message || 'Could not read image.', 'error');
    }
  };

  const handleResetDefaults = () => {
    if (!isBuiltInEquipmentId(active.id)) {
      pushToast('Reset applies to built-in instruments (Leica, Trimble, SOKKIA).', 'info');
      return;
    }
    const defaultPhotos =
      active.id === 'sokkia'
        ? DEFAULT_SOKKIA_PHOTOS
        : active.id === 'leica'
        ? DEFAULT_LEICA_PHOTOS
        : DEFAULT_TRIMBLE_PHOTOS;
    const defaultInst = DEFAULT_EQUIPMENT_SHOWCASE[active.id];
    updateInstrument({
      name: defaultInst.name,
      manufacturer: defaultInst.manufacturer,
      model: defaultInst.model,
      category: defaultInst.category,
      application: defaultInst.application,
      capabilities: defaultInst.capabilities,
      gnssCapabilities: defaultInst.gnssCapabilities,
      subtitle: defaultInst.subtitle,
      photos: defaultPhotos,
    });
    pushToast(`Restored default ${defaultPhotos.length} photo(s) — click Save & Publish to apply.`, 'info');
  };

  const handleSavePublish = async () => {
    setSaving(true);
    try {
      await persistShowcaseConfig(draft, 'Updated Successfully');
    } catch (err) {
      pushToast((err as Error).message || 'Could not save equipment showcase.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUpload3DModel = async (key: 'sokkia' | 'leica' | 'trimble', file: File) => {
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.glb') && !lower.endsWith('.gltf')) {
      pushToast('Please choose a valid .glb or .gltf 3D model file.', 'error');
      return;
    }
    if (file.size < 16) {
      pushToast('Selected file appears empty.', 'error');
      return;
    }
    if (file.size > 16 * 1024 * 1024) {
      pushToast('3D model file must be 16 MB or smaller.', 'error');
      return;
    }

    setUploadingModelFor(key);
    try {
      const data = await apiFetch<{
        ok: boolean;
        url: string;
        filename: string;
        sizeBytes: number;
        format: 'glb' | 'gltf';
        mimeType: string;
        updatedAt: string;
        instrument: 'sokkia' | 'leica' | 'trimble';
      }>(`/api/admin/equipment/model/${key}`, {
        method: 'POST',
        headers: {
          'Content-Type': lower.endsWith('.gltf') ? 'model/gltf+json' : 'model/gltf-binary',
          'X-Model-Filename': encodeURIComponent(file.name),
        },
        body: file,
      });

      const nextMeta: PersistedModelMeta = {
        instrument: key,
        filename: data.filename,
        format: data.format,
        mimeType: data.mimeType,
        sizeBytes: data.sizeBytes,
        updatedAt: data.updatedAt,
        url: data.url,
      };
      setModelMeta((prev) => ({ ...prev, [key]: nextMeta }));

      const updatedDraft: EquipmentShowcaseConfig = {
        ...draft,
        [key]: {
          ...draft[key],
          model3DUrl: data.url,
          enable3DModel: true,
        },
      };
      setDraft(updatedDraft);
      await persistShowcaseConfig(
        updatedDraft,
        `${
          key === 'sokkia'
            ? 'SOKKIA Auto Level'
            : key === 'leica'
            ? 'Leica TS10'
            : 'Trimble GPS'
        } 3D model uploaded & enabled`
      );
    } catch (err) {
      pushToast((err as Error).message || 'Could not upload 3D model.', 'error');
    } finally {
      setUploadingModelFor(null);
    }
  };

  const handleToggleModelEnabled = async (key: 'sokkia' | 'leica' | 'trimble', enabled: boolean) => {
    const targetUrl = draft[key].model3DUrl?.trim() || modelMeta[key]?.url || '';
    if (enabled && !targetUrl) {
      pushToast('Upload a valid .glb / .gltf file or enter a model URL first.', 'warning');
      return;
    }
    const updatedDraft: EquipmentShowcaseConfig = {
      ...draft,
      [key]: {
        ...draft[key],
        model3DUrl: targetUrl,
        enable3DModel: enabled,
      },
    };
    setDraft(updatedDraft);
    setSaving(true);
    try {
      await persistShowcaseConfig(
        updatedDraft,
        enabled ? '3D View enabled on website & app' : '3D View disabled (Photo View only)'
      );
    } catch (err) {
      pushToast((err as Error).message || 'Could not update 3D View state.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteModel = async (key: 'sokkia' | 'leica' | 'trimble') => {
    setSaving(true);
    try {
      await apiFetch(`/api/admin/equipment/model/${key}`, { method: 'DELETE' });
      setModelMeta((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
      const updatedDraft: EquipmentShowcaseConfig = {
        ...draft,
        [key]: {
          ...draft[key],
          model3DUrl: '',
          enable3DModel: false,
        },
      };
      setDraft(updatedDraft);
      setConfirmDeleteModel(null);
      if (previewTarget === key) setPreviewTarget(null);
      await persistShowcaseConfig(updatedDraft, '3D model deleted successfully');
    } catch (err) {
      pushToast((err as Error).message || 'Could not remove 3D model.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const previewUrl = previewTarget
    ? draft[previewTarget].model3DUrl?.trim() || modelMeta[previewTarget]?.url || ''
    : '';

  return (
    <div className="space-y-6">
      <input
        ref={replaceInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => void handleReplaceFile(e)}
        className="hidden"
      />
      <input
        ref={addInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => void handleAddFile(e)}
        className="hidden"
      />

      {/* Section Visibility & Instrument Order (Hero + Calibrated Strip) */}
      <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 space-y-4 shadow-sm text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAD8C5] dark:border-[#242424] pb-3">
          <div>
            <h2 className="font-display text-base font-bold text-[#181411] dark:text-white">
              Equipment Section Visibility &amp; Display Order
            </h2>
            <p className="text-[#6E5A49] dark:text-[#A1A1AA]">
              Control which instruments appear in the Hero vertical sliders and the Calibrated Equipment Strip, and reorder them.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-1.5 font-semibold">
              <input
                type="checkbox"
                checked={equipCms.heroSectionVisible}
                onChange={(e) => setEquipCms({ ...equipCms, heroSectionVisible: e.target.checked })}
              />
              Hero Equipment Visible
            </label>
            <label className="inline-flex items-center gap-1.5 font-semibold">
              <input
                type="checkbox"
                checked={equipCms.stripVisible}
                onChange={(e) => setEquipCms({ ...equipCms, stripVisible: e.target.checked })}
              />
              Strip Visible
            </label>
            <button
              type="button"
              disabled={savingLayout}
              onClick={async () => {
                setSavingLayout(true);
                try {
                  await publishControlModule('equipment_cms', equipCms, 'Updated Equipment visibility & order');
                  pushToast('Equipment layout & order published live!', 'success');
                } finally {
                  setSavingLayout(false);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#181411] dark:bg-[#168BFF] px-3.5 py-2 font-bold text-white"
            >
              {savingLayout ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              Publish Layout
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          {[...equipCms.instruments]
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .map((inst, idx, arr) => (
              <div
                key={inst.id}
                draggable
                onDragStart={() => setDragInstIdx(idx)}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDropInstIdx(idx);
                }}
                onDragLeave={() => setDropInstIdx((cur) => (cur === idx ? null : cur))}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragInstIdx !== null && dragInstIdx !== idx) {
                    const copy = [...arr];
                    const [m] = copy.splice(dragInstIdx, 1);
                    copy.splice(idx, 0, m);
                    setEquipCms({
                      ...equipCms,
                      instruments: copy.map((x, i) => ({ ...x, sortOrder: i + 1 })),
                    });
                  }
                  setDragInstIdx(null);
                  setDropInstIdx(null);
                }}
                onDragEnd={() => {
                  setDragInstIdx(null);
                  setDropInstIdx(null);
                }}
                className={`rounded-xl border bg-[#FFFDF9] dark:bg-[#0F0F0F] p-3 space-y-2.5 cursor-grab active:cursor-grabbing transition-all ${
                  dropInstIdx === idx && dragInstIdx !== idx
                    ? 'border-[#B47B1B] dark:border-[#38BDF8] ring-2 ring-[#B47B1B]/35'
                    : dragInstIdx === idx
                    ? 'opacity-45 border-dashed border-[#B47B1B]'
                    : 'border-[#EAD8C5] dark:border-[#242424]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 font-display text-sm font-bold text-[#181411] dark:text-white uppercase">
                    <GripVertical className="w-3.5 h-3.5 text-[#8E7763]" />#{idx + 1} · {inst.id === 'leica' ? 'Leica TS10' : inst.id}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => {
                        const copy = [...arr];
                        const [m] = copy.splice(idx, 1);
                        copy.splice(idx - 1, 0, m);
                        setEquipCms({
                          ...equipCms,
                          instruments: copy.map((x, i) => ({ ...x, sortOrder: i + 1 })),
                        });
                      }}
                      className="h-7 w-7 inline-flex items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#242424] disabled:opacity-35"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === arr.length - 1}
                      onClick={() => {
                        const copy = [...arr];
                        const [m] = copy.splice(idx, 1);
                        copy.splice(idx + 1, 0, m);
                        setEquipCms({
                          ...equipCms,
                          instruments: copy.map((x, i) => ({ ...x, sortOrder: i + 1 })),
                        });
                      }}
                      className="h-7 w-7 inline-flex items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#242424] disabled:opacity-35"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setEquipCms({
                        ...equipCms,
                        instruments: equipCms.instruments.map((x) =>
                          x.id === inst.id ? { ...x, visibleOnHero: !x.visibleOnHero } : x
                        ),
                      })
                    }
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-semibold ${
                      inst.visibleOnHero ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-zinc-200 dark:bg-zinc-800'
                    }`}
                  >
                    {inst.visibleOnHero ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />} Hero
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setEquipCms({
                        ...equipCms,
                        instruments: equipCms.instruments.map((x) =>
                          x.id === inst.id ? { ...x, visibleOnStrip: !x.visibleOnStrip } : x
                        ),
                      })
                    }
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-semibold ${
                      inst.visibleOnStrip ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-zinc-200 dark:bg-zinc-800'
                    }`}
                  >
                    {inst.visibleOnStrip ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />} Strip
                  </button>
                  <button
                    type="button"
                    onClick={() => setPickerTarget({ kind: 'stripImage', id: inst.id })}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#EAD8C5] dark:border-[#242424] px-2 py-1 font-semibold"
                  >
                    <FolderOpen className="w-3 h-3" /> Strip Photo
                  </button>
                </div>
                <input
                  value={inst.stripTitle}
                  onChange={(e) =>
                    setEquipCms({
                      ...equipCms,
                      instruments: equipCms.instruments.map((x) =>
                        x.id === inst.id ? { ...x, stripTitle: e.target.value } : x
                      ),
                    })
                  }
                  className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] px-2.5 py-1.5 font-semibold"
                />
              </div>
            ))}
        </div>
      </div>

      {/* Dedicated Separate 3D Model Management Panel for Leica & Trimble */}
      <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="h-10 w-10 rounded-xl bg-sky-100 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 flex items-center justify-center shrink-0">
              <Box className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-display text-lg font-bold text-[#181411] dark:text-white">
                Interactive 3D Models (.glb / .gltf)
              </h2>
              <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
                3D View appears on the public showcase only when a verified .glb or .gltf model file is uploaded and enabled for an instrument. Real photographs are always shown otherwise.
              </p>
            </div>
          </div>
          {loadingModels && (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#6E5A49] dark:text-[#A1A1AA]">
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Checking saved models…
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {(['sokkia', 'leica', 'trimble'] as const).map((key) => {
            const inst = draft[key];
            const meta = modelMeta[key];
            const resolvedUrl = inst.model3DUrl?.trim() || meta?.url || '';
            const hasModel = Boolean(resolvedUrl);
            const isUploading = uploadingModelFor === key;
            const isEnabled = Boolean(inst.enable3DModel && hasModel);
            const label =
              key === 'sokkia'
                ? 'SOKKIA Auto Level 3D Model'
                : key === 'leica'
                ? 'Leica TS10 3D Model'
                : 'Trimble GPS 3D Model';

            return (
              <article
                key={key}
                className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] p-4 space-y-3.5 flex flex-col justify-between"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-display text-sm font-bold text-[#181411] dark:text-white">
                        {label}
                      </h3>
                      <p className="text-[11px] text-[#6E5A49] dark:text-[#A1A1AA]">
                        Supports valid .glb or .gltf files up to 16 MB
                      </p>
                    </div>
                    <span
                      className={`shrink-0 inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-bold border ${
                        isEnabled
                          ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                          : hasModel
                          ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300'
                          : 'bg-white dark:bg-[#0A0A0A] border-[#EAD8C5] dark:border-[#242424] text-[#6E5A49] dark:text-[#A1A1AA]'
                      }`}
                    >
                      {isEnabled ? (
                        <>
                          <CheckCircle2 className="w-3 h-3" /> Active on Site
                        </>
                      ) : hasModel ? (
                        'Uploaded · Hidden'
                      ) : (
                        'Photo Only'
                      )}
                    </span>
                  </div>

                  {meta ? (
                    <div className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] px-3 py-2 text-[11px] space-y-0.5">
                      <p className="font-bold text-[#181411] dark:text-white truncate">
                        {meta.filename}
                      </p>
                      <p className="text-[#6E5A49] dark:text-[#A1A1AA] tabular-nums">
                        {meta.format.toUpperCase()} · {formatBytes(meta.sizeBytes)} · Updated{' '}
                        {new Date(meta.updatedAt).toLocaleDateString()}
                      </p>
                    </div>
                  ) : hasModel ? (
                    <div className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] px-3 py-2 text-[11px] text-[#6E5A49] dark:text-[#A1A1AA] truncate">
                      External URL: {resolvedUrl}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-[#EAD8C5] dark:border-[#242424] bg-white/60 dark:bg-[#0A0A0A] px-3 py-3 text-[11px] text-[#6E5A49] dark:text-[#A1A1AA]">
                      No verified 3D model uploaded yet. The public showcase displays real photographs only until a .glb / .gltf file is uploaded and enabled.
                    </div>
                  )}
                </div>

                <div className="space-y-2.5 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <label
                      className={`inline-flex items-center gap-1.5 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-[#168BFF] px-3.5 py-2 text-xs font-bold text-white transition-colors ${
                        isUploading || saving ? 'opacity-60 pointer-events-none' : 'cursor-pointer'
                      }`}
                    >
                      {isUploading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5 text-[#D49B2A] dark:text-white" />
                      )}
                      <span>
                        {isUploading
                          ? 'Uploading…'
                          : hasModel
                          ? 'Replace Model'
                          : 'Upload .GLB / .GLTF'}
                      </span>
                      <input
                        type="file"
                        accept=".glb,.gltf,model/gltf-binary,model/gltf+json"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (file) void handleUpload3DModel(key, file);
                        }}
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() => setPreviewTarget(key)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] px-3 py-2 text-xs font-bold text-[#181411] dark:text-white hover:border-[#D49B2A] dark:hover:border-[#168BFF]"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#00C8FF]" />
                      Preview 3D
                    </button>

                    {hasModel && (
                      <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] px-3 py-2 text-[11px] font-bold text-[#181411] dark:text-white cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isEnabled}
                          disabled={saving}
                          onChange={(e) => void handleToggleModelEnabled(key, e.target.checked)}
                          className="h-3.5 w-3.5 accent-[#181411] dark:accent-[#168BFF]"
                        />
                        {isEnabled ? 'Enabled' : 'Disabled'}
                      </label>
                    )}

                    {hasModel &&
                      (confirmDeleteModel === key ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => void handleDeleteModel(key)}
                            className="rounded-xl bg-red-600 px-3 py-2 text-[11px] font-bold text-white"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteModel(null)}
                            className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] px-2.5 py-2 text-[11px] font-semibold"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => setConfirmDeleteModel(key)}
                          className="inline-flex items-center gap-1 rounded-xl border border-red-300 dark:border-red-500/40 px-3 py-2 text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      ))}
                  </div>

                  <input
                    value={inst.model3DUrl || ''}
                    onChange={(e) => updateInstrumentFor(key, { model3DUrl: e.target.value })}
                    placeholder="Uploaded model URL (auto-filled) or optional hosted .glb/.gltf URL"
                    className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] px-3 py-1.5 text-[11px]"
                  />
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Top Controls Bar for Equipment Showcase */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 shadow-sm">
        <div>
          <h2 className="font-display text-lg font-bold text-[#181411] dark:text-white">
            Featured Equipment &amp; Specifications ({orderedList.length} instruments)
          </h2>
          <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
            Choose the featured default instrument, reorder display sequence, add custom equipment, edit verified specs, and manage photographs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAddingCustom((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#111111] px-3.5 py-2 text-xs font-bold text-[#181411] dark:text-white hover:border-[#D49B2A]"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Equipment
          </button>
          <button
            type="button"
            onClick={() => addInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#111111] px-3.5 py-2 text-xs font-bold text-[#181411] dark:text-white hover:border-[#D49B2A]"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Photo
          </button>
          {activeIsBuiltIn && (
            <button
              type="button"
              onClick={handleResetDefaults}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] px-3.5 py-2 text-xs font-semibold text-[#6E5A49] dark:text-[#A1A1AA] hover:text-[#181411] dark:hover:text-white"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Defaults
            </button>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSavePublish()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-[#168BFF] px-5 py-2 text-xs font-bold text-white shadow-sm"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4 text-[#D49B2A] dark:text-white" />}
            Save &amp; Publish
          </button>
        </div>
      </div>

      {/* Inline Add Custom Equipment Creator */}
      {addingCustom && (
        <div className="rounded-2xl border border-[#D49B2A]/50 bg-[#FFFDF8] dark:bg-[#0F0F0F] p-5 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-[#181411] dark:text-white">
              Add New Survey Equipment
            </h3>
            <button
              type="button"
              onClick={() => setAddingCustom(false)}
              className="h-8 w-8 rounded-lg border border-[#EAD8C5] dark:border-[#242424] flex items-center justify-center"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              value={newCustomName}
              onChange={(e) => setNewCustomName(e.target.value)}
              placeholder="Equipment name *"
              className="rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] px-3 py-2"
            />
            <input
              value={newCustomManufacturer}
              onChange={(e) => setNewCustomManufacturer(e.target.value)}
              placeholder="Manufacturer"
              className="rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] px-3 py-2"
            />
            <input
              value={newCustomModel}
              onChange={(e) => setNewCustomModel(e.target.value)}
              placeholder="Model"
              className="rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] px-3 py-2"
            />
            <input
              value={newCustomCategory}
              onChange={(e) => setNewCustomCategory(e.target.value)}
              placeholder="Category (e.g. Drone / LiDAR)"
              className="rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAddingCustom(false)}
              className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] px-3.5 py-2 font-semibold"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleCreateCustomEquipment}
              className="rounded-xl bg-[#181411] dark:bg-[#168BFF] px-4 py-2 font-bold text-white"
            >
              Create Equipment
            </button>
          </div>
        </div>
      )}

      {/* Drag-and-Drop Instrument Selector & Featured Picker */}
      <div className="flex flex-wrap gap-2">
        {orderedList.map((item, idx) => {
          const isSelected = active.id === item.id;
          const isFeatured = draft.featuredId === item.id;
          return (
            <div
              key={item.id}
              draggable
              onDragStart={() => setDragOrderIdx(idx)}
              onDragOver={(e) => {
                e.preventDefault();
                setDropOrderIdx(idx);
              }}
              onDragLeave={() => setDropOrderIdx((cur) => (cur === idx ? null : cur))}
              onDrop={(e) => {
                e.preventDefault();
                if (dragOrderIdx !== null && dragOrderIdx !== idx) {
                  moveShowcaseOrder(dragOrderIdx, idx);
                }
                setDragOrderIdx(null);
                setDropOrderIdx(null);
              }}
              onDragEnd={() => {
                setDragOrderIdx(null);
                setDropOrderIdx(null);
              }}
              className={`inline-flex items-center gap-1 rounded-2xl border p-1 cursor-grab active:cursor-grabbing transition-all ${
                dropOrderIdx === idx && dragOrderIdx !== idx
                  ? 'border-[#B47B1B] ring-2 ring-[#B47B1B]/35'
                  : isSelected
                  ? 'border-[#181411] dark:border-[#168BFF] bg-white dark:bg-[#0A0A0A]'
                  : 'border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A]'
              }`}
            >
              <button
                type="button"
                onClick={() => setActiveKey(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all ${
                  isSelected
                    ? 'bg-[#181411] dark:bg-[#168BFF] text-white shadow-sm'
                    : 'text-[#6E5A49] dark:text-[#A1A1AA] hover:text-[#181411] dark:hover:text-white'
                }`}
              >
                <GripVertical className="w-3.5 h-3.5 opacity-60" />
                {isFeatured && <Star className="w-3.5 h-3.5 text-[#D4B07A] fill-[#D4B07A]" />}
                <span>
                  {item.name} ({item.photos.length})
                </span>
              </button>
              <div className="flex items-center">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveShowcaseOrder(idx, idx - 1)}
                  title="Move earlier"
                  className="h-9 w-9 sm:h-7 sm:w-7 inline-flex items-center justify-center rounded-lg hover:bg-[#FFF9F2] dark:hover:bg-[#161616] disabled:opacity-30"
                >
                  <ArrowUp className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  disabled={idx === orderedList.length - 1}
                  onClick={() => moveShowcaseOrder(idx, idx + 1)}
                  title="Move later"
                  className="h-9 w-9 sm:h-7 sm:w-7 inline-flex items-center justify-center rounded-lg hover:bg-[#FFF9F2] dark:hover:bg-[#161616] disabled:opacity-30"
                >
                  <ArrowDown className="w-3 h-3" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Selected Instrument Details & Verified Technical Specifications Editor */}
      <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 space-y-4 shadow-sm text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAD8C5] dark:border-[#242424] pb-3">
          <div>
            <h3 className="font-display text-base font-bold text-[#181411] dark:text-white">
              {active.name} — Details &amp; Verified Specifications
            </h3>
            <p className="text-[#6E5A49] dark:text-[#A1A1AA]">
              Only filled specification fields appear on the public showcase. Leave Accuracy blank unless verified by manufacturer datasheet.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDraft((prev) => ({ ...prev, featuredId: active.id }))}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold border transition-colors ${
                draft.featuredId === active.id
                  ? 'border-[#D4B07A] bg-[#D4B07A]/20 text-[#8A611C] dark:text-[#F3D9AD]'
                  : 'border-[#EAD8C5] dark:border-[#242424] text-[#6E5A49] dark:text-[#A1A1AA] hover:border-[#D4B07A]'
              }`}
            >
              <Star className={`w-3.5 h-3.5 ${draft.featuredId === active.id ? 'fill-[#D4B07A] text-[#D4B07A]' : ''}`} />
              {draft.featuredId === active.id ? 'Featured Default' : 'Set as Featured'}
            </button>
            {!activeIsBuiltIn && (
              <button
                type="button"
                onClick={() => handleDeleteCustomEquipment(active.id)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 dark:border-red-500/40 px-3 py-2 font-bold text-red-600 dark:text-red-400"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Equipment
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <label className="space-y-1">
            <span className="font-semibold text-[#6E5A49] dark:text-[#A1A1AA]">Display Name</span>
            <input
              value={active.name}
              onChange={(e) => updateInstrument({ name: e.target.value })}
              className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-[#6E5A49] dark:text-[#A1A1AA]">Short Selector Label</span>
            <input
              value={active.shortName}
              onChange={(e) => updateInstrument({ shortName: e.target.value })}
              className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-[#6E5A49] dark:text-[#A1A1AA]">Category</span>
            <input
              value={active.category || ''}
              onChange={(e) => updateInstrument({ category: e.target.value })}
              placeholder="e.g. Total Stations"
              className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-[#6E5A49] dark:text-[#A1A1AA]">Manufacturer</span>
            <input
              value={active.manufacturer || ''}
              onChange={(e) => updateInstrument({ manufacturer: e.target.value })}
              placeholder="e.g. Leica Geosystems"
              className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-[#6E5A49] dark:text-[#A1A1AA]">Model</span>
            <input
              value={active.model || ''}
              onChange={(e) => updateInstrument({ model: e.target.value })}
              placeholder="e.g. TS10"
              className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-[#6E5A49] dark:text-[#A1A1AA]">Accuracy (optional verified)</span>
            <input
              value={active.accuracy || ''}
              onChange={(e) => updateInstrument({ accuracy: e.target.value })}
              placeholder="Leave blank if unverified"
              className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
            />
          </label>
          <label className="space-y-1 sm:col-span-2 lg:col-span-1">
            <span className="font-semibold text-[#6E5A49] dark:text-[#A1A1AA]">Primary Application</span>
            <input
              value={active.application || ''}
              onChange={(e) => updateInstrument({ application: e.target.value })}
              placeholder="Field use cases"
              className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-[#6E5A49] dark:text-[#A1A1AA]">Measurement Capabilities</span>
            <input
              value={active.capabilities || ''}
              onChange={(e) => updateInstrument({ capabilities: e.target.value })}
              placeholder="Key verified capability"
              className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-[#6E5A49] dark:text-[#A1A1AA]">GNSS Capabilities (if applicable)</span>
            <input
              value={active.gnssCapabilities || ''}
              onChange={(e) => updateInstrument({ gnssCapabilities: e.target.value })}
              placeholder="Optional GNSS workflow"
              className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
            />
          </label>
          <label className="space-y-1 sm:col-span-2 lg:col-span-3">
            <span className="font-semibold text-[#6E5A49] dark:text-[#A1A1AA]">Description</span>
            <textarea
              rows={2}
              value={active.subtitle}
              onChange={(e) => updateInstrument({ subtitle: e.target.value })}
              placeholder="Concise professional description"
              className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
            />
          </label>
        </div>
      </div>

      {/* Ordered Visual Photo Cards (Mouse Drag-and-Drop + Touch Arrows) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {active.photos.map((photo, idx) => (
          <article
            key={photo.id}
            draggable
            onDragStart={() => setDragPhotoIdx(idx)}
            onDragOver={(e) => {
              e.preventDefault();
              setDropPhotoIdx(idx);
            }}
            onDragLeave={() => setDropPhotoIdx((cur) => (cur === idx ? null : cur))}
            onDrop={(e) => {
              e.preventDefault();
              if (dragPhotoIdx !== null && dragPhotoIdx !== idx) {
                const next = [...active.photos];
                const [item] = next.splice(dragPhotoIdx, 1);
                next.splice(idx, 0, item);
                updateInstrument({ photos: next });
              }
              setDragPhotoIdx(null);
              setDropPhotoIdx(null);
            }}
            onDragEnd={() => {
              setDragPhotoIdx(null);
              setDropPhotoIdx(null);
            }}
            className={`rounded-2xl border bg-white dark:bg-[#0A0A0A] overflow-hidden shadow-sm flex flex-col cursor-grab active:cursor-grabbing transition-all ${
              dropPhotoIdx === idx && dragPhotoIdx !== idx
                ? 'border-[#B47B1B] dark:border-[#38BDF8] ring-2 ring-[#B47B1B]/35'
                : dragPhotoIdx === idx
                ? 'opacity-45 border-dashed border-[#B47B1B]'
                : 'border-[#EAD8C5] dark:border-[#242424]'
            }`}
          >
            <div className="relative h-52 w-full bg-[#111216] border-b border-[#EAD8C5] dark:border-[#242424] flex items-center justify-center overflow-hidden">
              <img
                src={photo.url}
                alt={photo.title}
                className="h-full w-full object-contain object-center pointer-events-none"
              />
              <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-lg bg-[#181411] px-2 py-0.5 text-[10px] font-bold text-[#D49B2A] tabular-nums">
                <GripVertical className="w-3 h-3" />#{idx + 1}
              </span>
            </div>

            <div className="p-3.5 space-y-2.5 text-xs flex-1">
              <input
                value={photo.title}
                onChange={(e) => updatePhoto(idx, { title: e.target.value })}
                placeholder="Photo title"
                className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-2.5 py-1.5 font-semibold"
              />
              <textarea
                rows={2}
                value={photo.caption}
                onChange={(e) => updatePhoto(idx, { caption: e.target.value })}
                placeholder="Short description"
                className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-2.5 py-1.5"
              />
            </div>

            <div className="flex items-center justify-between gap-1.5 border-t border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] p-2.5">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => movePhoto(idx, -1)}
                  title="Move earlier"
                  className="h-8 w-8 rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] flex items-center justify-center disabled:opacity-35"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === active.photos.length - 1}
                  onClick={() => movePhoto(idx, 1)}
                  title="Move later"
                  className="h-8 w-8 rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] flex items-center justify-center disabled:opacity-35"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setReplaceIdx(idx);
                  replaceInputRef.current?.click();
                }}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-[#181411] dark:bg-[#168BFF] px-2.5 py-1.5 text-[11px] font-bold text-white"
              >
                <Upload className="w-3 h-3" />
                Replace
              </button>
              <button
                type="button"
                onClick={() => setPickerTarget({ kind: 'sliderReplace', idx })}
                title="Pick from Media Library"
                className="h-8 w-8 rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] flex items-center justify-center"
              >
                <FolderOpen className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => deletePhoto(idx)}
                title="Remove photo"
                className="h-8 w-8 rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] text-red-600 flex items-center justify-center"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </article>
        ))}
      </div>

      {/* In-Admin Interactive 3D Preview Modal (supports custom .glb/.gltf & built-in 3D model) */}
      {previewTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Preview ${draft[previewTarget].name} 3D model`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setPreviewTarget(null)}
        >
          <div
            className="w-full max-w-3xl rounded-3xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505]">
              <div>
                <h3 className="font-display text-base font-bold text-[#181411] dark:text-white">
                  3D Preview — {draft[previewTarget].name}
                </h3>
                <p className="text-[11px] text-[#6E5A49] dark:text-[#A1A1AA]">
                  {previewUrl
                    ? modelMeta[previewTarget]?.filename || previewUrl
                    : 'Built-in interactive 3D equipment model'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewTarget(null)}
                aria-label="Close 3D preview"
                className="h-9 w-9 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] flex items-center justify-center text-[#181411] dark:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="h-[420px] w-full p-3">
              <Suspense
                fallback={
                  <div className="h-full w-full flex flex-col items-center justify-center gap-2 text-xs font-semibold text-[#6E5A49] dark:text-[#A1A1AA]">
                    <Loader2 className="w-5 h-5 animate-spin text-[#B47B1B] dark:text-[#00C8FF]" />
                    Loading 3D preview…
                  </div>
                }
              >
                {previewUrl ? (
                  <LazyGlbEquipmentViewer
                    url={previewUrl}
                    title={draft[previewTarget].name}
                    fallbackPhotoUrl={draft[previewTarget].photos[0]?.url}
                    onReturnToPhotos={() => setPreviewTarget(null)}
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] p-6 text-center">
                    <Box className="w-8 h-8 text-[#B47B1B] opacity-70" />
                    <div className="space-y-1 max-w-sm">
                      <p className="text-sm font-bold text-[#181411] dark:text-white">
                        No Verified 3D Model Uploaded
                      </p>
                      <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
                        Upload a verified .glb or .gltf CAD model for {draft[previewTarget].name} to enable interactive 3D viewing on the public showcase.
                      </p>
                    </div>
                  </div>
                )}
              </Suspense>
            </div>
          </div>
        </div>
      )}
      <MediaPickerModal
        open={Boolean(pickerTarget)}
        title="Choose Equipment Image"
        defaultCategory="Equipment"
        defaultSection="equipment"
        onClose={() => setPickerTarget(null)}
        onSelect={(asset) => {
          if (pickerTarget?.kind === 'sliderReplace') {
            updatePhoto(pickerTarget.idx, { url: asset.url });
            pushToast('Slider photo replaced — click Save & Publish to apply.', 'info');
          } else if (pickerTarget?.kind === 'stripImage') {
            setEquipCms((p) => ({
              ...p,
              instruments: p.instruments.map((x) =>
                x.id === pickerTarget.id ? { ...x, stripImage: asset.url } : x
              ),
            }));
          }
          setPickerTarget(null);
        }}
      />
    </div>
  );
};

export default EquipmentShowcaseManager;
