import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Moon,
  Palette,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  applyHomepageMotionCssVars,
  DEFAULT_FIELDWORK_STUDIO_SETTINGS,
  DEFAULT_GALLERY_STUDIO_SETTINGS,
  DEFAULT_HOMEPAGE_MOTION_SETTINGS,
  deleteLandResource,
  fetchFieldworkSettings,
  fetchGallerySettings,
  fetchHomepageMotionSettings,
  fetchLandResources,
  saveFieldworkSettings,
  saveGallerySettings,
  saveHomepageMotionSettings,
  saveLandResource,
  type FieldworkStudioSettings,
  type GalleryEntranceStyle,
  type GalleryFlowDirection,
  type GalleryLayoutStyle,
  type GalleryMoveDirection,
  type GallerySpeedPreset,
  type GalleryStudioSettings,
  type GalleryThemePalette,
  type HomepageMotionSettings,
  type LandResourceIconKey,
  type LandResourceRecord,
} from '../../lib/siteCustomization';
import {
  DEFAULT_LAND_RESOURCES_CMS,
  fetchControlModule,
  publishControlModule,
  resetControlModuleToDefault,
  saveControlModuleDraft,
} from '../../lib/websiteControlCentre';
import type { LandResourcesCmsConfig } from '../../types/cmsControl';
import { CmsActionToolbar } from './CmsActionToolbar';
import { WorkGallerySection } from '../sections/WorkGallerySection';
import { RealFieldworkSection } from '../sections/RealFieldworkSection';

export type GalleryStudioTabMode =
  | 'gallery-layout'
  | 'animation'
  | 'theme'
  | 'homepage-motion'
  | 'fieldwork'
  | 'gis-resources';

interface GalleryStudioAdminProps {
  mode: GalleryStudioTabMode;
}

const ICON_OPTIONS: Array<{ key: LandResourceIconKey; label: string }> = [
  { key: 'landmark', label: 'Landmark (State Record)' },
  { key: 'map', label: 'Map' },
  { key: 'building', label: 'Government Portal' },
  { key: 'scale', label: 'Modernization / Policy' },
  { key: 'compass', label: 'Survey / Compass' },
  { key: 'satellite', label: 'Satellite / Bhuvan' },
  { key: 'globe', label: 'Globe / Geoportal' },
];

const PALETTE_FIELDS: Array<{ key: keyof GalleryThemePalette; label: string }> = [
  { key: 'background', label: 'Section Background' },
  { key: 'headingColor', label: 'Heading Color' },
  { key: 'descriptionColor', label: 'Description Color' },
  { key: 'cardBackground', label: 'Card Background' },
  { key: 'cardBorder', label: 'Card Border' },
  { key: 'captionColor', label: 'Caption Text' },
  { key: 'accentColor', label: 'Accent Color' },
  { key: 'iconColor', label: 'Icon Color' },
];

export const GalleryStudioAdmin: React.FC<GalleryStudioAdminProps> = ({ mode }) => {
  const { pushToast } = useApp();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [previewTheme, setPreviewTheme] = useState<'light' | 'dark'>('dark');
  const [confirmReset, setConfirmReset] = useState(false);

  const [savedGallery, setSavedGallery] = useState<GalleryStudioSettings>(DEFAULT_GALLERY_STUDIO_SETTINGS);
  const [draftGallery, setDraftGallery] = useState<GalleryStudioSettings>(DEFAULT_GALLERY_STUDIO_SETTINGS);

  const [savedFieldwork, setSavedFieldwork] = useState<FieldworkStudioSettings>(DEFAULT_FIELDWORK_STUDIO_SETTINGS);
  const [draftFieldwork, setDraftFieldwork] = useState<FieldworkStudioSettings>(DEFAULT_FIELDWORK_STUDIO_SETTINGS);

  const [savedMotion, setSavedMotion] = useState<HomepageMotionSettings>(DEFAULT_HOMEPAGE_MOTION_SETTINGS);
  const [draftMotion, setDraftMotion] = useState<HomepageMotionSettings>(DEFAULT_HOMEPAGE_MOTION_SETTINGS);

  const [resources, setResources] = useState<LandResourceRecord[]>([]);
  const [editingRes, setEditingRes] = useState<LandResourceRecord | null>(null);
  const [confirmDeleteResId, setConfirmDeleteResId] = useState<string | null>(null);
  const [savedResourcesCms, setSavedResourcesCms] = useState<LandResourcesCmsConfig>(DEFAULT_LAND_RESOURCES_CMS);
  const [draftResourcesCms, setDraftResourcesCms] = useState<LandResourcesCmsConfig>(DEFAULT_LAND_RESOURCES_CMS);
  const [savingDraftRes, setSavingDraftRes] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [g, f, m, r, lrc] = await Promise.all([
        fetchGallerySettings(true),
        fetchFieldworkSettings(true),
        fetchHomepageMotionSettings(true),
        fetchLandResources(true, true),
        fetchControlModule('land_resources_cms', { mode: 'draft', force: true }),
      ]);
      setSavedGallery(g);
      setDraftGallery(g);
      setSavedFieldwork(f);
      setDraftFieldwork(f);
      setSavedMotion(m);
      setDraftMotion(m);
      setResources(r);
      setSavedResourcesCms(lrc);
      setDraftResourcesCms(lrc);
    } catch {
      pushToast('Could not load customization settings. Using defaults.', 'warning');
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSaveGallery = async () => {
    setSaving(true);
    try {
      const res = await saveGallerySettings(draftGallery);
      setSavedGallery(draftGallery);
      pushToast(
        res.savedToCloud
          ? 'Gallery settings published to Firestore.'
          : 'Saved locally (sign in as admin to sync to Firestore).',
        res.savedToCloud ? 'success' : 'info'
      );
    } catch (err) {
      pushToast((err as Error).message || 'Could not save gallery settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveFieldwork = async () => {
    setSaving(true);
    try {
      const res = await saveFieldworkSettings(draftFieldwork);
      setSavedFieldwork(draftFieldwork);
      pushToast(
        res.savedToCloud
          ? 'Real Fieldwork settings published to Firestore.'
          : 'Saved locally (sign in as admin to sync to Firestore).',
        res.savedToCloud ? 'success' : 'info'
      );
    } catch (err) {
      pushToast((err as Error).message || 'Could not save fieldwork settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveMotion = async () => {
    setSaving(true);
    try {
      applyHomepageMotionCssVars(draftMotion);
      const res = await saveHomepageMotionSettings(draftMotion);
      setSavedMotion(draftMotion);
      pushToast(
        res.savedToCloud
          ? 'Homepage motion settings published to Firestore.'
          : 'Saved locally (sign in as admin to sync to Firestore).',
        res.savedToCloud ? 'success' : 'info'
      );
    } catch (err) {
      pushToast((err as Error).message || 'Could not save motion settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setDraftGallery(savedGallery);
    setDraftFieldwork(savedFieldwork);
    setDraftMotion(savedMotion);
    setConfirmReset(false);
    pushToast('Changes discarded.', 'info');
  };

  const handleResetDefaults = () => {
    if (mode === 'gallery-layout' || mode === 'animation' || mode === 'theme') {
      setDraftGallery(DEFAULT_GALLERY_STUDIO_SETTINGS);
    } else if (mode === 'fieldwork') {
      setDraftFieldwork(DEFAULT_FIELDWORK_STUDIO_SETTINGS);
    } else if (mode === 'homepage-motion') {
      setDraftMotion(DEFAULT_HOMEPAGE_MOTION_SETTINGS);
    }
    setConfirmReset(false);
    pushToast('Defaults restored in preview. Click Save & Publish to apply.', 'info');
  };

  const moveCategory = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draftGallery.categoryOrder.length) return;
    const next = [...draftGallery.categoryOrder];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    setDraftGallery({ ...draftGallery, categoryOrder: next });
  };

  const updatePalette = (scheme: 'lightTheme' | 'darkTheme', key: keyof GalleryThemePalette, value: string) => {
    setDraftGallery({
      ...draftGallery,
      [scheme]: { ...draftGallery[scheme], [key]: value },
    });
  };

  const handleSaveResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRes) return;
    const trimmedUrl = editingRes.url.trim();
    if (!/^https?:\/\//i.test(trimmedUrl)) {
      pushToast('Please enter a valid http:// or https:// website URL.', 'warning');
      return;
    }
    setSaving(true);
    try {
      const res = await saveLandResource({ ...editingRes, url: trimmedUrl });
      const fresh = await fetchLandResources(true, true);
      setResources(fresh);
      setEditingRes(null);
      pushToast(
        res.savedToCloud ? 'Resource saved and published.' : 'Resource saved locally.',
        res.savedToCloud ? 'success' : 'info'
      );
    } catch (err) {
      pushToast((err as Error).message || 'Could not save resource.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleResourcePublish = async (item: LandResourceRecord) => {
    const updated = { ...item, published: !item.published };
    await saveLandResource(updated);
    setResources((prev) => prev.map((r) => (r.id === item.id ? updated : r)));
    pushToast(updated.published ? 'Resource published.' : 'Resource unpublished.', 'success');
  };

  const handleMoveResource = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= resources.length) return;
    const reordered = [...resources];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(target, 0, moved);
    const updated = reordered.map((r, i) => ({ ...r, sortOrder: (i + 1) * 10 }));
    setResources(updated);
    await Promise.all([
      saveLandResource(updated[idx]),
      saveLandResource(updated[target]),
    ]);
    pushToast('Resource order updated.', 'success');
  };

  const handleDeleteResource = async (id: string) => {
    await deleteLandResource(id);
    setResources((prev) => prev.filter((r) => r.id !== id));
    setConfirmDeleteResId(null);
    pushToast('Resource removed.', 'success');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 gap-2 text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading studio settings…
      </div>
    );
  }

  const onSaveCurrent =
    mode === 'fieldwork'
      ? handleSaveFieldwork
      : mode === 'homepage-motion'
      ? handleSaveMotion
      : handleSaveGallery;

  const renderActionBar = (title: string, subtitle: string) => (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAD8C5] dark:border-[#242424] pb-4">
      <div>
        <h2 className="font-display text-lg font-bold text-[#181411] dark:text-white">{title}</h2>
        <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">{subtitle}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {confirmReset ? (
          <div className="flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-xs">
            <span className="font-semibold text-[#181411] dark:text-white">Reset to defaults?</span>
            <button
              type="button"
              onClick={handleResetDefaults}
              className="rounded-lg bg-amber-600 px-2 py-1 font-bold text-white"
            >
              Confirm
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] px-2 py-1"
            >
              No
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#111111] px-3 py-2 text-xs font-semibold text-[#181411] dark:text-white"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        )}
        <button
          type="button"
          onClick={handleCancel}
          className="rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#0A0A0A] px-3 py-2 text-xs font-semibold text-[#6E5A49] dark:text-[#A1A1AA]"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => void onSaveCurrent()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-[#168BFF] dark:hover:bg-[#0E74E0] px-4 py-2 text-xs font-bold text-white disabled:opacity-60"
        >
          {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5 text-[#D49B2A] dark:text-white" />}
          Save &amp; Publish
        </button>
      </div>
    </div>
  );

  const renderPreviewThemeToggle = () => (
    <div className="inline-flex items-center rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] p-0.5 text-[11px] font-semibold">
      <button
        type="button"
        onClick={() => setPreviewTheme('light')}
        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 ${
          previewTheme === 'light' ? 'bg-white text-[#181411] shadow-sm' : 'text-[#6E5A49] dark:text-[#A1A1AA]'
        }`}
      >
        <Sun className="w-3 h-3" /> Light
      </button>
      <button
        type="button"
        onClick={() => setPreviewTheme('dark')}
        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 ${
          previewTheme === 'dark' ? 'bg-[#168BFF] text-white shadow-sm' : 'text-[#6E5A49] dark:text-[#A1A1AA]'
        }`}
      >
        <Moon className="w-3 h-3" /> Dark
      </button>
    </div>
  );

  if (mode === 'gallery-layout') {
    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 space-y-5 shadow-sm">
          {renderActionBar(
            'Gallery Layout & Content',
            'Customize headings, flow mode, card geometry, spacing, and category order for "Precision Beyond Boundaries".'
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Section Heading</span>
              <input
                value={draftGallery.heading}
                onChange={(e) => setDraftGallery({ ...draftGallery, heading: e.target.value })}
                className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white"
              />
            </label>
            <label className="space-y-1 md:col-span-2">
              <span className="font-bold text-[#181411] dark:text-white">Section Subtitle</span>
              <input
                value={draftGallery.subtitle}
                onChange={(e) => setDraftGallery({ ...draftGallery, subtitle: e.target.value })}
                className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">CTA Button Text</span>
              <input
                value={draftGallery.buttonText}
                onChange={(e) => setDraftGallery({ ...draftGallery, buttonText: e.target.value })}
                className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Layout Style</span>
              <select
                value={draftGallery.layoutStyle}
                onChange={(e) => {
                  const layoutStyle = e.target.value as GalleryLayoutStyle;
                  const nextDir: GalleryFlowDirection = layoutStyle === 'flow-vertical' ? 'vertical' : 'horizontal';
                  setDraftGallery({
                    ...draftGallery,
                    layoutStyle,
                    animationDirection: nextDir,
                    movementDirection: nextDir === 'vertical' ? 'up' : 'left',
                  });
                }}
                className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white"
              >
                <option value="flow-horizontal">Horizontal Seamless Flow</option>
                <option value="flow-vertical">Vertical Multi-Column Flow</option>
                <option value="editorial-bento">Editorial Bento Showcase</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Desktop Columns</span>
              <select
                value={draftGallery.columnsDesktop}
                onChange={(e) => setDraftGallery({ ...draftGallery, columnsDesktop: Number(e.target.value) as 2 | 3 | 4 })}
                className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white"
              >
                <option value={2}>2 Columns</option>
                <option value={3}>3 Columns</option>
                <option value={4}>4 Columns</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Card Width ({draftGallery.cardWidthPx}px)</span>
              <input type="range" min={240} max={520} step={10} value={draftGallery.cardWidthPx} onChange={(e) => setDraftGallery({ ...draftGallery, cardWidthPx: Number(e.target.value) })} className="w-full" />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Card Height ({draftGallery.cardHeightPx}px)</span>
              <input type="range" min={180} max={420} step={10} value={draftGallery.cardHeightPx} onChange={(e) => setDraftGallery({ ...draftGallery, cardHeightPx: Number(e.target.value) })} className="w-full" />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Card Gap ({draftGallery.gapPx}px)</span>
              <input type="range" min={8} max={40} step={2} value={draftGallery.gapPx} onChange={(e) => setDraftGallery({ ...draftGallery, gapPx: Number(e.target.value) })} className="w-full" />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Border Radius ({draftGallery.borderRadiusPx}px)</span>
              <input type="range" min={0} max={32} step={2} value={draftGallery.borderRadiusPx} onChange={(e) => setDraftGallery({ ...draftGallery, borderRadiusPx: Number(e.target.value) })} className="w-full" />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Section Padding ({draftGallery.paddingYpx}px)</span>
              <input type="range" min={36} max={140} step={4} value={draftGallery.paddingYpx} onChange={(e) => setDraftGallery({ ...draftGallery, paddingYpx: Number(e.target.value) })} className="w-full" />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Max Images Shown ({draftGallery.maxDisplayed})</span>
              <input type="range" min={4} max={24} step={1} value={draftGallery.maxDisplayed} onChange={(e) => setDraftGallery({ ...draftGallery, maxDisplayed: Number(e.target.value) })} className="w-full" />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Image Fit</span>
              <select
                value={draftGallery.objectFit}
                onChange={(e) => setDraftGallery({ ...draftGallery, objectFit: e.target.value as 'cover' | 'contain' })}
                className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white"
              >
                <option value="cover">Cover (Full Bleed)</option>
                <option value="contain">Contain (Full Uncropped)</option>
              </select>
            </label>
            <div className="flex flex-wrap items-center gap-4 md:col-span-2 pt-2">
              <label className="inline-flex items-center gap-2 font-semibold text-[#181411] dark:text-white cursor-pointer">
                <input type="checkbox" checked={draftGallery.visible} onChange={(e) => setDraftGallery({ ...draftGallery, visible: e.target.checked })} />
                <span>Show on Homepage</span>
              </label>
              <label className="inline-flex items-center gap-2 font-semibold text-[#181411] dark:text-white cursor-pointer">
                <input type="checkbox" checked={draftGallery.showButton} onChange={(e) => setDraftGallery({ ...draftGallery, showButton: e.target.checked })} />
                <span>Show View Gallery Button</span>
              </label>
              <label className="inline-flex items-center gap-2 font-semibold text-[#181411] dark:text-white cursor-pointer">
                <input type="checkbox" checked={draftGallery.showCategoryFilter} onChange={(e) => setDraftGallery({ ...draftGallery, showCategoryFilter: e.target.checked })} />
                <span>Show Category Filters</span>
              </label>
            </div>
          </div>

          <div className="border-t border-[#EAD8C5] dark:border-[#242424] pt-4 space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#8E7763] dark:text-[#94A3B8]">Category Labels &amp; Order</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {draftGallery.categoryOrder.map((cat, idx) => (
                <div key={cat} className="flex items-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] p-1.5">
                  <input
                    value={draftGallery.categoryLabels[cat] ?? cat}
                    onChange={(e) =>
                      setDraftGallery({
                        ...draftGallery,
                        categoryLabels: { ...draftGallery.categoryLabels, [cat]: e.target.value },
                      })
                    }
                    className="flex-1 min-w-0 bg-transparent px-2 py-1 text-xs text-[#181411] dark:text-white focus:outline-none"
                  />
                  <button type="button" onClick={() => moveCategory(idx, -1)} disabled={idx === 0} aria-label="Move category up" className="p-1 text-[#6E5A49] dark:text-[#A1A1AA] disabled:opacity-30">
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" onClick={() => moveCategory(idx, 1)} disabled={idx === draftGallery.categoryOrder.length - 1} aria-label="Move category down" className="p-1 text-[#6E5A49] dark:text-[#A1A1AA] disabled:opacity-30">
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] overflow-hidden shadow-sm">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#EAD8C5] dark:border-[#242424] text-xs">
            <span className="font-bold text-[#181411] dark:text-white">Live Gallery Preview</span>
            {renderPreviewThemeToggle()}
          </div>
          <WorkGallerySection
            previewSettings={draftGallery}
            previewMotion={draftMotion}
            previewTheme={previewTheme}
            compactPreview
          />
        </div>
      </div>
    );
  }

  if (mode === 'animation') {
    const isVertical = draftGallery.animationDirection === 'vertical';
    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 space-y-5 shadow-sm">
          {renderActionBar(
            'Gallery Animation Controls',
            'Configure vertical/horizontal flow, direction, speed presets, hover pause, 3D tilt, and entrance effects.'
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Flow Orientation</span>
              <select
                value={draftGallery.animationDirection}
                onChange={(e) => {
                  const dir = e.target.value as GalleryFlowDirection;
                  setDraftGallery({
                    ...draftGallery,
                    animationDirection: dir,
                    layoutStyle: dir === 'vertical' ? 'flow-vertical' : 'flow-horizontal',
                    movementDirection: dir === 'vertical' ? 'up' : 'left',
                  });
                }}
                className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white"
              >
                <option value="horizontal">Horizontal Flow</option>
                <option value="vertical">Vertical Multi-Column Flow</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Movement Direction</span>
              <select
                value={draftGallery.movementDirection}
                onChange={(e) => setDraftGallery({ ...draftGallery, movementDirection: e.target.value as GalleryMoveDirection })}
                className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white"
              >
                {isVertical ? (
                  <>
                    <option value="up">Upward (Alternating Columns)</option>
                    <option value="down">Downward (Alternating Columns)</option>
                  </>
                ) : (
                  <>
                    <option value="left">Right to Left (Seamless)</option>
                    <option value="right">Left to Right (Seamless)</option>
                  </>
                )}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Speed Preset</span>
              <select
                value={draftGallery.speedPreset}
                onChange={(e) => setDraftGallery({ ...draftGallery, speedPreset: e.target.value as GallerySpeedPreset })}
                className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white"
              >
                <option value="very-slow">Very Slow (68s loop)</option>
                <option value="slow">Slow (48s loop)</option>
                <option value="normal">Normal (34s loop)</option>
                <option value="fast">Fast (18s loop)</option>
                <option value="custom">Custom Duration</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Custom Loop Duration ({draftGallery.customDurationSec}s)</span>
              <input
                type="range"
                min={8}
                max={120}
                step={2}
                value={draftGallery.customDurationSec}
                onChange={(e) => setDraftGallery({ ...draftGallery, speedPreset: 'custom', customDurationSec: Number(e.target.value) })}
                className="w-full"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Transition Interval ({draftGallery.transitionIntervalSec}s)</span>
              <input type="range" min={1} max={15} step={1} value={draftGallery.transitionIntervalSec} onChange={(e) => setDraftGallery({ ...draftGallery, transitionIntervalSec: Number(e.target.value) })} className="w-full" />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Display Duration ({draftGallery.displayDurationSec}s)</span>
              <input type="range" min={2} max={20} step={1} value={draftGallery.displayDurationSec} onChange={(e) => setDraftGallery({ ...draftGallery, displayDurationSec: Number(e.target.value) })} className="w-full" />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">3D Tilt Intensity ({draftGallery.tiltIntensity}°)</span>
              <input type="range" min={0} max={12} step={1} value={draftGallery.tiltIntensity} onChange={(e) => setDraftGallery({ ...draftGallery, tiltIntensity: Number(e.target.value) })} className="w-full" />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Parallax Depth ({draftGallery.parallaxIntensity}%)</span>
              <input type="range" min={0} max={100} step={5} value={draftGallery.parallaxIntensity} onChange={(e) => setDraftGallery({ ...draftGallery, parallaxIntensity: Number(e.target.value) })} className="w-full" />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Hover Zoom ({draftGallery.zoomIntensity.toFixed(2)}×)</span>
              <input type="range" min={1} max={1.15} step={0.01} value={draftGallery.zoomIntensity} onChange={(e) => setDraftGallery({ ...draftGallery, zoomIntensity: Number(e.target.value) })} className="w-full" />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Entrance Animation</span>
              <select
                value={draftGallery.entranceAnimation}
                onChange={(e) => setDraftGallery({ ...draftGallery, entranceAnimation: e.target.value as GalleryEntranceStyle })}
                className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white"
              >
                <option value="fade-up">Fade Up</option>
                <option value="scale-in">Scale In</option>
                <option value="slide-in">Slide In</option>
                <option value="none">None</option>
              </select>
            </label>
            <div className="flex flex-wrap items-center gap-4 md:col-span-2 pt-2">
              <label className="inline-flex items-center gap-2 font-semibold text-[#181411] dark:text-white cursor-pointer">
                <input type="checkbox" checked={draftGallery.autoPlay} onChange={(e) => setDraftGallery({ ...draftGallery, autoPlay: e.target.checked })} />
                <span>Auto-Play</span>
              </label>
              <label className="inline-flex items-center gap-2 font-semibold text-[#181411] dark:text-white cursor-pointer">
                <input type="checkbox" checked={draftGallery.continuousLoop} onChange={(e) => setDraftGallery({ ...draftGallery, continuousLoop: e.target.checked })} />
                <span>Continuous Loop</span>
              </label>
              <label className="inline-flex items-center gap-2 font-semibold text-[#181411] dark:text-white cursor-pointer">
                <input type="checkbox" checked={draftGallery.pauseOnHover} onChange={(e) => setDraftGallery({ ...draftGallery, pauseOnHover: e.target.checked })} />
                <span>Pause on Hover</span>
              </label>
              <label className="inline-flex items-center gap-2 font-semibold text-[#181411] dark:text-white cursor-pointer">
                <input type="checkbox" checked={draftGallery.scrollAnimationEnabled} onChange={(e) => setDraftGallery({ ...draftGallery, scrollAnimationEnabled: e.target.checked })} />
                <span>Scroll Reveal Effects</span>
              </label>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] overflow-hidden shadow-sm">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#EAD8C5] dark:border-[#242424] text-xs">
            <span className="font-bold text-[#181411] dark:text-white">Live Animated Preview</span>
            {renderPreviewThemeToggle()}
          </div>
          <WorkGallerySection
            previewSettings={draftGallery}
            previewMotion={draftMotion}
            previewTheme={previewTheme}
            compactPreview
          />
        </div>
      </div>
    );
  }

  if (mode === 'theme') {
    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 space-y-5 shadow-sm">
          {renderActionBar(
            'Theme & Appearance Customization',
            'Customize Light Theme and Dark Theme independently for crisp readability and balanced contrast.'
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
            <div className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] p-4 space-y-3">
              <div className="flex items-center gap-2 font-display text-sm font-bold text-[#181411] dark:text-white">
                <Sun className="w-4 h-4 text-amber-600" /> Light Theme Palette
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {PALETTE_FIELDS.map((f) => (
                  <label key={`light-${f.key}`} className="flex items-center justify-between gap-2 rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] bg-white dark:bg-[#0A0A0A] px-2.5 py-2">
                    <span className="text-[#181411] dark:text-white truncate">{f.label}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <input
                        type="color"
                        value={draftGallery.lightTheme[f.key]}
                        onChange={(e) => updatePalette('lightTheme', f.key, e.target.value)}
                        className="h-6 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                      />
                      <span className="font-mono text-[10px] text-[#6E5A49] dark:text-[#A1A1AA] w-14">
                        {draftGallery.lightTheme[f.key]}
                      </span>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#0B1220] p-4 space-y-3 text-white">
              <div className="flex items-center gap-2 font-display text-sm font-bold">
                <Moon className="w-4 h-4 text-sky-400" /> Dark Theme Palette
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {PALETTE_FIELDS.map((f) => (
                  <label key={`dark-${f.key}`} className="flex items-center justify-between gap-2 rounded-lg border border-slate-700/70 bg-slate-900/70 px-2.5 py-2">
                    <span className="text-slate-100 truncate">{f.label}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <input
                        type="color"
                        value={draftGallery.darkTheme[f.key]}
                        onChange={(e) => updatePalette('darkTheme', f.key, e.target.value)}
                        className="h-6 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                      />
                      <span className="font-mono text-[10px] text-slate-300 w-14">
                        {draftGallery.darkTheme[f.key]}
                      </span>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-1">
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Overlay Contrast Opacity ({Math.round(draftGallery.overlayOpacity * 100)}%)</span>
              <input type="range" min={0} max={0.95} step={0.05} value={draftGallery.overlayOpacity} onChange={(e) => setDraftGallery({ ...draftGallery, overlayOpacity: Number(e.target.value) })} className="w-full" />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Hover Shadow Intensity ({Math.round(draftGallery.hoverShadowIntensity * 100)}%)</span>
              <input type="range" min={0} max={1} step={0.05} value={draftGallery.hoverShadowIntensity} onChange={(e) => setDraftGallery({ ...draftGallery, hoverShadowIntensity: Number(e.target.value) })} className="w-full" />
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] overflow-hidden shadow-sm">
            <div className="flex items-center gap-1.5 px-4 py-2 bg-[#FFF9F2] border-b border-[#EAD8C5] text-xs font-bold text-[#181411]">
              <Palette className="w-3.5 h-3.5 text-amber-600" /> Light Mode Live Preview
            </div>
            <WorkGallerySection
              previewSettings={draftGallery}
              previewMotion={draftMotion}
              previewTheme="light"
              compactPreview
            />
          </div>
          <div className="rounded-2xl border border-slate-800 overflow-hidden shadow-sm">
            <div className="flex items-center gap-1.5 px-4 py-2 bg-[#050505] border-b border-slate-800 text-xs font-bold text-white">
              <Palette className="w-3.5 h-3.5 text-sky-400" /> Dark Mode Live Preview
            </div>
            <WorkGallerySection
              previewSettings={draftGallery}
              previewMotion={draftMotion}
              previewTheme="dark"
              compactPreview
            />
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'homepage-motion') {
    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 space-y-5 shadow-sm">
          {renderActionBar(
            'Homepage Motion & Scroll-Effect Speed',
            'Fine-tune visual animation speeds and reveal timing. Native browser scrolling speed is never hijacked.'
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Gallery Animation Multiplier ({draftMotion.galleryAnimSpeed.toFixed(2)}×)</span>
              <input type="range" min={0.4} max={2} step={0.05} value={draftMotion.galleryAnimSpeed} onChange={(e) => setDraftMotion({ ...draftMotion, galleryAnimSpeed: Number(e.target.value) })} className="w-full" />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Image Flow Speed ({draftMotion.imageFlowSpeed.toFixed(2)}×)</span>
              <input type="range" min={0.4} max={2} step={0.05} value={draftMotion.imageFlowSpeed} onChange={(e) => setDraftMotion({ ...draftMotion, imageFlowSpeed: Number(e.target.value) })} className="w-full" />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Scroll Reveal Duration ({draftMotion.scrollRevealDurationMs}ms)</span>
              <input type="range" min={180} max={1200} step={20} value={draftMotion.scrollRevealDurationMs} onChange={(e) => setDraftMotion({ ...draftMotion, scrollRevealDurationMs: Number(e.target.value) })} className="w-full" />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Scroll Reveal Intensity ({draftMotion.scrollRevealIntensity}%)</span>
              <input type="range" min={0} max={100} step={5} value={draftMotion.scrollRevealIntensity} onChange={(e) => setDraftMotion({ ...draftMotion, scrollRevealIntensity: Number(e.target.value) })} className="w-full" />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Parallax Depth ({draftMotion.parallaxIntensity}%)</span>
              <input type="range" min={0} max={100} step={5} value={draftMotion.parallaxIntensity} onChange={(e) => setDraftMotion({ ...draftMotion, parallaxIntensity: Number(e.target.value) })} className="w-full" />
            </label>
          </div>
          <p className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3.5 py-2.5 text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
            Respects operating-system <span className="font-semibold text-[#181411] dark:text-white">Reduce Motion</span> settings automatically. Native mouse-wheel, trackpad, and touch scrolling are never intercepted.
          </p>
        </div>

        <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] overflow-hidden shadow-sm">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#EAD8C5] dark:border-[#242424] text-xs">
            <span className="font-bold text-[#181411] dark:text-white">Motion Preview</span>
            {renderPreviewThemeToggle()}
          </div>
          <WorkGallerySection
            previewSettings={draftGallery}
            previewMotion={draftMotion}
            previewTheme={previewTheme}
            compactPreview
          />
        </div>
      </div>
    );
  }

  if (mode === 'fieldwork') {
    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 space-y-5 shadow-sm">
          {renderActionBar(
            'Real Fieldwork Showcase Settings',
            'Control layout, spacing, headings, and image framing for "Real Work. Real Precision.". Manage photos in the Gallery tab.'
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Section Heading</span>
              <input value={draftFieldwork.heading} onChange={(e) => setDraftFieldwork({ ...draftFieldwork, heading: e.target.value })} className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white" />
            </label>
            <label className="space-y-1 md:col-span-2">
              <span className="font-bold text-[#181411] dark:text-white">Section Description</span>
              <input value={draftFieldwork.description} onChange={(e) => setDraftFieldwork({ ...draftFieldwork, description: e.target.value })} className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white" />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Layout Mode</span>
              <select value={draftFieldwork.layoutMode} onChange={(e) => setDraftFieldwork({ ...draftFieldwork, layoutMode: e.target.value as 'editorial' | 'grid' })} className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white">
                <option value="editorial">Editorial (Tall Hero + Aligned Grid)</option>
                <option value="grid">Uniform Responsive Grid</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Desktop Columns (Grid Mode)</span>
              <select value={draftFieldwork.columnsDesktop} onChange={(e) => setDraftFieldwork({ ...draftFieldwork, columnsDesktop: Number(e.target.value) as 2 | 3 | 4 })} className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white">
                <option value={2}>2 Columns</option>
                <option value={3}>3 Columns</option>
                <option value={4}>4 Columns</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Aspect Ratio</span>
              <select value={draftFieldwork.aspectRatio} onChange={(e) => setDraftFieldwork({ ...draftFieldwork, aspectRatio: e.target.value as FieldworkStudioSettings['aspectRatio'] })} className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white">
                <option value="4/3">4:3 Standard</option>
                <option value="16/10">16:10 Widescreen</option>
                <option value="16/9">16:9 Cinema</option>
                <option value="3/2">3:2 Photo</option>
                <option value="1/1">1:1 Square</option>
                <option value="3/4">3:4 Portrait</option>
                <option value="21/9">21:9 Pan</option>
                <option value="auto">Natural / Auto</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Card Gap ({draftFieldwork.gapPx}px)</span>
              <input type="range" min={8} max={36} step={2} value={draftFieldwork.gapPx} onChange={(e) => setDraftFieldwork({ ...draftFieldwork, gapPx: Number(e.target.value) })} className="w-full" />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Border Radius ({draftFieldwork.borderRadiusPx}px)</span>
              <input type="range" min={0} max={28} step={2} value={draftFieldwork.borderRadiusPx} onChange={(e) => setDraftFieldwork({ ...draftFieldwork, borderRadiusPx: Number(e.target.value) })} className="w-full" />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Image Fit</span>
              <select value={draftFieldwork.objectFit} onChange={(e) => setDraftFieldwork({ ...draftFieldwork, objectFit: e.target.value as 'cover' | 'contain' })} className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white">
                <option value="cover">Cover (Fill Frame Edge-to-Edge)</option>
                <option value="contain">Contain (Full Uncropped)</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Caption Placement</span>
              <select value={draftFieldwork.captionPosition || 'below'} onChange={(e) => setDraftFieldwork({ ...draftFieldwork, captionPosition: e.target.value as 'overlay' | 'below' })} className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white">
                <option value="below">Clean Card Below Photo</option>
                <option value="overlay">Overlay Scrim on Image</option>
              </select>
            </label>
            <div className="flex flex-wrap items-center gap-4 md:col-span-3 pt-1">
              <label className="inline-flex items-center gap-2 font-semibold text-[#181411] dark:text-white cursor-pointer">
                <input type="checkbox" checked={draftFieldwork.showLocations} onChange={(e) => setDraftFieldwork({ ...draftFieldwork, showLocations: e.target.checked })} />
                <span>Show Locations</span>
              </label>
              <label className="inline-flex items-center gap-2 font-semibold text-[#181411] dark:text-white cursor-pointer">
                <input type="checkbox" checked={draftFieldwork.showCaptions} onChange={(e) => setDraftFieldwork({ ...draftFieldwork, showCaptions: e.target.checked })} />
                <span>Show Captions</span>
              </label>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] overflow-hidden shadow-sm">
          <div className="px-4 py-2.5 border-b border-[#EAD8C5] dark:border-[#242424] text-xs font-bold text-[#181411] dark:text-white">
            Live Fieldwork Preview
          </div>
          <div className="max-h-[520px] overflow-y-auto">
            <RealFieldworkSection previewSettings={draftFieldwork} />
          </div>
        </div>
      </div>
    );
  }

  // mode === 'gis-resources'
  return (
    <div className="space-y-4">
      <CmsActionToolbar
        title="GIS & Land Resources Section Settings"
        subtitle="Control visibility, headings, official portal disclaimer, and section palette above the verified portal directory."
        moduleKey="land_resources_cms"
        visibleToggle={{
          value: draftResourcesCms.visible,
          onToggle: () => setDraftResourcesCms((p) => ({ ...p, visible: !p.visible })),
        }}
        savingDraft={savingDraftRes}
        publishing={saving}
        onSaveDraft={async () => {
          setSavingDraftRes(true);
          try {
            await saveControlModuleDraft('land_resources_cms', draftResourcesCms, 'Saved GIS & Land Resources draft');
            setSavedResourcesCms(draftResourcesCms);
            pushToast('GIS & Land Resources draft saved.', 'success');
          } finally {
            setSavingDraftRes(false);
          }
        }}
        onPublish={async () => {
          setSaving(true);
          try {
            await publishControlModule('land_resources_cms', draftResourcesCms, 'Published GIS & Land Resources section');
            setSavedResourcesCms(draftResourcesCms);
            pushToast('GIS & Land Resources section published live!', 'success');
          } finally {
            setSaving(false);
          }
        }}
        onCancel={() => {
          setDraftResourcesCms(savedResourcesCms);
          pushToast('Discarded unsaved GIS & Land Resources edits.', 'info');
        }}
        onResetDefault={async () => {
          setSaving(true);
          try {
            const def = await resetControlModuleToDefault('land_resources_cms', true);
            setSavedResourcesCms(def);
            setDraftResourcesCms(def);
            pushToast('GIS & Land Resources section reset to defaults.', 'success');
          } finally {
            setSaving(false);
          }
        }}
        onRestored={() => void loadAll()}
      />

      <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs shadow-sm">
        <label className="space-y-1">
          <span className="font-bold text-[#181411] dark:text-white">Section Eyebrow</span>
          <input
            value={draftResourcesCms.eyebrow}
            onChange={(e) => setDraftResourcesCms({ ...draftResourcesCms, eyebrow: e.target.value })}
            className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white"
          />
        </label>
        <label className="space-y-1 md:col-span-2">
          <span className="font-bold text-[#181411] dark:text-white">Section Title</span>
          <input
            value={draftResourcesCms.title}
            onChange={(e) => setDraftResourcesCms({ ...draftResourcesCms, title: e.target.value })}
            className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white"
          />
        </label>
        <label className="space-y-1 md:col-span-3">
          <span className="font-bold text-[#181411] dark:text-white">Section Subtitle</span>
          <input
            value={draftResourcesCms.subtitle}
            onChange={(e) => setDraftResourcesCms({ ...draftResourcesCms, subtitle: e.target.value })}
            className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white"
          />
        </label>
        <label className="space-y-1 md:col-span-3">
          <span className="font-bold text-[#181411] dark:text-white">Official Record Verification Disclaimer</span>
          <input
            value={draftResourcesCms.disclaimer}
            onChange={(e) => setDraftResourcesCms({ ...draftResourcesCms, disclaimer: e.target.value })}
            className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white"
          />
        </label>
        <div className="flex flex-wrap items-center gap-4 md:col-span-3 pt-1">
          <label className="inline-flex items-center gap-2 font-semibold text-[#181411] dark:text-white">
            <span>Light Bg</span>
            <input
              type="color"
              value={draftResourcesCms.lightColors.background}
              onChange={(e) =>
                setDraftResourcesCms({
                  ...draftResourcesCms,
                  lightColors: { ...draftResourcesCms.lightColors, background: e.target.value },
                })
              }
              className="h-6 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
            />
          </label>
          <label className="inline-flex items-center gap-2 font-semibold text-[#181411] dark:text-white">
            <span>Light Heading</span>
            <input
              type="color"
              value={draftResourcesCms.lightColors.headingColor}
              onChange={(e) =>
                setDraftResourcesCms({
                  ...draftResourcesCms,
                  lightColors: { ...draftResourcesCms.lightColors, headingColor: e.target.value },
                })
              }
              className="h-6 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
            />
          </label>
          <label className="inline-flex items-center gap-2 font-semibold text-[#181411] dark:text-white">
            <span>Dark Bg</span>
            <input
              type="color"
              value={draftResourcesCms.darkColors.background}
              onChange={(e) =>
                setDraftResourcesCms({
                  ...draftResourcesCms,
                  darkColors: { ...draftResourcesCms.darkColors, background: e.target.value },
                })
              }
              className="h-6 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
            />
          </label>
          <label className="inline-flex items-center gap-2 font-semibold text-[#181411] dark:text-white">
            <span>Dark Heading</span>
            <input
              type="color"
              value={draftResourcesCms.darkColors.headingColor}
              onChange={(e) =>
                setDraftResourcesCms({
                  ...draftResourcesCms,
                  darkColors: { ...draftResourcesCms.darkColors, headingColor: e.target.value },
                })
              }
              className="h-6 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
            />
          </label>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 shadow-sm">
        <div>
          <h2 className="font-display text-lg font-bold text-[#181411] dark:text-white">
            GIS &amp; Land Resources Links ({resources.length})
          </h2>
          <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
            Add, reorder, publish, or remove verified external land-record portals shown inside the GIS &amp; Land Resources Hub.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            setEditingRes({
              id: `res_${Date.now()}`,
              name: '',
              url: 'https://',
              type: 'Government Portal',
              description: '',
              availabilityNote: '',
              iconKey: 'globe',
              sortOrder: (resources.length + 1) * 10,
              published: true,
            })
          }
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#181411] hover:bg-[#2C241E] dark:bg-[#168BFF] px-4 py-2.5 text-xs font-bold text-white"
        >
          <Plus className="w-4 h-4 text-[#D49B2A] dark:text-white" /> Add Resource Link
        </button>
      </div>

      {editingRes && (
        <form
          onSubmit={handleSaveResource}
          className="rounded-2xl border border-[#D49B2A]/50 dark:border-[#168BFF]/50 bg-white dark:bg-[#0A0A0A] p-5 space-y-4 text-xs shadow-sm"
        >
          <div className="flex items-center justify-between border-b border-[#EAD8C5] dark:border-[#242424] pb-3">
            <h3 className="font-display text-sm font-bold text-[#181411] dark:text-white">
              {resources.some((r) => r.id === editingRes.id) ? 'Edit Resource' : 'New External Resource'}
            </h3>
            <button type="button" onClick={() => setEditingRes(null)} aria-label="Close form" className="p-1 text-[#6E5A49] dark:text-[#A1A1AA]">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Portal Name *</span>
              <input required value={editingRes.name} onChange={(e) => setEditingRes({ ...editingRes, name: e.target.value })} className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white" />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Website URL (https://) *</span>
              <input required type="url" value={editingRes.url} onChange={(e) => setEditingRes({ ...editingRes, url: e.target.value })} className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white" />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Ownership Type</span>
              <select value={editingRes.type} onChange={(e) => setEditingRes({ ...editingRes, type: e.target.value as 'Government Portal' | 'Private Service' })} className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white">
                <option value="Government Portal">Government Portal</option>
                <option value="Private Service">Private Service</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-bold text-[#181411] dark:text-white">Icon</span>
              <select value={editingRes.iconKey} onChange={(e) => setEditingRes({ ...editingRes, iconKey: e.target.value as LandResourceIconKey })} className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white">
                {ICON_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>{opt.label}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1 md:col-span-2">
              <span className="font-bold text-[#181411] dark:text-white">Description *</span>
              <textarea required rows={2} value={editingRes.description} onChange={(e) => setEditingRes({ ...editingRes, description: e.target.value })} className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white" />
            </label>
            <label className="space-y-1 md:col-span-2">
              <span className="font-bold text-[#181411] dark:text-white">Optional Availability Notice</span>
              <input value={editingRes.availabilityNote || ''} onChange={(e) => setEditingRes({ ...editingRes, availabilityNote: e.target.value })} placeholder="e.g. Official portal may load slowly outside India." className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 text-[#181411] dark:text-white" />
            </label>
            <label className="inline-flex items-center gap-2 font-semibold text-[#181411] dark:text-white cursor-pointer">
              <input type="checkbox" checked={editingRes.published} onChange={(e) => setEditingRes({ ...editingRes, published: e.target.checked })} />
              <span>Published</span>
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditingRes(null)} className="rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] px-4 py-2 font-semibold">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-xl bg-[#181411] dark:bg-[#168BFF] px-4 py-2 font-bold text-white disabled:opacity-60">
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              Save Resource
            </button>
          </div>
        </form>
      )}

      <div className="space-y-2.5">
        {resources.map((item, idx) => (
          <div
            key={item.id}
            className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-sm"
          >
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display text-sm font-bold text-[#181411] dark:text-white truncate">{item.name}</span>
                <span className="text-[11px] font-medium text-[#8C6521] dark:text-[#38BDF8]">{item.type}</span>
                {!item.published && <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">Draft</span>}
              </div>
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-[#0E7490] dark:text-[#38BDF8] hover:underline truncate max-w-full"
              >
                <span className="truncate">{item.url}</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
              <p className="text-[#6E5A49] dark:text-[#A1A1AA] line-clamp-2">{item.description}</p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button type="button" onClick={() => void handleMoveResource(idx, -1)} disabled={idx === 0} aria-label="Move up" className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] disabled:opacity-30">
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => void handleMoveResource(idx, 1)} disabled={idx === resources.length - 1} aria-label="Move down" className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] disabled:opacity-30">
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void handleToggleResourcePublish(item)}
                title={item.published ? 'Unpublish' : 'Publish'}
                aria-label={item.published ? 'Unpublish' : 'Publish'}
                className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A]"
              >
                {item.published ? <Eye className="w-3.5 h-3.5 text-emerald-600" /> : <EyeOff className="w-3.5 h-3.5 text-[#8E7763]" />}
              </button>
              <button
                type="button"
                onClick={() => setEditingRes(item)}
                aria-label="Edit resource"
                className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A]"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              {confirmDeleteResId === item.id ? (
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => void handleDeleteResource(item.id)} className="rounded-lg bg-red-600 px-2 py-1 text-[11px] font-bold text-white">
                    Delete
                  </button>
                  <button type="button" onClick={() => setConfirmDeleteResId(null)} className="rounded-lg border border-[#EAD8C5] px-2 py-1 text-[11px]">
                    No
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteResId(item.id)}
                  aria-label="Delete resource"
                  className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#2A2A2A] text-red-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
