import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  FolderOpen,
  GripVertical,
  Loader2,
  Plus,
  Star,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  DEFAULT_CONTACT_CMS,
  DEFAULT_EDITABLE_GALLERY_ITEMS,
  DEFAULT_HEADER_FOOTER_CMS,
  DEFAULT_HERO_INTRO_CMS,
  DEFAULT_SERVICES_CMS,
  fetchControlModule,
  publishControlModule,
  resetControlModuleToDefault,
  saveControlModuleDraft,
} from '../../lib/websiteControlCentre';
import type {
  CaptionPositionMode,
  ContactQuotationCmsConfig,
  EditableGalleryCuratedItem,
  EditableServiceItem,
  FramingAspectRatio,
  HeaderFooterCmsConfig,
  HeroIntroCmsConfig,
  ServicesCmsConfig,
} from '../../types/cmsControl';
import { CmsActionToolbar } from './CmsActionToolbar';
import { MediaPickerModal, type SelectedMediaAsset } from './MediaPickerModal';

// ---------------------------------------------------------------------------
// 1. HEADER & FOOTER EDITOR
// ---------------------------------------------------------------------------
export const HeaderFooterEditor: React.FC = () => {
  const { pushToast } = useApp();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [saved, setSaved] = useState<HeaderFooterCmsConfig>(DEFAULT_HEADER_FOOTER_CMS);
  const [draft, setDraft] = useState<HeaderFooterCmsConfig>(DEFAULT_HEADER_FOOTER_CMS);
  const [tab, setTab] = useState<'header' | 'footer'>('header');
  const [pickerTarget, setPickerTarget] = useState<null | 'headerLogo' | 'footerLogo'>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const cfg = await fetchControlModule('header_footer', { mode: 'draft', force: true });
      setSaved(cfg);
      setDraft(cfg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const moveLink = <T extends { sortOrder: number }>(arr: T[], idx: number, dir: -1 | 1): T[] => {
    const target = idx + dir;
    if (target < 0 || target >= arr.length) return arr;
    const copy = [...arr];
    const [m] = copy.splice(idx, 1);
    copy.splice(target, 0, m);
    return copy.map((item, i) => ({ ...item, sortOrder: i + 1 }));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 gap-2 text-xs text-[#6E5A49]">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading Header &amp; Footer Manager…
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <CmsActionToolbar
        title="Header, Navigation & Footer Editor"
        subtitle="Customize brand logo, navigation links, footer logo badge contrast, quick links, office address, and disclaimer."
        moduleKey="header_footer"
        savingDraft={saving}
        publishing={publishing}
        onSaveDraft={async () => {
          setSaving(true);
          try {
            await saveControlModuleDraft('header_footer', draft, 'Saved Header & Footer draft');
            setSaved(draft);
            pushToast('Header & Footer draft saved.', 'success');
          } finally {
            setSaving(false);
          }
        }}
        onPublish={async () => {
          setPublishing(true);
          try {
            await publishControlModule('header_footer', draft, 'Published Header & Footer');
            setSaved(draft);
            pushToast('Header & Footer published live!', 'success');
          } finally {
            setPublishing(false);
          }
        }}
        onCancel={() => {
          setDraft(saved);
          pushToast('Discarded unsaved Header & Footer edits.', 'info');
        }}
        onResetDefault={async () => {
          setPublishing(true);
          try {
            const def = await resetControlModuleToDefault('header_footer', true);
            setSaved(def);
            setDraft(def);
            pushToast('Header & Footer reset to defaults.', 'success');
          } finally {
            setPublishing(false);
          }
        }}
        onRestored={() => void load()}
      />

      <div className="flex items-center gap-1 rounded-xl bg-white dark:bg-[#0A0A0A] border border-[#EAD8C5] dark:border-[#242424] p-1 w-fit">
        <button
          type="button"
          onClick={() => setTab('header')}
          className={`rounded-lg px-4 py-2 text-xs font-bold ${
            tab === 'header' ? 'bg-[#181411] dark:bg-[#168BFF] text-white' : 'text-[#6E5A49] dark:text-[#A1A1AA]'
          }`}
        >
          Header &amp; Navigation
        </button>
        <button
          type="button"
          onClick={() => setTab('footer')}
          className={`rounded-lg px-4 py-2 text-xs font-bold ${
            tab === 'footer' ? 'bg-[#181411] dark:bg-[#168BFF] text-white' : 'text-[#6E5A49] dark:text-[#A1A1AA]'
          }`}
        >
          Footer, Brand Contrast &amp; Links
        </button>
      </div>

      {tab === 'header' ? (
        <div className="space-y-5 text-xs">
          <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-display text-sm font-bold text-[#181411] dark:text-white">Brand Identity &amp; Sticky Bar</h3>
              <div className="flex items-center gap-4">
                <label className="inline-flex items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={draft.header.visible}
                    onChange={(e) => setDraft({ ...draft, header: { ...draft.header, visible: e.target.checked } })}
                  />
                  Show Header
                </label>
                <label className="inline-flex items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={draft.header.sticky}
                    onChange={(e) => setDraft({ ...draft, header: { ...draft.header, sticky: e.target.checked } })}
                  />
                  Sticky Top Bar
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              <label className="space-y-1">
                <span className="font-bold">Brand Name</span>
                <input
                  value={draft.header.siteName}
                  onChange={(e) => setDraft({ ...draft, header: { ...draft.header, siteName: e.target.value } })}
                  className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold">Tagline</span>
                <input
                  value={draft.header.tagline}
                  onChange={(e) => setDraft({ ...draft, header: { ...draft.header, tagline: e.target.value } })}
                  className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold tabular-nums">Logo Size: {draft.header.logoWidthPx}px</span>
                <input
                  type="range"
                  min={28}
                  max={64}
                  value={draft.header.logoWidthPx}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      header: {
                        ...draft.header,
                        logoWidthPx: Number(e.target.value),
                        logoHeightPx: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full"
                />
              </label>
              <div className="space-y-1">
                <span className="font-bold block">Header Logo Image</span>
                <div className="flex items-center gap-2">
                  <img
                    src={draft.header.logoUrl || '/logo.png'}
                    alt="Header logo"
                    className="h-9 w-9 rounded-lg object-contain border border-[#EAD8C5] dark:border-[#242424] bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setPickerTarget('headerLogo')}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] px-3 py-2 font-semibold"
                  >
                    <FolderOpen className="w-3.5 h-3.5" /> Change Logo
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-[#181411] dark:text-white">
                Navigation Menu Links ({draft.header.navLinks.length})
              </h3>
              <button
                type="button"
                onClick={() =>
                  setDraft((p) => ({
                    ...p,
                    header: {
                      ...p.header,
                      navLinks: [
                        ...p.header.navLinks,
                        {
                          id: `nav-${Date.now()}`,
                          label: 'New Link',
                          to: '/services',
                          visible: true,
                          sortOrder: p.header.navLinks.length + 1,
                        },
                      ],
                    },
                  }))
                }
                className="inline-flex items-center gap-1 rounded-xl bg-[#181411] dark:bg-[#168BFF] px-3 py-1.5 font-bold text-white"
              >
                <Plus className="w-3.5 h-3.5" /> Add Nav Item
              </button>
            </div>
            <div className="space-y-2">
              {draft.header.navLinks.map((lnk, idx) => (
                <div
                  key={lnk.id}
                  className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFFDF9] dark:bg-[#0F0F0F] p-2.5"
                >
                  <input
                    value={lnk.label}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        header: {
                          ...p.header,
                          navLinks: p.header.navLinks.map((x) =>
                            x.id === lnk.id ? { ...x, label: e.target.value } : x
                          ),
                        },
                      }))
                    }
                    placeholder="Label"
                    className="sm:col-span-4 rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] px-2.5 py-1.5 font-semibold"
                  />
                  <input
                    value={lnk.to}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        header: {
                          ...p.header,
                          navLinks: p.header.navLinks.map((x) =>
                            x.id === lnk.id ? { ...x, to: e.target.value } : x
                          ),
                        },
                      }))
                    }
                    placeholder="/route"
                    className="sm:col-span-4 rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] px-2.5 py-1.5"
                  />
                  <div className="sm:col-span-4 flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          header: { ...p.header, navLinks: moveLink(p.header.navLinks, idx, -1) },
                        }))
                      }
                      className="h-7 w-7 inline-flex items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#242424] disabled:opacity-35"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === draft.header.navLinks.length - 1}
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          header: { ...p.header, navLinks: moveLink(p.header.navLinks, idx, 1) },
                        }))
                      }
                      className="h-7 w-7 inline-flex items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#242424] disabled:opacity-35"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          header: {
                            ...p.header,
                            navLinks: p.header.navLinks.map((x) =>
                              x.id === lnk.id ? { ...x, visible: !x.visible } : x
                            ),
                          },
                        }))
                      }
                      className="h-7 w-7 inline-flex items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#242424]"
                    >
                      {lnk.visible ? <Eye className="w-3.5 h-3.5 text-emerald-600" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          header: {
                            ...p.header,
                            navLinks: p.header.navLinks.filter((x) => x.id !== lnk.id),
                          },
                        }))
                      }
                      className="h-7 w-7 inline-flex items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#242424] text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-5 text-xs">
          <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-display text-sm font-bold text-[#181411] dark:text-white">
                Footer Content, Logo Visibility &amp; CTA Banner
              </h3>
              <div className="flex items-center gap-4">
                <label className="inline-flex items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={draft.footer.visible}
                    onChange={(e) => setDraft({ ...draft, footer: { ...draft.footer, visible: e.target.checked } })}
                  />
                  Show Footer
                </label>
                <label className="inline-flex items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={draft.footer.showTopCta}
                    onChange={(e) => setDraft({ ...draft, footer: { ...draft.footer, showTopCta: e.target.checked } })}
                  />
                  Show Top CTA Strip
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              <label className="space-y-1">
                <span className="font-bold">Logo Container Mode (Dark Theme Safe)</span>
                <select
                  value={draft.footer.logoContainerTheme}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      footer: {
                        ...draft.footer,
                        logoContainerTheme: e.target.value as 'auto' | 'light-badge' | 'dark-badge',
                      },
                    })
                  }
                  className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
                >
                  <option value="light-badge">Light Badge + Dark Text (High Contrast)</option>
                  <option value="dark-badge">Dark Badge + Light Text</option>
                  <option value="auto">Transparent (Inherit Footer Text)</option>
                </select>
              </label>
              <div className="space-y-1">
                <span className="font-bold block">Footer Logo Image</span>
                <div className="flex items-center gap-2">
                  <img
                    src={draft.footer.logoUrl || '/logo.png'}
                    alt="Footer logo"
                    className="h-9 w-9 rounded-lg object-contain border border-[#EAD8C5] dark:border-[#242424] bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setPickerTarget('footerLogo')}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] px-3 py-2 font-semibold"
                  >
                    <FolderOpen className="w-3.5 h-3.5" /> Change Logo
                  </button>
                </div>
              </div>
              <label className="space-y-1">
                <span className="font-bold">CTA Strip Heading</span>
                <input
                  value={draft.footer.ctaHeading}
                  onChange={(e) => setDraft({ ...draft, footer: { ...draft.footer, ctaHeading: e.target.value } })}
                  className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold">Office Address</span>
                <input
                  value={draft.footer.address}
                  onChange={(e) => setDraft({ ...draft, footer: { ...draft.footer, address: e.target.value } })}
                  className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold">Phone</span>
                <input
                  value={draft.footer.phone}
                  onChange={(e) => setDraft({ ...draft, footer: { ...draft.footer, phone: e.target.value } })}
                  className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold">Email</span>
                <input
                  value={draft.footer.email}
                  onChange={(e) => setDraft({ ...draft, footer: { ...draft.footer, email: e.target.value } })}
                  className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
                />
              </label>
              <label className="space-y-1 md:col-span-3">
                <span className="font-bold">Company Description</span>
                <textarea
                  rows={2}
                  value={draft.footer.description}
                  onChange={(e) => setDraft({ ...draft, footer: { ...draft.footer, description: e.target.value } })}
                  className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
                />
              </label>
              <label className="space-y-1 md:col-span-2">
                <span className="font-bold">Legal Disclaimer</span>
                <textarea
                  rows={2}
                  value={draft.footer.disclaimer}
                  onChange={(e) => setDraft({ ...draft, footer: { ...draft.footer, disclaimer: e.target.value } })}
                  className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold">Copyright Text ({'{year}'} supported)</span>
                <input
                  value={draft.footer.copyrightText}
                  onChange={(e) => setDraft({ ...draft, footer: { ...draft.footer, copyrightText: e.target.value } })}
                  className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
              {(
                [
                  ['background', 'Footer Bg'],
                  ['ctaStripBg', 'CTA Strip Bg'],
                  ['surfaceBg', 'Disclaimer Box'],
                  ['headingColor', 'Headings'],
                  ['text', 'Body Text'],
                  ['mutedText', 'Muted Text'],
                  ['accentColor', 'Accent'],
                  ['borderColor', 'Borders'],
                ] as const
              ).map(([field, label]) => (
                <label key={field} className="flex items-center justify-between gap-2 rounded-xl border border-[#EAD8C5] dark:border-[#242424] px-3 py-1.5">
                  <span className="font-medium truncate">{label}</span>
                  <input
                    type="color"
                    value={draft.footer.colors[field]}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        footer: { ...p.footer, colors: { ...p.footer.colors, [field]: e.target.value } },
                      }))
                    }
                    className="h-5 w-8 cursor-pointer border-0 bg-transparent"
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-[#181411] dark:text-white">
                Footer Quick Links ({draft.footer.quickLinks.length})
              </h3>
              <button
                type="button"
                onClick={() =>
                  setDraft((p) => ({
                    ...p,
                    footer: {
                      ...p.footer,
                      quickLinks: [
                        ...p.footer.quickLinks,
                        {
                          id: `ql-${Date.now()}`,
                          label: 'New Link',
                          to: '/',
                          visible: true,
                          sortOrder: p.footer.quickLinks.length + 1,
                        },
                      ],
                    },
                  }))
                }
                className="inline-flex items-center gap-1 rounded-xl bg-[#181411] dark:bg-[#168BFF] px-3 py-1.5 font-bold text-white"
              >
                <Plus className="w-3.5 h-3.5" /> Add Link
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {draft.footer.quickLinks.map((lnk, idx) => (
                <div
                  key={lnk.id}
                  className="flex items-center gap-2 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFFDF9] dark:bg-[#0F0F0F] p-2"
                >
                  <input
                    value={lnk.label}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        footer: {
                          ...p.footer,
                          quickLinks: p.footer.quickLinks.map((x) =>
                            x.id === lnk.id ? { ...x, label: e.target.value } : x
                          ),
                        },
                      }))
                    }
                    className="flex-1 rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] px-2 py-1 font-semibold"
                  />
                  <input
                    value={lnk.to}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        footer: {
                          ...p.footer,
                          quickLinks: p.footer.quickLinks.map((x) =>
                            x.id === lnk.id ? { ...x, to: e.target.value } : x
                          ),
                        },
                      }))
                    }
                    className="w-28 rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#050505] px-2 py-1"
                  />
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() =>
                      setDraft((p) => ({
                        ...p,
                        footer: { ...p.footer, quickLinks: moveLink(p.footer.quickLinks, idx, -1) },
                      }))
                    }
                    className="h-7 w-7 inline-flex items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#242424] disabled:opacity-30"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((p) => ({
                        ...p,
                        footer: {
                          ...p.footer,
                          quickLinks: p.footer.quickLinks.filter((x) => x.id !== lnk.id),
                        },
                      }))
                    }
                    className="h-7 w-7 inline-flex items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#242424] text-red-600"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <MediaPickerModal
        open={Boolean(pickerTarget)}
        title="Choose Logo Asset"
        defaultCategory="Brand & UI"
        defaultSection="brand"
        onClose={() => setPickerTarget(null)}
        onSelect={(asset: SelectedMediaAsset) => {
          if (pickerTarget === 'headerLogo') {
            setDraft((p) => ({ ...p, header: { ...p.header, logoUrl: asset.url } }));
          } else if (pickerTarget === 'footerLogo') {
            setDraft((p) => ({ ...p, footer: { ...p.footer, logoUrl: asset.url } }));
          }
          setPickerTarget(null);
        }}
      />
    </div>
  );
};

// ---------------------------------------------------------------------------
// 2. HERO & COMPANY INTRODUCTION EDITOR
// ---------------------------------------------------------------------------
export const HeroIntroEditor: React.FC = () => {
  const { pushToast } = useApp();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [saved, setSaved] = useState<HeroIntroCmsConfig>(DEFAULT_HERO_INTRO_CMS);
  const [draft, setDraft] = useState<HeroIntroCmsConfig>(DEFAULT_HERO_INTRO_CMS);
  const [pickerTarget, setPickerTarget] = useState<null | 'heroBg' | 'introImg'>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const cfg = await fetchControlModule('hero_intro', { mode: 'draft', force: true });
      setSaved(cfg);
      setDraft(cfg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 gap-2 text-xs text-[#6E5A49]">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading Hero &amp; Intro Editor…
      </div>
    );
  }

  return (
    <div className="space-y-5 text-xs">
      <CmsActionToolbar
        title="Hero Section & Company Introduction Editor"
        subtitle="Manage homepage headline, subheadline, buttons, optional background photo, equipment strip label, and company mission/vision."
        moduleKey="hero_intro"
        visibleToggle={{
          value: draft.hero.visible,
          onToggle: () => setDraft((p) => ({ ...p, hero: { ...p.hero, visible: !p.hero.visible } })),
        }}
        savingDraft={saving}
        publishing={publishing}
        onSaveDraft={async () => {
          setSaving(true);
          try {
            await saveControlModuleDraft('hero_intro', draft, 'Saved Hero & Intro draft');
            setSaved(draft);
            pushToast('Hero & Company Intro draft saved.', 'success');
          } finally {
            setSaving(false);
          }
        }}
        onPublish={async () => {
          setPublishing(true);
          try {
            await publishControlModule('hero_intro', draft, 'Published Hero & Intro');
            setSaved(draft);
            pushToast('Hero & Company Intro published live!', 'success');
          } finally {
            setPublishing(false);
          }
        }}
        onCancel={() => {
          setDraft(saved);
          pushToast('Discarded unsaved Hero edits.', 'info');
        }}
        onResetDefault={async () => {
          setPublishing(true);
          try {
            const def = await resetControlModuleToDefault('hero_intro', true);
            setSaved(def);
            setDraft(def);
            pushToast('Hero & Intro reset to defaults.', 'success');
          } finally {
            setPublishing(false);
          }
        }}
        onRestored={() => void load()}
      />

      {/* HERO BANNER */}
      <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 space-y-4">
        <h3 className="font-display text-sm font-bold text-[#181411] dark:text-white">Homepage Hero Banner</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          <label className="space-y-1">
            <span className="font-bold">Eyebrow</span>
            <input
              value={draft.hero.eyebrow}
              onChange={(e) => setDraft({ ...draft, hero: { ...draft.hero, eyebrow: e.target.value } })}
              className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
            />
          </label>
          <label className="space-y-1 md:col-span-2">
            <span className="font-bold">Main Headline</span>
            <input
              value={draft.hero.headline}
              onChange={(e) => setDraft({ ...draft, hero: { ...draft.hero, headline: e.target.value } })}
              className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 font-semibold"
            />
          </label>
          <label className="space-y-1 md:col-span-3">
            <span className="font-bold">Subheadline</span>
            <textarea
              rows={2}
              value={draft.hero.subheadline}
              onChange={(e) => setDraft({ ...draft, hero: { ...draft.hero, subheadline: e.target.value } })}
              className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
            />
          </label>
          <label className="space-y-1">
            <span className="font-bold">Primary CTA Label</span>
            <input
              value={draft.hero.primaryCtaLabel}
              onChange={(e) => setDraft({ ...draft, hero: { ...draft.hero, primaryCtaLabel: e.target.value } })}
              className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
            />
          </label>
          <label className="space-y-1">
            <span className="font-bold">Primary CTA Link</span>
            <input
              value={draft.hero.primaryCtaLink}
              onChange={(e) => setDraft({ ...draft, hero: { ...draft.hero, primaryCtaLink: e.target.value } })}
              className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
            />
          </label>
          <label className="space-y-1">
            <span className="font-bold">Secondary CTA Label</span>
            <input
              value={draft.hero.secondaryCtaLabel}
              onChange={(e) => setDraft({ ...draft, hero: { ...draft.hero, secondaryCtaLabel: e.target.value } })}
              className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
            />
          </label>
          <label className="space-y-1">
            <span className="font-bold">Hero Alignment</span>
            <select
              value={draft.hero.alignment}
              onChange={(e) =>
                setDraft({ ...draft, hero: { ...draft.hero, alignment: e.target.value as 'left' | 'center' } })
              }
              className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
            >
              <option value="left">Left Aligned</option>
              <option value="center">Centered</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-bold">Meta Location Line</span>
            <input
              value={draft.hero.metaNote}
              onChange={(e) => setDraft({ ...draft, hero: { ...draft.hero, metaNote: e.target.value } })}
              className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
            />
          </label>
          <div className="space-y-1">
            <span className="font-bold block">Optional Hero Background Image</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPickerTarget('heroBg')}
                className="inline-flex items-center gap-1 rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] px-3 py-2 font-semibold"
              >
                <FolderOpen className="w-3.5 h-3.5" /> {draft.hero.backgroundImageUrl ? 'Change' : 'Pick Image'}
              </button>
              {draft.hero.backgroundImageUrl && (
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, hero: { ...draft.hero, backgroundImageUrl: '' } })}
                  className="text-red-600 font-semibold"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
          <label className="inline-flex items-center gap-2 font-semibold pt-2">
            <input
              type="checkbox"
              checked={draft.hero.showEquipmentShowcase}
              onChange={(e) =>
                setDraft({ ...draft, hero: { ...draft.hero, showEquipmentShowcase: e.target.checked } })
              }
            />
            Show Equipment Sliders in Hero
          </label>
          <label className="inline-flex items-center gap-2 font-semibold pt-2">
            <input
              type="checkbox"
              checked={draft.hero.showAiCta}
              onChange={(e) => setDraft({ ...draft, hero: { ...draft.hero, showAiCta: e.target.checked } })}
            />
            Show SurveyX AI Button
          </label>
        </div>
      </div>

      {/* COMPANY INTRODUCTION */}
      <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-bold text-[#181411] dark:text-white">
            Company Introduction &amp; Mission (Team / About Section)
          </h3>
          <label className="inline-flex items-center gap-2 font-semibold">
            <input
              type="checkbox"
              checked={draft.companyIntro.visible}
              onChange={(e) =>
                setDraft({ ...draft, companyIntro: { ...draft.companyIntro, visible: e.target.checked } })
              }
            />
            Visible
          </label>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="font-bold">Heading</span>
            <input
              value={draft.companyIntro.heading}
              onChange={(e) =>
                setDraft({ ...draft, companyIntro: { ...draft.companyIntro, heading: e.target.value } })
              }
              className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
            />
          </label>
          <div className="space-y-1">
            <span className="font-bold block">Introduction Feature Photo</span>
            <div className="flex items-center gap-2">
              {draft.companyIntro.imageUrl && (
                <img src={draft.companyIntro.imageUrl} alt="Company Intro" className="h-9 w-14 rounded-lg object-cover border border-[#EAD8C5]" />
              )}
              <button
                type="button"
                onClick={() => setPickerTarget('introImg')}
                className="inline-flex items-center gap-1 rounded-xl border border-[#EAD8C5] dark:border-[#2A2A2A] px-3 py-2 font-semibold"
              >
                <FolderOpen className="w-3.5 h-3.5" /> Select Photo
              </button>
            </div>
          </div>
          <label className="space-y-1 md:col-span-2">
            <span className="font-bold">Company Description</span>
            <textarea
              rows={2}
              value={draft.companyIntro.description}
              onChange={(e) =>
                setDraft({ ...draft, companyIntro: { ...draft.companyIntro, description: e.target.value } })
              }
              className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
            />
          </label>
          <label className="space-y-1">
            <span className="font-bold">Mission Statement</span>
            <textarea
              rows={2}
              value={draft.companyIntro.missionText}
              onChange={(e) =>
                setDraft({ ...draft, companyIntro: { ...draft.companyIntro, missionText: e.target.value } })
              }
              className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
            />
          </label>
          <label className="space-y-1">
            <span className="font-bold">Vision Statement</span>
            <textarea
              rows={2}
              value={draft.companyIntro.visionText}
              onChange={(e) =>
                setDraft({ ...draft, companyIntro: { ...draft.companyIntro, visionText: e.target.value } })
              }
              className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
            />
          </label>
        </div>
      </div>

      <MediaPickerModal
        open={Boolean(pickerTarget)}
        title="Select Image"
        onClose={() => setPickerTarget(null)}
        onSelect={(asset) => {
          if (pickerTarget === 'heroBg') {
            setDraft((p) => ({ ...p, hero: { ...p.hero, backgroundImageUrl: asset.url } }));
          } else if (pickerTarget === 'introImg') {
            setDraft((p) => ({
              ...p,
              companyIntro: { ...p.companyIntro, imageUrl: asset.url, imageAlt: asset.altText || asset.title },
            }));
          }
          setPickerTarget(null);
        }}
      />
    </div>
  );
};

// ---------------------------------------------------------------------------
// 3. CURATED & VERTICAL SCROLLING GALLERY ITEMS EDITOR
// ---------------------------------------------------------------------------
export const GalleryItemsCuratedEditor: React.FC = () => {
  const { pushToast } = useApp();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [saved, setSaved] = useState<EditableGalleryCuratedItem[]>(DEFAULT_EDITABLE_GALLERY_ITEMS);
  const [draft, setDraft] = useState<EditableGalleryCuratedItem[]>(DEFAULT_EDITABLE_GALLERY_ITEMS);
  const [dragId, setDragId] = useState<string | null>(null);
  const [pickerTargetId, setPickerTargetId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchControlModule('gallery_items', { mode: 'draft', force: true });
      const sorted = [...list].sort((a, b) => a.sortOrder - b.sortOrder);
      setSaved(sorted);
      setDraft(sorted);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleDrop = (targetId: string) => {
    if (!dragId || dragId === targetId) {
      setDragId(null);
      return;
    }
    const from = draft.findIndex((i) => i.id === dragId);
    const to = draft.findIndex((i) => i.id === targetId);
    if (from < 0 || to < 0) return;
    const copy = [...draft];
    const [m] = copy.splice(from, 1);
    copy.splice(to, 0, m);
    setDraft(copy.map((item, idx) => ({ ...item, sortOrder: idx + 1 })));
    setDragId(null);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-10 gap-2 text-xs text-[#6E5A49]">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading Curated &amp; Vertical Gallery Items…
      </div>
    );
  }

  return (
    <div className="space-y-4 text-xs">
      <CmsActionToolbar
        title="Curated & Vertically Scrolling Gallery Items"
        subtitle="Edit, replace, assign vertical stream column (1/2/3), hide, or drag-reorder the showcase images displayed in the homepage gallery."
        moduleKey="gallery_items"
        savingDraft={saving}
        publishing={publishing}
        onSaveDraft={async () => {
          setSaving(true);
          try {
            await saveControlModuleDraft('gallery_items', draft, 'Saved Curated Gallery draft');
            setSaved(draft);
            pushToast('Curated Gallery items draft saved.', 'success');
          } finally {
            setSaving(false);
          }
        }}
        onPublish={async () => {
          setPublishing(true);
          try {
            await publishControlModule('gallery_items', draft, 'Published Curated Gallery items');
            setSaved(draft);
            pushToast('Curated Gallery items published live!', 'success');
          } finally {
            setPublishing(false);
          }
        }}
        onCancel={() => {
          setDraft(saved);
          pushToast('Discarded Gallery item edits.', 'info');
        }}
        onResetDefault={async () => {
          setPublishing(true);
          try {
            const def = await resetControlModuleToDefault('gallery_items', true);
            setSaved(def);
            setDraft(def);
            pushToast('Curated Gallery items restored to defaults.', 'success');
          } finally {
            setPublishing(false);
          }
        }}
        onRestored={() => void load()}
      />

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setPickerTargetId('__new__')}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#181411] dark:bg-[#168BFF] px-3.5 py-2 font-bold text-white"
        >
          <Plus className="w-3.5 h-3.5" /> Add Curated / Vertical Image
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {draft.map((item, idx) => (
          <article
            key={item.id}
            draggable
            onDragStart={() => setDragId(item.id)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => handleDrop(item.id)}
            className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] overflow-hidden shadow-sm flex flex-col justify-between"
          >
            <div>
              <div className="relative aspect-[16/10] w-full bg-[#F5EFE6] dark:bg-[#050505] overflow-hidden">
                <img
                  src={item.url}
                  alt={item.title}
                  style={{ objectPosition: item.focalPosition || 'center' }}
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-lg bg-black/65 px-2 py-1 text-[10px] font-bold text-white">
                  <GripVertical className="w-3 h-3" /> #{idx + 1}
                </span>
                <div className="absolute top-2 right-2 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((p) =>
                        p.map((x) => (x.id === item.id ? { ...x, featured: !x.featured } : x))
                      )
                    }
                    className={`h-7 w-7 rounded-lg inline-flex items-center justify-center ${
                      item.featured ? 'bg-amber-500 text-white' : 'bg-black/60 text-white/80'
                    }`}
                  >
                    <Star className={`w-3.5 h-3.5 ${item.featured ? 'fill-white' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((p) =>
                        p.map((x) => (x.id === item.id ? { ...x, published: !x.published } : x))
                      )
                    }
                    className={`h-7 w-7 rounded-lg inline-flex items-center justify-center ${
                      item.published ? 'bg-emerald-600 text-white' : 'bg-zinc-700 text-zinc-200'
                    }`}
                  >
                    {item.published ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
              <div className="p-3.5 space-y-2">
                <input
                  value={item.title}
                  onChange={(e) =>
                    setDraft((p) =>
                      p.map((x) => (x.id === item.id ? { ...x, title: e.target.value } : x))
                    )
                  }
                  className="w-full rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-2.5 py-1.5 font-bold"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={item.category}
                    onChange={(e) =>
                      setDraft((p) =>
                        p.map((x) => (x.id === item.id ? { ...x, category: e.target.value } : x))
                      )
                    }
                    placeholder="Category"
                    className="rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-2 py-1"
                  />
                  <select
                    value={item.verticalColumn || 1}
                    onChange={(e) =>
                      setDraft((p) =>
                        p.map((x) =>
                          x.id === item.id
                            ? { ...x, verticalColumn: Number(e.target.value) as 1 | 2 | 3 }
                            : x
                        )
                      )
                    }
                    title="Vertical scrolling column"
                    className="rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-2 py-1"
                  >
                    <option value={1}>Vertical Col 1</option>
                    <option value={2}>Vertical Col 2</option>
                    <option value={3}>Vertical Col 3</option>
                  </select>
                  <select
                    value={item.aspectRatio || 'auto'}
                    onChange={(e) =>
                      setDraft((p) =>
                        p.map((x) =>
                          x.id === item.id
                            ? { ...x, aspectRatio: e.target.value as FramingAspectRatio }
                            : x
                        )
                      )
                    }
                    title="Aspect ratio (Editorial Bento)"
                    className="rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-2 py-1"
                  >
                    <option value="auto">Aspect: Auto</option>
                    <option value="4/3">4:3 Standard</option>
                    <option value="16/10">16:10 Wide</option>
                    <option value="16/9">16:9 Cinema</option>
                    <option value="3/2">3:2 Photo</option>
                    <option value="1/1">1:1 Square</option>
                    <option value="3/4">3:4 Portrait</option>
                    <option value="21/9">21:9 Pan</option>
                  </select>
                  <select
                    value={item.objectFit || 'cover'}
                    onChange={(e) =>
                      setDraft((p) =>
                        p.map((x) =>
                          x.id === item.id
                            ? { ...x, objectFit: e.target.value as 'cover' | 'contain' }
                            : x
                        )
                      )
                    }
                    title="Image fit"
                    className="rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-2 py-1"
                  >
                    <option value="cover">Fit: Cover</option>
                    <option value="contain">Fit: Contain</option>
                  </select>
                  <select
                    value={item.focalPosition || 'center'}
                    onChange={(e) =>
                      setDraft((p) =>
                        p.map((x) => (x.id === item.id ? { ...x, focalPosition: e.target.value } : x))
                      )
                    }
                    title="Focal point"
                    className="rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-2 py-1"
                  >
                    <option value="center">Focus: Center</option>
                    <option value="top">Focus: Top</option>
                    <option value="bottom">Focus: Bottom</option>
                    <option value="left">Focus: Left</option>
                    <option value="right">Focus: Right</option>
                  </select>
                  <select
                    value={item.captionPosition || 'overlay'}
                    onChange={(e) =>
                      setDraft((p) =>
                        p.map((x) =>
                          x.id === item.id
                            ? { ...x, captionPosition: e.target.value as CaptionPositionMode }
                            : x
                        )
                      )
                    }
                    title="Caption placement"
                    className="rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-2 py-1"
                  >
                    <option value="overlay">Caption: Overlay</option>
                    <option value="below">Caption: Below</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="border-t border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] p-2.5 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPickerTargetId(item.id)}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-[#181411] dark:bg-[#168BFF] px-2.5 py-1.5 font-bold text-white"
              >
                <FolderOpen className="w-3 h-3" /> Replace Image
              </button>
              <button
                type="button"
                onClick={() => setDraft((p) => p.filter((x) => x.id !== item.id))}
                className="h-7 w-7 inline-flex items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#242424] text-red-600"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </article>
        ))}
      </div>

      <MediaPickerModal
        open={Boolean(pickerTargetId)}
        title="Choose Gallery Image"
        defaultCategory="Field Operations"
        defaultSection="gallery"
        onClose={() => setPickerTargetId(null)}
        onSelect={(asset) => {
          if (pickerTargetId === '__new__') {
            setDraft((p) => [
              ...p,
              {
                id: `cur-${Date.now()}`,
                url: asset.url,
                title: asset.title,
                category: asset.category,
                location: 'Pune, Maharashtra',
                caption: asset.caption,
                focalPosition: 'center',
                featured: false,
                published: true,
                sortOrder: p.length + 1,
                verticalColumn: (((p.length % 3) + 1) as 1 | 2 | 3),
              },
            ]);
          } else if (pickerTargetId) {
            setDraft((p) =>
              p.map((x) => (x.id === pickerTargetId ? { ...x, url: asset.url } : x))
            );
          }
          setPickerTargetId(null);
        }}
      />
    </div>
  );
};

// ---------------------------------------------------------------------------
// 4. SERVICES SECTION EDITOR
// ---------------------------------------------------------------------------
export const ServicesSectionEditor: React.FC = () => {
  const { pushToast } = useApp();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [saved, setSaved] = useState<ServicesCmsConfig>(DEFAULT_SERVICES_CMS);
  const [draft, setDraft] = useState<ServicesCmsConfig>(DEFAULT_SERVICES_CMS);
  const [pickerSvcId, setPickerSvcId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const cfg = await fetchControlModule('services_cms', { mode: 'draft', force: true });
      setSaved(cfg);
      setDraft(cfg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 gap-2 text-xs text-[#6E5A49]">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading Services Manager…
      </div>
    );
  }

  return (
    <div className="space-y-5 text-xs">
      <CmsActionToolbar
        title="Services Section & Service Items Manager"
        subtitle="Add, edit, reorder, assign photos, hide, or style the surveying services directory."
        moduleKey="services_cms"
        visibleToggle={{
          value: draft.visible,
          onToggle: () => setDraft((p) => ({ ...p, visible: !p.visible })),
        }}
        savingDraft={saving}
        publishing={publishing}
        onSaveDraft={async () => {
          setSaving(true);
          try {
            await saveControlModuleDraft('services_cms', draft, 'Saved Services draft');
            setSaved(draft);
            pushToast('Services draft saved.', 'success');
          } finally {
            setSaving(false);
          }
        }}
        onPublish={async () => {
          setPublishing(true);
          try {
            await publishControlModule('services_cms', draft, 'Published Services');
            setSaved(draft);
            pushToast('Services published live!', 'success');
          } finally {
            setPublishing(false);
          }
        }}
        onCancel={() => {
          setDraft(saved);
          pushToast('Discarded Services edits.', 'info');
        }}
        onResetDefault={async () => {
          setPublishing(true);
          try {
            const def = await resetControlModuleToDefault('services_cms', true);
            setSaved(def);
            setDraft(def);
            pushToast('Services reset to defaults.', 'success');
          } finally {
            setPublishing(false);
          }
        }}
        onRestored={() => void load()}
      />

      <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 grid grid-cols-1 md:grid-cols-3 gap-3">
        <label className="space-y-1">
          <span className="font-bold">Eyebrow</span>
          <input
            value={draft.eyebrow}
            onChange={(e) => setDraft({ ...draft, eyebrow: e.target.value })}
            className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
          />
        </label>
        <label className="space-y-1">
          <span className="font-bold">Section Title</span>
          <input
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
          />
        </label>
        <label className="space-y-1">
          <span className="font-bold">Display Layout</span>
          <select
            value={draft.layoutMode}
            onChange={(e) => setDraft({ ...draft, layoutMode: e.target.value as 'drafting-sheet' | 'cards' })}
            className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
          >
            <option value="drafting-sheet">Interactive Drafting Sheet (Default)</option>
            <option value="cards">Grid Cards View</option>
          </select>
        </label>
        <label className="space-y-1 md:col-span-2">
          <span className="font-bold">Subtitle</span>
          <input
            value={draft.subtitle}
            onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })}
            className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
          />
        </label>
        <label className="space-y-1">
          <span className="font-bold">Button Label</span>
          <input
            value={draft.ctaLabel}
            onChange={(e) => setDraft({ ...draft, ctaLabel: e.target.value })}
            className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
          />
        </label>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => {
            const nextItem: EditableServiceItem = {
              id: `svc-${Date.now()}`,
              code: `SR-0${draft.items.length + 1}`,
              title: 'New Surveying Service',
              shortDesc: 'Precision geospatial measurement and CAD mapping.',
              typicalInstrument: 'Leica Total Station / Trimble GNSS',
              whoNeedsIt: 'Landowners, civil engineers, and developers.',
              whatYouReceive: ['Verified CAD Drawing (.dwg/.pdf)', 'Boundary coordinates table'],
              whatToKeepReady: ['Property location & 7/12 extract copy'],
              iconKey: 'compass',
              visible: true,
              sortOrder: draft.items.length + 1,
            };
            setDraft((p) => ({ ...p, items: [...p.items, nextItem] }));
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#181411] dark:bg-[#168BFF] px-3.5 py-2 font-bold text-white"
        >
          <Plus className="w-3.5 h-3.5" /> Add Survey Service
        </button>
      </div>

      <div className="space-y-3">
        {draft.items.map((svc, idx) => (
          <div
            key={svc.id}
            className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] font-bold text-[#B47B1B] dark:text-[#38BDF8]">{svc.code}</span>
                <span className="font-display text-sm font-bold text-[#181411] dark:text-white">{svc.title}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => {
                    const copy = [...draft.items];
                    const [m] = copy.splice(idx, 1);
                    copy.splice(idx - 1, 0, m);
                    setDraft({ ...draft, items: copy.map((x, i) => ({ ...x, sortOrder: i + 1 })) });
                  }}
                  className="h-7 w-7 inline-flex items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#242424] disabled:opacity-35"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPickerSvcId(svc.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#EAD8C5] dark:border-[#242424] px-2.5 py-1 font-semibold"
                >
                  <FolderOpen className="w-3 h-3" /> {svc.imageUrl ? 'Change Image' : 'Add Photo'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      items: p.items.map((x) => (x.id === svc.id ? { ...x, visible: !x.visible } : x)),
                    }))
                  }
                  className="h-7 w-7 inline-flex items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#242424]"
                >
                  {svc.visible ? <Eye className="w-3.5 h-3.5 text-emerald-600" /> : <EyeOff className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, items: p.items.filter((x) => x.id !== svc.id) }))}
                  className="h-7 w-7 inline-flex items-center justify-center rounded-lg border border-[#EAD8C5] dark:border-[#242424] text-red-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                value={svc.title}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    items: p.items.map((x) => (x.id === svc.id ? { ...x, title: e.target.value } : x)),
                  }))
                }
                placeholder="Service Title"
                className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2 font-semibold"
              />
              <input
                value={svc.typicalInstrument}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    items: p.items.map((x) =>
                      x.id === svc.id ? { ...x, typicalInstrument: e.target.value } : x
                    ),
                  }))
                }
                placeholder="Typical Instrument"
                className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
              />
              <input
                value={svc.whoNeedsIt}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    items: p.items.map((x) => (x.id === svc.id ? { ...x, whoNeedsIt: e.target.value } : x)),
                  }))
                }
                placeholder="Who Needs It"
                className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
              />
              <textarea
                rows={2}
                value={svc.shortDesc}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    items: p.items.map((x) => (x.id === svc.id ? { ...x, shortDesc: e.target.value } : x)),
                  }))
                }
                placeholder="Short service summary"
                className="md:col-span-3 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
              />
            </div>
          </div>
        ))}
      </div>

      <MediaPickerModal
        open={Boolean(pickerSvcId)}
        title="Assign Service Photo"
        onClose={() => setPickerSvcId(null)}
        onSelect={(asset) => {
          if (pickerSvcId) {
            setDraft((p) => ({
              ...p,
              items: p.items.map((x) => (x.id === pickerSvcId ? { ...x, imageUrl: asset.url } : x)),
            }));
          }
          setPickerSvcId(null);
        }}
      />
    </div>
  );
};

// ---------------------------------------------------------------------------
// 5. CONTACT & QUOTATION FORM EDITOR
// ---------------------------------------------------------------------------
export const ContactQuotationEditor: React.FC = () => {
  const { pushToast } = useApp();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [saved, setSaved] = useState<ContactQuotationCmsConfig>(DEFAULT_CONTACT_CMS);
  const [draft, setDraft] = useState<ContactQuotationCmsConfig>(DEFAULT_CONTACT_CMS);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const cfg = await fetchControlModule('contact_cms', { mode: 'draft', force: true });
      setSaved(cfg);
      setDraft(cfg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 gap-2 text-xs text-[#6E5A49]">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading Contact &amp; Quotation Settings…
      </div>
    );
  }

  return (
    <div className="space-y-5 text-xs">
      <CmsActionToolbar
        title="Contact & Quotation Form Settings"
        subtitle="Manage Ganesh Peth office address, phone/WhatsApp (+91 9975765600), quotation field visibility, and receipt confirmation messages."
        moduleKey="contact_cms"
        visibleToggle={{
          value: draft.visible,
          onToggle: () => setDraft((p) => ({ ...p, visible: !p.visible })),
        }}
        savingDraft={saving}
        publishing={publishing}
        onSaveDraft={async () => {
          setSaving(true);
          try {
            await saveControlModuleDraft('contact_cms', draft, 'Saved Contact & Quotation draft');
            setSaved(draft);
            pushToast('Contact & Quotation draft saved.', 'success');
          } finally {
            setSaving(false);
          }
        }}
        onPublish={async () => {
          setPublishing(true);
          try {
            await publishControlModule('contact_cms', draft, 'Published Contact & Quotation settings');
            setSaved(draft);
            pushToast('Contact & Quotation settings published live!', 'success');
          } finally {
            setPublishing(false);
          }
        }}
        onCancel={() => {
          setDraft(saved);
          pushToast('Discarded Contact edits.', 'info');
        }}
        onResetDefault={async () => {
          setPublishing(true);
          try {
            const def = await resetControlModuleToDefault('contact_cms', true);
            setSaved(def);
            setDraft(def);
            pushToast('Contact & Quotation settings reset to defaults.', 'success');
          } finally {
            setPublishing(false);
          }
        }}
        onRestored={() => void load()}
      />

      <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          <label className="space-y-1">
            <span className="font-bold">Section Eyebrow</span>
            <input
              value={draft.eyebrow}
              onChange={(e) => setDraft({ ...draft, eyebrow: e.target.value })}
              className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
            />
          </label>
          <label className="space-y-1 md:col-span-2">
            <span className="font-bold">Section Title</span>
            <input
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
            />
          </label>
          <label className="space-y-1">
            <span className="font-bold">Office Address</span>
            <input
              value={draft.officeAddress}
              onChange={(e) => setDraft({ ...draft, officeAddress: e.target.value })}
              className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
            />
          </label>
          <label className="space-y-1">
            <span className="font-bold">Phone Display</span>
            <input
              value={draft.phone}
              onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
              className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
            />
          </label>
          <label className="space-y-1">
            <span className="font-bold">Admin WhatsApp Digits (e.g. 919975765600)</span>
            <input
              value={draft.whatsappDigits}
              onChange={(e) => setDraft({ ...draft, whatsappDigits: e.target.value })}
              className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
            />
          </label>
          <label className="space-y-1">
            <span className="font-bold">Business Email</span>
            <input
              value={draft.email}
              onChange={(e) => setDraft({ ...draft, email: e.target.value })}
              className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
            />
          </label>
          <label className="space-y-1">
            <span className="font-bold">Working Hours</span>
            <input
              value={draft.workingHours}
              onChange={(e) => setDraft({ ...draft, workingHours: e.target.value })}
              className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
            />
          </label>
          <label className="space-y-1">
            <span className="font-bold">Submit Button Text</span>
            <input
              value={draft.submitButtonLabel}
              onChange={(e) => setDraft({ ...draft, submitButtonLabel: e.target.value })}
              className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
            />
          </label>
          <label className="space-y-1 md:col-span-2">
            <span className="font-bold">Confirmation Heading</span>
            <input
              value={draft.confirmationHeading}
              onChange={(e) => setDraft({ ...draft, confirmationHeading: e.target.value })}
              className="w-full rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#050505] px-3 py-2"
            />
          </label>
          <label className="inline-flex items-center gap-2 font-semibold pt-4">
            <input
              type="checkbox"
              checked={draft.enableWhatsAppReceiptDispatch}
              onChange={(e) =>
                setDraft({ ...draft, enableWhatsAppReceiptDispatch: e.target.checked })
              }
            />
            Show Direct WhatsApp Dispatch Button After Receipt
          </label>
        </div>

        <div className="border-t border-[#EAD8C5] dark:border-[#242424] pt-4 space-y-2">
          <p className="font-bold text-[#181411] dark:text-white">Visible Quotation Form Fields</p>
          <div className="flex flex-wrap gap-4">
            {(
              [
                ['showEmail', 'Email'],
                ['showCityDistrict', 'City / District'],
                ['showPreferredContact', 'Preferred Contact'],
                ['showPropertyType', 'Property Type'],
                ['showPlotNumber', 'Plot / Survey / Gat No.'],
                ['showLandArea', 'Land Area'],
                ['showPreferredDate', 'Preferred Date'],
                ['showAttachments', 'Site File Upload'],
                ['showAdditionalRequirements', 'Additional Notes'],
              ] as const
            ).map(([k, label]) => (
              <label key={k} className="inline-flex items-center gap-1.5 font-medium">
                <input
                  type="checkbox"
                  checked={draft.fieldToggles[k]}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      fieldToggles: { ...p.fieldToggles, [k]: e.target.checked },
                    }))
                  }
                />
                {label}
              </label>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
