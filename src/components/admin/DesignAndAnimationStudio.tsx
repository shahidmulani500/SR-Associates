import React, { useCallback, useEffect, useState } from 'react';
import { Activity, Loader2, Moon, Palette, Sun } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  applyAnimationSystemCssVars,
  applyDesignSystemCssVars,
  DEFAULT_ANIMATION_SYSTEM,
  DEFAULT_DESIGN_SYSTEM,
  fetchControlModule,
  publishControlModule,
  resetControlModuleToDefault,
  saveControlModuleDraft,
} from '../../lib/websiteControlCentre';
import type {
  AnimationSystemConfig,
  DesignSystemConfig,
  SectionAnimKey,
  ThemeTokenSet,
} from '../../types/cmsControl';
import { CmsActionToolbar } from './CmsActionToolbar';

function hexToRgb(hex: string): [number, number, number] | null {
  const m = hex.trim().replace('#', '');
  if (m.length === 3) {
    return [parseInt(m[0] + m[0], 16), parseInt(m[1] + m[1], 16), parseInt(m[2] + m[2], 16)];
  }
  if (m.length === 6) {
    return [parseInt(m.slice(0, 2), 16), parseInt(m.slice(2, 4), 16), parseInt(m.slice(4, 6), 16)];
  }
  return null;
}

function relativeLuminance(rgb: [number, number, number]): number {
  const [r, g, b] = rgb.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fg: string, bg: string): number {
  const c1 = hexToRgb(fg);
  const c2 = hexToRgb(bg);
  if (!c1 || !c2) return 4.5;
  const l1 = relativeLuminance(c1);
  const l2 = relativeLuminance(c2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

const TOKEN_FIELDS: Array<{ key: keyof ThemeTokenSet; label: string }> = [
  { key: 'background', label: 'Page Background' },
  { key: 'pureSurface', label: 'Card Surface' },
  { key: 'warmSurface', label: 'Secondary Surface' },
  { key: 'heading', label: 'Heading Text' },
  { key: 'bodyText', label: 'Body Text' },
  { key: 'mutedText', label: 'Muted Text' },
  { key: 'border', label: 'Border Line' },
  { key: 'primaryAccent', label: 'Primary Accent' },
  { key: 'secondaryAccent', label: 'Secondary Accent' },
  { key: 'buttonBg', label: 'Button Fill' },
  { key: 'buttonText', label: 'Button Text' },
  { key: 'iconColor', label: 'Icon Color' },
];

const SECTION_KEYS: Array<{ key: SectionAnimKey; label: string }> = [
  { key: 'hero', label: 'Hero & Intro' },
  { key: 'gallery', label: 'Homepage Gallery' },
  { key: 'fieldwork', label: 'Real Fieldwork' },
  { key: 'equipment', label: 'Equipment Showcase' },
  { key: 'services', label: 'Services' },
  { key: 'resources', label: 'GIS & Land Resources' },
  { key: 'contact', label: 'Contact & Quotation' },
  { key: 'footer', label: 'Footer' },
];

export const DesignAndAnimationStudio: React.FC<{ initialTab?: 'design' | 'animation' }> = ({
  initialTab = 'design',
}) => {
  const { pushToast, theme } = useApp();
  const [tab, setTab] = useState<'design' | 'animation'>(initialTab);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const [savedDesign, setSavedDesign] = useState<DesignSystemConfig>(DEFAULT_DESIGN_SYSTEM);
  const [draftDesign, setDraftDesign] = useState<DesignSystemConfig>(DEFAULT_DESIGN_SYSTEM);
  const [savedAnim, setSavedAnim] = useState<AnimationSystemConfig>(DEFAULT_ANIMATION_SYSTEM);
  const [draftAnim, setDraftAnim] = useState<AnimationSystemConfig>(DEFAULT_ANIMATION_SYSTEM);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [d, a] = await Promise.all([
        fetchControlModule('design_system', { mode: 'draft', force: true }),
        fetchControlModule('animation_system', { mode: 'draft', force: true }),
      ]);
      setSavedDesign(d);
      setDraftDesign(d);
      setSavedAnim(a);
      setDraftAnim(a);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSaveDraftDesign = async () => {
    setSaving(true);
    try {
      await saveControlModuleDraft('design_system', draftDesign, 'Saved Design System draft');
      setSavedDesign(draftDesign);
      pushToast('Design System draft saved.', 'success');
    } catch (err) {
      pushToast((err as Error).message || 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const resolvedTheme: 'light' | 'dark' =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches)
      ? 'dark'
      : 'light';

  const handlePublishDesign = async () => {
    setPublishing(true);
    try {
      await publishControlModule('design_system', draftDesign, 'Published global Light/Dark Design System');
      applyDesignSystemCssVars(draftDesign, resolvedTheme);
      setSavedDesign(draftDesign);
      pushToast('Global Design System published live!', 'success');
    } catch (err) {
      pushToast((err as Error).message || 'Publish failed.', 'error');
    } finally {
      setPublishing(false);
    }
  };

  const handleResetDesign = async () => {
    setPublishing(true);
    try {
      const def = await resetControlModuleToDefault('design_system', true);
      applyDesignSystemCssVars(def, resolvedTheme);
      setSavedDesign(def);
      setDraftDesign(def);
      pushToast('Design System reset to verified defaults.', 'success');
    } finally {
      setPublishing(false);
    }
  };

  const handleSaveDraftAnim = async () => {
    setSaving(true);
    try {
      await saveControlModuleDraft('animation_system', draftAnim, 'Saved Animation System draft');
      setSavedAnim(draftAnim);
      pushToast('Animation settings draft saved.', 'success');
    } catch (err) {
      pushToast((err as Error).message || 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePublishAnim = async () => {
    setPublishing(true);
    try {
      await publishControlModule('animation_system', draftAnim, 'Published global Animation System');
      applyAnimationSystemCssVars(draftAnim);
      setSavedAnim(draftAnim);
      pushToast('Animation & Interaction settings published live!', 'success');
    } catch (err) {
      pushToast((err as Error).message || 'Publish failed.', 'error');
    } finally {
      setPublishing(false);
    }
  };

  const handleResetAnim = async () => {
    setPublishing(true);
    try {
      const def = await resetControlModuleToDefault('animation_system', true);
      applyAnimationSystemCssVars(def);
      setSavedAnim(def);
      setDraftAnim(def);
      pushToast('Animation settings reset to defaults.', 'success');
    } finally {
      setPublishing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 gap-2 text-xs text-[#6E5A49]">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading Design &amp; Motion Studio…
      </div>
    );
  }

  const lightContrast = contrastRatio(draftDesign.light.bodyText, draftDesign.light.background);
  const darkContrast = contrastRatio(draftDesign.dark.bodyText, draftDesign.dark.background);
  const lightBtnContrast = contrastRatio(draftDesign.light.buttonText, draftDesign.light.buttonBg);
  const darkBtnContrast = contrastRatio(draftDesign.dark.buttonText, draftDesign.dark.buttonBg);

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-1 rounded-xl bg-white dark:bg-[#0A0A0A] border border-[#EAD8C5] dark:border-[#242424] p-1 w-fit">
        <button
          type="button"
          onClick={() => setTab('design')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold ${
            tab === 'design' ? 'bg-[#181411] dark:bg-[#168BFF] text-white' : 'text-[#6E5A49] dark:text-[#A1A1AA]'
          }`}
        >
          <Palette className="w-3.5 h-3.5" /> Global Theme, Colors &amp; Typography
        </button>
        <button
          type="button"
          onClick={() => setTab('animation')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold ${
            tab === 'animation' ? 'bg-[#181411] dark:bg-[#168BFF] text-white' : 'text-[#6E5A49] dark:text-[#A1A1AA]'
          }`}
        >
          <Activity className="w-3.5 h-3.5" /> Animation &amp; Interaction Studio
        </button>
      </div>

      {tab === 'design' ? (
        <div className="space-y-5">
          <CmsActionToolbar
            title="Global Appearance & Design Studio"
            subtitle="Configure Light & Dark Mode color palettes, typography, spacing, and live WCAG contrast safety."
            moduleKey="design_system"
            savingDraft={saving}
            publishing={publishing}
            onSaveDraft={() => void handleSaveDraftDesign()}
            onPublish={() => void handlePublishDesign()}
            onCancel={() => {
              setDraftDesign(savedDesign);
              pushToast('Discarded unsaved Design edits.', 'info');
            }}
            onResetDefault={() => void handleResetDesign()}
            onRestored={() => void loadAll()}
          />

          {/* Side-by-Side Live Preview + WCAG Contrast Checks */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {(
              [
                {
                  mode: 'light' as const,
                  title: 'Light Mode Preview & Contrast Check',
                  Icon: Sun,
                  tokens: draftDesign.light,
                  bodyRatio: lightContrast,
                  btnRatio: lightBtnContrast,
                },
                {
                  mode: 'dark' as const,
                  title: 'Dark Mode Preview & Contrast Check',
                  Icon: Moon,
                  tokens: draftDesign.dark,
                  bodyRatio: darkContrast,
                  btnRatio: darkBtnContrast,
                },
              ]
            ).map(({ mode, title, Icon, tokens, bodyRatio, btnRatio }) => (
              <div
                key={mode}
                className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Icon className="w-4 h-4 text-[#B47B1B] dark:text-[#38BDF8]" />
                    <h3 className="font-display text-sm font-bold text-[#181411] dark:text-white">{title}</h3>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-semibold tabular-nums">
                    <span className={bodyRatio >= 4.5 ? 'text-emerald-600' : 'text-red-600'}>
                      Text {bodyRatio}:1 {bodyRatio >= 4.5 ? 'AA Pass' : 'Low Contrast'}
                    </span>
                    <span>·</span>
                    <span className={btnRatio >= 4.5 ? 'text-emerald-600' : 'text-amber-600'}>
                      Btn {btnRatio}:1
                    </span>
                  </div>
                </div>

                <div
                  style={{
                    backgroundColor: tokens.background,
                    borderColor: tokens.border,
                    borderRadius: `${draftDesign.layout.borderRadiusPx}px`,
                  }}
                  className="border p-4 space-y-3"
                >
                  <div
                    style={{
                      backgroundColor: tokens.pureSurface,
                      borderColor: tokens.border,
                      borderRadius: `${Math.max(6, draftDesign.layout.borderRadiusPx - 4)}px`,
                    }}
                    className="border p-4 space-y-2"
                  >
                    <p style={{ color: tokens.secondaryAccent }} className="text-[11px] font-bold uppercase tracking-wider">
                      S.R. Associates Surveying
                    </p>
                    <h4 style={{ color: tokens.heading }} className="font-display text-base font-bold">
                      Total Station &amp; GNSS Boundary Survey
                    </h4>
                    <p style={{ color: tokens.bodyText, fontSize: `${draftDesign.typography.bodySizePx}px` }} className="text-xs leading-relaxed">
                      Sub-millimetre field observations converted into verified CAD &amp; GIS drawings.
                    </p>
                    <div className="flex items-center gap-3 pt-1">
                      <span
                        style={{ backgroundColor: tokens.buttonBg, color: tokens.buttonText }}
                        className="inline-flex items-center rounded-lg px-3 py-1.5 text-xs font-bold"
                      >
                        Request Quotation
                      </span>
                      <span style={{ color: tokens.mutedText }} className="text-[11px]">
                        Ganesh Peth, Pune
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                  {TOKEN_FIELDS.map((f) => (
                    <label
                      key={f.key}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#EAD8C5] dark:border-[#242424] px-2.5 py-1.5"
                    >
                      <span className="truncate font-medium">{f.label}</span>
                      <input
                        type="color"
                        value={tokens[f.key]}
                        onChange={(e) =>
                          setDraftDesign((prev) => ({
                            ...prev,
                            [mode]: { ...prev[mode], [f.key]: e.target.value },
                          }))
                        }
                        className="h-5 w-8 cursor-pointer rounded border-0 bg-transparent"
                      />
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Typography & Layout Scales */}
          <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 space-y-4">
            <h3 className="font-display text-sm font-bold text-[#181411] dark:text-white">
              Typography &amp; Global Layout Scale
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <label className="space-y-1">
                <span className="font-bold">Body Font Family</span>
                <select
                  value={draftDesign.typography.fontFamily}
                  onChange={(e) =>
                    setDraftDesign((p) => ({
                      ...p,
                      typography: {
                        ...p.typography,
                        fontFamily: e.target.value as DesignSystemConfig['typography']['fontFamily'],
                      },
                    }))
                  }
                  className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
                >
                  <option value="Inter">Inter (Default)</option>
                  <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                  <option value="Space Grotesk">Space Grotesk</option>
                  <option value="Roboto">Roboto</option>
                  <option value="System">System UI</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-bold tabular-nums">Body Font Size: {draftDesign.typography.bodySizePx}px</span>
                <input
                  type="range"
                  min={14}
                  max={18}
                  value={draftDesign.typography.bodySizePx}
                  onChange={(e) =>
                    setDraftDesign((p) => ({
                      ...p,
                      typography: { ...p.typography, bodySizePx: Number(e.target.value) },
                    }))
                  }
                  className="w-full"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold tabular-nums">Corner Radius: {draftDesign.layout.borderRadiusPx}px</span>
                <input
                  type="range"
                  min={6}
                  max={24}
                  value={draftDesign.layout.borderRadiusPx}
                  onChange={(e) =>
                    setDraftDesign((p) => ({
                      ...p,
                      layout: { ...p.layout, borderRadiusPx: Number(e.target.value) },
                    }))
                  }
                  className="w-full"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold tabular-nums">Section Spacing: {draftDesign.layout.sectionSpacingYpx}px</span>
                <input
                  type="range"
                  min={40}
                  max={110}
                  step={4}
                  value={draftDesign.layout.sectionSpacingYpx}
                  onChange={(e) =>
                    setDraftDesign((p) => ({
                      ...p,
                      layout: { ...p.layout, sectionSpacingYpx: Number(e.target.value) },
                    }))
                  }
                  className="w-full"
                />
              </label>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <CmsActionToolbar
            title="Global Animation & Interaction Studio"
            subtitle="Control page entrances, scroll reveals, 3D tilt, parallax, hover zoom, gallery motion speed, and reduced-motion accessibility."
            moduleKey="animation_system"
            savingDraft={saving}
            publishing={publishing}
            onSaveDraft={() => void handleSaveDraftAnim()}
            onPublish={() => void handlePublishAnim()}
            onCancel={() => {
              setDraftAnim(savedAnim);
              pushToast('Discarded unsaved Animation edits.', 'info');
            }}
            onResetDefault={() => void handleResetAnim()}
            onRestored={() => void loadAll()}
          />

          <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-6 space-y-5 text-xs">
            <div className="flex flex-wrap gap-6 border-b border-[#EAD8C5] dark:border-[#242424] pb-4">
              <label className="inline-flex items-center gap-2 font-bold">
                <input
                  type="checkbox"
                  checked={draftAnim.enabled}
                  onChange={(e) => setDraftAnim({ ...draftAnim, enabled: e.target.checked })}
                />
                Enable Website Animations
              </label>
              <label className="inline-flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={draftAnim.respectReducedMotion}
                  onChange={(e) => setDraftAnim({ ...draftAnim, respectReducedMotion: e.target.checked })}
                />
                Respect OS Reduced-Motion Preference
              </label>
              <label className="inline-flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={draftAnim.scrollRevealEnabled}
                  onChange={(e) => setDraftAnim({ ...draftAnim, scrollRevealEnabled: e.target.checked })}
                />
                Scroll Reveal
              </label>
              <label className="inline-flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={draftAnim.tilt3DEnabled}
                  onChange={(e) => setDraftAnim({ ...draftAnim, tilt3DEnabled: e.target.checked })}
                />
                3D Hover Tilt
              </label>
              <label className="inline-flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={draftAnim.hoverZoomEnabled}
                  onChange={(e) => setDraftAnim({ ...draftAnim, hoverZoomEnabled: e.target.checked })}
                />
                Image Hover Zoom
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <label className="space-y-1">
                <span className="font-bold">Default Entrance Effect</span>
                <select
                  value={draftAnim.entranceStyle}
                  onChange={(e) =>
                    setDraftAnim({
                      ...draftAnim,
                      entranceStyle: e.target.value as AnimationSystemConfig['entranceStyle'],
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
                <span className="font-bold tabular-nums">Reveal Duration: {draftAnim.revealDurationMs}ms</span>
                <input
                  type="range"
                  min={150}
                  max={1000}
                  step={30}
                  value={draftAnim.revealDurationMs}
                  onChange={(e) => setDraftAnim({ ...draftAnim, revealDurationMs: Number(e.target.value) })}
                  className="w-full"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold tabular-nums">Global Speed: {draftAnim.speedMultiplier.toFixed(2)}x</span>
                <input
                  type="range"
                  min={0.4}
                  max={2.0}
                  step={0.1}
                  value={draftAnim.speedMultiplier}
                  onChange={(e) => setDraftAnim({ ...draftAnim, speedMultiplier: Number(e.target.value) })}
                  className="w-full"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold tabular-nums">Hover Zoom Scale: {draftAnim.hoverZoomScale.toFixed(2)}x</span>
                <input
                  type="range"
                  min={1.0}
                  max={1.12}
                  step={0.01}
                  value={draftAnim.hoverZoomScale}
                  onChange={(e) => setDraftAnim({ ...draftAnim, hoverZoomScale: Number(e.target.value) })}
                  className="w-full"
                />
              </label>
            </div>

            {/* Per-Section Overrides */}
            <div className="border-t border-[#EAD8C5] dark:border-[#242424] pt-4 space-y-3">
              <p className="font-display text-sm font-bold text-[#181411] dark:text-white">
                Per-Section Animation Overrides
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {SECTION_KEYS.map(({ key, label }) => {
                  const ov = draftAnim.sectionOverrides[key] || {
                    enabled: true,
                    entrance: 'inherit',
                    durationMs: 420,
                  };
                  return (
                    <div
                      key={key}
                      className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFFDF9] dark:bg-[#0F0F0F] p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#181411] dark:text-white">{label}</span>
                        <input
                          type="checkbox"
                          checked={ov.enabled}
                          onChange={(e) =>
                            setDraftAnim((prev) => ({
                              ...prev,
                              sectionOverrides: {
                                ...prev.sectionOverrides,
                                [key]: { ...ov, enabled: e.target.checked },
                              },
                            }))
                          }
                        />
                      </div>
                      <select
                        value={ov.entrance}
                        onChange={(e) =>
                          setDraftAnim((prev) => ({
                            ...prev,
                            sectionOverrides: {
                              ...prev.sectionOverrides,
                              [key]: {
                                ...ov,
                                entrance: e.target.value as 'inherit' | 'fade-up' | 'scale-in' | 'slide-in' | 'none',
                              },
                            },
                          }))
                        }
                        className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] px-2 py-1 text-[11px]"
                      >
                        <option value="inherit">Inherit Global</option>
                        <option value="fade-up">Fade Up</option>
                        <option value="scale-in">Scale In</option>
                        <option value="slide-in">Slide In</option>
                        <option value="none">None</option>
                      </select>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
