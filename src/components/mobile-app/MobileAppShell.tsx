import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Briefcase,
  Calendar,
  ChevronRight,
  Compass,
  Film,
  FolderKanban,
  Globe,
  Home,
  Images,
  Info,
  Languages,
  Loader2,
  LogOut,
  MapPin,
  Menu,
  MessageCircle,
  Moon,
  Phone,
  Settings,
  Shield,
  Sparkles,
  Sun,
  UserCheck,
  Users,
  Video,
  Wrench,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { apiFetch } from '../../lib/api';
import { fetchPublicGalleryCached } from '../../lib/galleryCache';
import {
  fetchPublishedFirestoreMedia,
  isVideoContentType,
  normalizeCategoryLabel,
  type FirebaseGalleryMediaItem,
} from '../../lib/galleryFirebase';
import { BUSINESS_CONFIG, buildWhatsAppLink } from '../../config/business';
import { EquipmentShowcaseSection } from '../sections/EquipmentShowcaseSection';
import { NotificationBell } from '../ui/NotificationBell';
import { AdaptiveImage } from '../ui/AdaptiveImage';
import { useAutoTranslate } from '../../lib/autoTranslate';
import { useT } from '../../lib/i18n';
import {
  TeamMemberProfileModal,
  type PublicTeamMemberProfile,
} from '../team/TeamMemberProfileModal';
import { FullscreenImageViewer } from '../gallery/FullscreenImageViewer';
import type { PublicSurveyProject } from '../../pages/SurveyProjectsPage';
import type { GalleryImageItem } from '../../types/platform';
import type { LocaleCode } from '../../content';

type AppTab = 'home' | 'services' | 'projects' | 'gallery' | 'ai';
type MoreSheetView = 'menu' | 'about' | 'team' | 'equipment' | 'contact' | 'settings';

interface UnifiedAppMedia {
  id: string;
  url: string;
  title: string;
  category: string;
  location?: string;
  caption?: string;
  date?: string;
  isVideo: boolean;
  sortOrder: number;
}

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('') || 'SR'
  );
}

const SERVICES_LIST = [
  {
    title: 'Boundary & Demarcation',
    desc: 'Accurate plot corner recovery and physical marking using Leica TS10 and GNSS/RTK.',
  },
  {
    title: 'Topographic & Contour Survey',
    desc: 'Detailed ground elevation, spot levels, drainage mapping, and CAD contour plans.',
  },
  {
    title: 'Layout & Plot Subdivision',
    desc: 'Road centerline staking, plot numbering, and construction benchmark setting.',
  },
  {
    title: 'Road & Canal Levelling',
    desc: 'Longitudinal and cross-section profiling with calibrated digital auto levels.',
  },
  {
    title: 'Building Column & As-Built Layout',
    desc: 'Foundation grid transfer and final structural verification against approved drawings.',
  },
];

const AI_STARTER_PROMPTS = [
  'Which documents do I need for a land boundary survey?',
  'Difference between Total Station and DGPS/RTK survey',
  'How long does a 5-acre topographic contour survey take?',
  'How to read a 7/12 extract area in Guntha and Hectare?',
];

export const MobileAppShell: React.FC = () => {
  const {
    theme,
    toggleTheme,
    locale,
    setLocale,
    user,
    profile,
    isAdmin,
    openAuthModal,
    signOutUser,
    businessSettings,
  } = useApp();
  const t = useT();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [moreOpen, setMoreOpen] = useState(false);
  const [moreView, setMoreView] = useState<MoreSheetView>('menu');
  const [team, setTeam] = useState<PublicTeamMemberProfile[]>([]);
  const [selectedMember, setSelectedMember] = useState<PublicTeamMemberProfile | null>(null);
  const [projects, setProjects] = useState<PublicSurveyProject[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [selectedProject, setSelectedProject] = useState<PublicSurveyProject | null>(null);

  const [apiImages, setApiImages] = useState<GalleryImageItem[]>([]);
  const [fbMedia, setFbMedia] = useState<FirebaseGalleryMediaItem[]>([]);
  const [galleryLoading, setGalleryLoading] = useState(true);
  const [galleryMode, setGalleryMode] = useState<'all' | 'photos' | 'videos'>('all');
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  const loadSharedData = useCallback(async (force = false) => {
    try {
      const [teamRes, galRes, fbRes, projRes] = await Promise.allSettled([
        apiFetch<{ team: PublicTeamMemberProfile[] }>('/api/public/team'),
        fetchPublicGalleryCached(force, false),
        fetchPublishedFirestoreMedia(force),
        apiFetch<{ projects?: PublicSurveyProject[] }>('/api/public/survey-projects'),
      ]);
      if (teamRes.status === 'fulfilled') setTeam(teamRes.value.team || []);
      if (galRes.status === 'fulfilled') {
        setApiImages(galRes.value.images || []);
      }
      if (fbRes.status === 'fulfilled') setFbMedia(fbRes.value || []);
      if (projRes.status === 'fulfilled') setProjects(projRes.value.projects || []);
    } finally {
      setGalleryLoading(false);
      setProjectsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSharedData(false);
    const onRealtime = () => void loadSharedData(true);
    window.addEventListener('sr:realtime', onRealtime);
    return () => window.removeEventListener('sr:realtime', onRealtime);
  }, [loadSharedData]);

  useEffect(() => {
    document.body.style.overflow = moreOpen || selectedProject ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [moreOpen, selectedProject]);

  // Exact same live Gallery + Videos + Admin Sort Order as main website (strictly Gallery uploads)
  const syncedGallery = useMemo<UnifiedAppMedia[]>(() => {
    const out: UnifiedAppMedia[] = [];
    const seen = new Set<string>();

    const sortedFb = [...fbMedia].sort((a, b) => a.sortOrder - b.sortOrder);
    for (const item of sortedFb) {
      if (!item.published || item.archived || !item.downloadUrl) continue;
      if (item.section !== 'gallery' && item.section !== 'both') continue;
      if (seen.has(item.downloadUrl)) continue;
      seen.add(item.downloadUrl);
      const cleanTitle = (item.title || '').trim();
      const rawCaption = (item.caption || '').trim();
      const cleanCaption =
        rawCaption && rawCaption.toLowerCase() !== cleanTitle.toLowerCase() ? rawCaption : undefined;
      out.push({
        id: `fb-${item.id}`,
        url: item.downloadUrl,
        title: cleanTitle || item.title,
        category: normalizeCategoryLabel(item.category),
        location: item.location || undefined,
        caption: cleanCaption,
        date: item.dateOfWork || undefined,
        isVideo: isVideoContentType(item.contentType, item.downloadUrl),
        sortOrder: item.sortOrder,
      });
    }

    const sortedApi = [...apiImages].sort(
      (a, b) =>
        (typeof a.sortOrder === 'number' ? a.sortOrder : a.id) -
        (typeof b.sortOrder === 'number' ? b.sortOrder : b.id)
    );
    for (const img of sortedApi) {
      const placements =
        img.assignedSections && img.assignedSections.length > 0
          ? img.assignedSections
          : ['gallery'];
      if (!placements.includes('gallery')) continue;
      if (!img.imageUrl || seen.has(img.imageUrl)) continue;
      seen.add(img.imageUrl);
      const cleanTitle = (img.projectTitle || '').trim();
      const rawCaption = (img.caption || '').trim();
      const cleanCaption =
        rawCaption && rawCaption.toLowerCase() !== cleanTitle.toLowerCase() ? rawCaption : undefined;
      out.push({
        id: `api-${img.id}`,
        url: img.imageUrl,
        title: cleanTitle || img.projectTitle,
        category: normalizeCategoryLabel(img.surveyType),
        location: img.location || undefined,
        caption: cleanCaption,
        date: img.dateOfWork || undefined,
        isVideo: isVideoContentType(img.mimeType, img.imageUrl),
        sortOrder: 10000 + (typeof img.sortOrder === 'number' ? img.sortOrder : img.id),
      });
    }

    return out.sort((a, b) => a.sortOrder - b.sortOrder);
  }, [apiImages, fbMedia]);

  const syncedPhotos = useMemo(() => syncedGallery.filter((m) => !m.isVideo), [syncedGallery]);
  const syncedVideos = useMemo(() => syncedGallery.filter((m) => m.isVideo), [syncedGallery]);

  const displayTeam: PublicTeamMemberProfile[] = useMemo(
    () =>
      team.length > 0
        ? team
        : [
            {
              id: 'owner',
              name: BUSINESS_CONFIG.owner.name,
              roleTitle: BUSINESS_CONFIG.owner.role,
              phone: BUSINESS_CONFIG.owner.phoneDisplay,
              shortBio: 'Founder & principal surveyor at S.R. Associates.',
              isOwner: true,
            },
            ...BUSINESS_CONFIG.team.map((m) => ({
              id: m.id,
              name: m.name,
              roleTitle: m.role,
              phone: m.phoneDisplay,
              shortBio: 'Field surveying specialist at S.R. Associates.',
            })),
          ],
    [team]
  );

  // Full automatic translation inside the Mobile App
  const appTexts = useMemo(() => {
    const arr: string[] = [
      'Field Surveying App',
      'Precision Land Surveying in Your Pocket',
      'Explore services, live survey projects, field photography, videos, and quick surveying guidance.',
      'Latest Field Photos',
      'View all',
      'Need a Land Survey Quote?',
      'Submit plot details for a fast official receipt.',
      'Surveying Services',
      'Request Quotation',
      'Survey Projects',
      'Full list',
      'SurveyX AI Assistant',
      'Get instant help with land measurement conversions, survey documents, and equipment comparisons.',
      'Open Full AI Assistant',
      'Common Questions',
      'About Us',
      'Switch to Full Website',
      'Completed',
      'Ongoing',
      'Planned',
      ...SERVICES_LIST.flatMap((s) => [s.title, s.desc]),
      ...AI_STARTER_PROMPTS,
    ];
    syncedGallery.forEach((m) => {
      arr.push(m.title);
      if (m.category) arr.push(m.category);
      if (m.caption) arr.push(m.caption);
      if (m.location) arr.push(m.location);
    });
    projects.forEach((p) => {
      arr.push(p.title, p.projectType);
      if (p.location) arr.push(p.location);
      if (p.description) arr.push(p.description);
      if (p.technicalDetails) arr.push(p.technicalDetails);
    });
    displayTeam.forEach((m) => {
      if (m.roleTitle) arr.push(m.roleTitle);
      if (m.shortBio) arr.push(m.shortBio);
    });
    return arr;
  }, [displayTeam, projects, syncedGallery]);
  const tr = useAutoTranslate(appTexts);

  const phoneDisplay = businessSettings.phone || BUSINESS_CONFIG.owner.phoneDisplay;
  const waDigits = phoneDisplay.replace(/\D/g, '') || BUSINESS_CONFIG.owner.whatsappDigits;

  const openMoreAt = (view: MoreSheetView) => {
    setMoreView(view);
    setMoreOpen(true);
  };

  const languageOptions: Array<{ code: LocaleCode; label: string }> = [
    { code: 'en', label: 'English' },
    { code: 'mr', label: 'मराठी' },
    { code: 'hi', label: 'हिन्दी' },
  ];

  const showPhotos = galleryMode === 'all' || galleryMode === 'photos';
  const showVideos = galleryMode === 'all' || galleryMode === 'videos';

  return (
    <div className="min-h-screen bg-[#F1F5F9] dark:bg-[#06090F] text-[#0F172A] dark:text-[#F8FAFC] flex flex-col max-w-md mx-auto shadow-2xl border-x border-[#CBD5E1]/70 dark:border-[#1E293B] pb-24 font-sans">
      {/* Distinct Mobile-First Top App Bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 bg-[#0F172A] text-white px-4 py-3 shadow-md">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={BUSINESS_CONFIG.logoSrc}
            alt="SR Associates"
            className="h-9 w-9 rounded-xl object-contain bg-white p-0.5 shrink-0"
          />
          <div className="min-w-0">
            <p className="font-display text-sm font-bold truncate leading-tight">
              S.R. Associates
            </p>
            <p className="text-[10px] text-[#38BDF8] font-medium truncate">
              {tr('Field Surveying App')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <NotificationBell />
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="h-9 w-9 rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center transition-colors"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-300" />
            ) : (
              <Moon className="w-4 h-4 text-sky-200" />
            )}
          </button>
          <button
            type="button"
            onClick={() => openMoreAt('menu')}
            aria-label={t('common.more')}
            className="h-9 px-2.5 rounded-xl bg-[#0EA5E9] hover:bg-[#0284C7] text-white text-[11px] font-bold inline-flex items-center gap-1 transition-colors"
          >
            <Menu className="w-4 h-4" />
            {t('common.more')}
          </button>
        </div>
      </header>

      {/* Main Mobile App Body */}
      <main className="flex-1 p-4 space-y-5">
        {activeTab === 'home' && (
          <>
            <section className="rounded-3xl bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#0C4A6E] text-white p-5 space-y-3.5 shadow-lg">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#38BDF8]">
                Daund · Pune · Maharashtra
              </p>
              <h1 className="font-display text-xl font-bold leading-snug">
                {tr('Precision Land Surveying in Your Pocket')}
              </h1>
              <p className="text-xs text-slate-200 leading-relaxed">
                {tr(
                  'Explore services, live survey projects, field photography, videos, and quick surveying guidance.'
                )}
              </p>
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <a
                  href={`tel:${phoneDisplay.replace(/\s+/g, '')}`}
                  className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#0EA5E9] text-white py-2.5 text-xs font-bold shadow-sm"
                >
                  <Phone className="w-4 h-4" /> {t('common.call')}
                </a>
                <a
                  href={buildWhatsAppLink(waDigits, BUSINESS_CONFIG.whatsappPrefill)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-white/12 text-white border border-white/20 py-2.5 text-xs font-bold"
                >
                  <MessageCircle className="w-4 h-4 text-[#38BDF8]" /> {t('common.whatsapp')}
                </a>
              </div>
            </section>

            {/* Quick App Shortcuts */}
            <section className="grid grid-cols-2 gap-2.5">
              {[
                {
                  label: t('nav.services'),
                  sub: '5',
                  icon: Briefcase,
                  onClick: () => setActiveTab('services'),
                },
                {
                  label: t('nav.projects'),
                  sub: `${projects.length}`,
                  icon: FolderKanban,
                  onClick: () => setActiveTab('projects'),
                },
                {
                  label: t('nav.gallery'),
                  sub: `${syncedPhotos.length} · ${syncedVideos.length}`,
                  icon: Images,
                  onClick: () => setActiveTab('gallery'),
                },
                {
                  label: 'SurveyX AI',
                  sub: 'Q&A',
                  icon: Sparkles,
                  onClick: () => setActiveTab('ai'),
                },
              ].map((tile) => {
                const Icon = tile.icon;
                return (
                  <button
                    key={tile.label}
                    type="button"
                    onClick={tile.onClick}
                    className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0F172A] p-3.5 text-left space-y-2 shadow-sm active:scale-[0.98] transition-transform"
                  >
                    <span className="h-9 w-9 rounded-xl bg-[#E0F2FE] dark:bg-[#0EA5E9]/20 text-[#0284C7] dark:text-[#38BDF8] flex items-center justify-center">
                      <Icon className="w-4 h-4" />
                    </span>
                    <div>
                      <p className="font-display text-sm font-bold">{tile.label}</p>
                      <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                        {tile.sub}
                      </p>
                    </div>
                  </button>
                );
              })}
            </section>

            {/* Latest Uploaded Gallery Preview (Strict zero-crop AdaptiveImage) */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-bold">{tr('Latest Field Photos')}</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('gallery')}
                  className="text-xs font-bold text-[#0284C7] dark:text-[#38BDF8] inline-flex items-center gap-0.5"
                >
                  {tr('View all')} <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
              {galleryLoading ? (
                <div className="flex items-center justify-center py-6 gap-2 text-xs text-[#64748B]">
                  <Loader2 className="w-4 h-4 animate-spin" /> {t('common.loading')}
                </div>
              ) : syncedPhotos.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#CBD5E1] dark:border-[#1E293B] bg-white dark:bg-[#0F172A] p-5 text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
                  {t('gallery.emptyDesc')}
                </div>
              ) : (
                <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1 items-start">
                  {syncedPhotos.slice(0, 6).map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setGalleryMode('photos');
                        setViewerIndex(idx);
                      }}
                      className="shrink-0 w-36 rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0F172A] overflow-hidden text-left shadow-sm"
                    >
                      <AdaptiveImage
                        src={item.url}
                        alt={tr(item.title)}
                        initialAspect="4 / 3"
                        maxHeightPx={120}
                      />
                      <p className="px-2.5 py-2 text-[11px] font-semibold truncate">
                        {tr(item.title)}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </section>

            <Link
              to="/contact"
              className="flex items-center justify-between gap-3 rounded-2xl border border-[#0EA5E9]/30 bg-[#E0F2FE]/70 dark:bg-[#0EA5E9]/10 p-4"
            >
              <div>
                <p className="font-display text-sm font-bold text-[#0C4A6E] dark:text-[#7DD3FC]">
                  {tr('Need a Land Survey Quote?')}
                </p>
                <p className="text-[11px] text-[#334155] dark:text-[#94A3B8]">
                  {tr('Submit plot details for a fast official receipt.')}
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-[#0284C7] dark:text-[#38BDF8] shrink-0" />
            </Link>
          </>
        )}

        {activeTab === 'services' && (
          <section className="space-y-3.5">
            <h1 className="font-display text-lg font-bold">{tr('Surveying Services')}</h1>
            <div className="space-y-2.5">
              {SERVICES_LIST.map((srv) => (
                <div
                  key={srv.title}
                  className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0F172A] p-4 space-y-1.5 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-display text-sm font-bold">{tr(srv.title)}</h2>
                    <Compass className="w-4 h-4 text-[#0284C7] dark:text-[#38BDF8] shrink-0 mt-0.5" />
                  </div>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                    {tr(srv.desc)}
                  </p>
                </div>
              ))}
            </div>
            <Link
              to="/contact"
              className="flex items-center justify-center gap-2 rounded-2xl bg-[#0F172A] dark:bg-[#0EA5E9] py-3 text-xs font-bold text-white"
            >
              {tr('Request Quotation')} <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </section>
        )}

        {activeTab === 'projects' && (
          <section className="space-y-3.5">
            <div className="flex items-center justify-between">
              <h1 className="font-display text-lg font-bold">{t('projects.title')}</h1>
              <Link
                to="/projects"
                className="text-[11px] font-bold text-[#0284C7] dark:text-[#38BDF8]"
              >
                {tr('Full list')}
              </Link>
            </div>
            {projectsLoading ? (
              <div className="flex items-center justify-center py-12 gap-2 text-xs text-[#64748B]">
                <Loader2 className="w-4 h-4 animate-spin" /> {t('common.loading')}
              </div>
            ) : projects.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#CBD5E1] dark:border-[#1E293B] bg-white dark:bg-[#0F172A] p-8 text-center space-y-2">
                <FolderKanban className="w-7 h-7 mx-auto text-[#0284C7] dark:text-[#38BDF8]" />
                <p className="text-sm font-bold">{t('projects.emptyTitle')}</p>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  {t('projects.emptyDesc')}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {projects.map((p) => {
                  const cover = p.siteImages?.[0]?.url;
                  return (
                    <article
                      key={p.id}
                      onClick={() => setSelectedProject(p)}
                      className="cursor-pointer rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0F172A] overflow-hidden shadow-sm active:scale-[0.99] transition-transform"
                    >
                      {cover && (
                        <AdaptiveImage
                          src={cover}
                          alt={tr(p.title)}
                          initialAspect="16 / 10"
                          maxHeightPx={220}
                        />
                      )}
                      <div className="p-3.5 space-y-1">
                        {(p.projectType || p.status) && (
                          <p className="text-[10px] font-bold uppercase tracking-wider text-[#0284C7] dark:text-[#38BDF8]">
                            {[p.projectType ? tr(p.projectType) : '', p.status ? tr(p.status) : ''].filter(Boolean).join(' · ')}
                          </p>
                        )}
                        <h2 className="font-display text-sm font-bold">{tr(p.title)}</h2>
                        {p.description && (
                          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] line-clamp-2">
                            {tr(p.description)}
                          </p>
                        )}
                        <div className="flex items-center justify-between pt-1 text-[10px] text-[#64748B]">
                          {p.location ? (
                            <span className="inline-flex items-center gap-1 truncate">
                              <MapPin className="w-3 h-3 shrink-0" /> {tr(p.location)}
                            </span>
                          ) : (
                            <span />
                          )}
                          <span className="inline-flex items-center gap-2 shrink-0 tabular-nums">
                            {p.siteImages.length > 0 && (
                              <span className="inline-flex items-center gap-0.5">
                                <Images className="w-3 h-3" /> {p.siteImages.length}
                              </span>
                            )}
                            {(p.videos || []).length > 0 && (
                              <span className="inline-flex items-center gap-0.5">
                                <Film className="w-3 h-3" /> {(p.videos || []).length}
                              </span>
                            )}
                          </span>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {activeTab === 'gallery' && (
          <section className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h1 className="font-display text-lg font-bold">{t('nav.gallery')}</h1>
              <div className="inline-flex rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0F172A] p-0.5 text-[11px] font-bold">
                {(
                  [
                    { id: 'all' as const, label: t('common.all') },
                    { id: 'photos' as const, label: t('gallery.photos') },
                    { id: 'videos' as const, label: t('gallery.videos') },
                  ]
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setGalleryMode(m.id)}
                    className={`px-2.5 py-1 rounded-lg transition-colors ${
                      galleryMode === m.id
                        ? 'bg-[#0F172A] dark:bg-[#0EA5E9] text-white'
                        : 'text-[#64748B] dark:text-[#94A3B8]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {galleryLoading ? (
              <div className="flex items-center justify-center py-12 gap-2 text-xs text-[#64748B]">
                <Loader2 className="w-4 h-4 animate-spin" /> {t('common.loading')}
              </div>
            ) : (galleryMode === 'videos' ? syncedVideos : galleryMode === 'photos' ? syncedPhotos : syncedGallery).length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#CBD5E1] dark:border-[#1E293B] bg-white dark:bg-[#0F172A] p-8 text-center space-y-2">
                {galleryMode === 'videos' ? (
                  <Video className="w-7 h-7 mx-auto text-[#0284C7] dark:text-[#38BDF8]" />
                ) : (
                  <Images className="w-7 h-7 mx-auto text-[#0284C7] dark:text-[#38BDF8]" />
                )}
                <p className="text-sm font-bold">
                  {galleryMode === 'videos' ? t('gallery.noVideosTitle') : t('gallery.emptyTitle')}
                </p>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  {galleryMode === 'videos' ? t('gallery.noVideosDesc') : t('gallery.emptyDesc')}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {showPhotos && syncedPhotos.length > 0 && (
                  <div className="columns-2 gap-2.5">
                    {syncedPhotos.map((img, idx) => (
                      <button
                        key={img.id}
                        type="button"
                        onClick={() => setViewerIndex(idx)}
                        className="break-inside-avoid mb-2.5 w-full rounded-2xl overflow-hidden border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0F172A] text-left shadow-sm inline-block align-top"
                      >
                        <AdaptiveImage
                          src={img.url}
                          alt={tr(img.title)}
                          initialAspect={idx % 3 === 0 ? '4 / 5' : '4 / 3'}
                          naturalFlow
                          maxHeightPx={280}
                        />
                        <div className="px-2.5 py-2 space-y-0.5">
                          <p className="text-[11px] font-semibold leading-snug">{tr(img.title)}</p>
                          {img.caption &&
                            img.caption.trim() &&
                            img.caption.trim().toLowerCase() !== img.title.trim().toLowerCase() && (
                              <p className="text-[10px] text-[#64748B] dark:text-[#94A3B8] line-clamp-2">
                                {tr(img.caption)}
                              </p>
                            )}
                          {img.category && img.category.trim() && (
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[#0284C7] dark:text-[#38BDF8] truncate">
                              {tr(img.category)}
                            </p>
                          )}
                          {img.location && img.location.trim() && (
                            <p className="inline-flex items-center gap-0.5 text-[10px] text-[#64748B] dark:text-[#94A3B8] truncate">
                              <MapPin className="w-2.5 h-2.5 shrink-0" />
                              <span className="truncate">{tr(img.location)}</span>
                            </p>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {showVideos && syncedVideos.length > 0 && (
                  <div className="space-y-3">
                    {syncedVideos.map((vid, vIdx) => (
                      <article
                        key={vid.id}
                        className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0F172A] overflow-hidden shadow-sm"
                      >
                        <div className="aspect-video w-full bg-black flex items-center justify-center">
                          <video
                            src={vid.url}
                            controls
                            preload={vIdx < 2 ? 'metadata' : 'none'}
                            playsInline
                            className="h-full w-full object-contain"
                          />
                        </div>
                        <div className="p-3 space-y-1">
                          <h2 className="font-display text-xs font-bold">{tr(vid.title)}</h2>
                          {vid.caption &&
                            vid.caption.trim() &&
                            vid.caption.trim().toLowerCase() !== vid.title.trim().toLowerCase() && (
                              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] line-clamp-2">
                                {tr(vid.caption)}
                              </p>
                            )}
                          {vid.category && vid.category.trim() && (
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[#0284C7] dark:text-[#38BDF8] truncate">
                              {tr(vid.category)}
                            </p>
                          )}
                          {vid.location && vid.location.trim() && (
                            <p className="inline-flex items-center gap-0.5 text-[10px] text-[#64748B] dark:text-[#94A3B8] truncate">
                              <MapPin className="w-2.5 h-2.5 shrink-0" />
                              <span className="truncate">{tr(vid.location)}</span>
                            </p>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {activeTab === 'ai' && (
          <section className="space-y-4">
            <div className="rounded-3xl bg-gradient-to-br from-[#0F172A] to-[#0C4A6E] text-white p-5 space-y-3">
              <span className="h-10 w-10 rounded-2xl bg-[#0EA5E9]/25 text-[#7DD3FC] flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </span>
              <h1 className="font-display text-lg font-bold">{tr('SurveyX AI Assistant')}</h1>
              <p className="text-xs text-slate-200 leading-relaxed">
                {tr(
                  'Get instant help with land measurement conversions, survey documents, and equipment comparisons.'
                )}
              </p>
              <Link
                to="/survey-gpt"
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0EA5E9] py-3 text-xs font-bold text-white"
              >
                {tr('Open Full AI Assistant')} <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                {tr('Common Questions')}
              </p>
              {AI_STARTER_PROMPTS.map((q) => (
                <Link
                  key={q}
                  to={`/survey-gpt?q=${encodeURIComponent(q)}`}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0F172A] p-3.5 text-xs font-medium"
                >
                  <span>{tr(q)}</span>
                  <ChevronRight className="w-4 h-4 text-[#0284C7] shrink-0" />
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>

      {/* Bottom Navigation Bar */}
      <nav
        aria-label="Mobile app navigation"
        className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-40 border-t border-[#CBD5E1] dark:border-[#1E293B] bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md pb-[max(0.5rem,env(safe-area-inset-bottom))] px-2 pt-1.5"
      >
        <div className="grid grid-cols-5 gap-1">
          {[
            { id: 'home' as AppTab, label: t('nav.home'), icon: Home },
            { id: 'services' as AppTab, label: t('nav.services'), icon: Briefcase },
            { id: 'projects' as AppTab, label: t('nav.projects'), icon: FolderKanban },
            { id: 'gallery' as AppTab, label: t('nav.gallery'), icon: Images },
            { id: 'ai' as AppTab, label: 'AI', icon: Sparkles },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 py-2 rounded-2xl text-[10px] font-bold transition-all ${
                  active
                    ? 'bg-[#0F172A] dark:bg-[#0EA5E9] text-white shadow-sm'
                    : 'text-[#64748B] dark:text-[#94A3B8]'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-[#38BDF8] dark:text-white' : ''}`} />
                <span className="truncate max-w-full px-0.5">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Mobile Project Detail Sheet */}
      {selectedProject && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedProject(null)}
        >
          <div
            className="w-full max-w-md max-h-[88vh] rounded-t-3xl bg-white dark:bg-[#0F172A] border-t border-[#CBD5E1] dark:border-[#1E293B] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[#E2E8F0] dark:border-[#1E293B]">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#0284C7] dark:text-[#38BDF8]">
                  {tr(selectedProject.projectType)}
                  {selectedProject.status ? ` · ${tr(selectedProject.status)}` : ''}
                </p>
                <h2 className="font-display text-sm font-bold leading-snug">
                  {tr(selectedProject.title)}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProject(null)}
                className="h-8 w-8 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
              <div className="flex flex-wrap gap-3 text-[#64748B] dark:text-[#94A3B8]">
                {selectedProject.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#0284C7]" /> {tr(selectedProject.location)}
                  </span>
                )}
                {selectedProject.projectDate && (
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#0284C7]" /> {selectedProject.projectDate}
                  </span>
                )}
              </div>
              {selectedProject.description && (
                <p className="leading-relaxed whitespace-pre-line text-[#334155] dark:text-[#CBD5E1]">
                  {tr(selectedProject.description)}
                </p>
              )}
              {selectedProject.technicalDetails && (
                <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#020617] border border-[#E2E8F0] dark:border-[#1E293B] p-3">
                  <p className="font-bold uppercase tracking-wider text-[10px] text-[#0284C7] mb-1">
                    {t('projects.technicalDetails')}
                  </p>
                  <p className="whitespace-pre-line">{tr(selectedProject.technicalDetails)}</p>
                </div>
              )}
              {selectedProject.siteImages.map((img, i) => (
                <figure key={i} className="rounded-xl overflow-hidden border border-[#E2E8F0] dark:border-[#1E293B]">
                  <AdaptiveImage src={img.url} alt={tr(img.caption || selectedProject.title)} maxHeightPx={280} />
                  {img.caption && <figcaption className="p-2.5 text-[11px]">{tr(img.caption)}</figcaption>}
                </figure>
              ))}
              {(selectedProject.videos || []).map((v, i) => (
                <div key={i} className="rounded-xl overflow-hidden bg-black">
                  <video src={v.url} controls preload="metadata" playsInline className="w-full aspect-video object-contain" />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* More Menu Drawer Sheet */}
      {moreOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full max-w-md max-h-[85vh] rounded-t-3xl bg-white dark:bg-[#0F172A] border-t border-[#CBD5E1] dark:border-[#1E293B] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E8F0] dark:border-[#1E293B]">
              <div className="flex items-center gap-2">
                {moreView !== 'menu' && (
                  <button
                    type="button"
                    onClick={() => setMoreView('menu')}
                    className="text-xs font-bold text-[#0284C7] dark:text-[#38BDF8] pr-1"
                  >
                    ← {t('common.back')}
                  </button>
                )}
                <h2 className="font-display text-sm font-bold capitalize">
                  {moreView === 'menu' ? t('common.more') : tr(moreView)}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label={t('common.close')}
                className="h-8 w-8 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {moreView === 'menu' && (
                <>
                  <div className="space-y-1.5">
                    {[
                      { id: 'about' as MoreSheetView, label: tr('About Us'), icon: Info },
                      { id: 'team' as MoreSheetView, label: t('nav.team'), icon: Users },
                      { id: 'equipment' as MoreSheetView, label: t('nav.equipment'), icon: Wrench },
                      { id: 'contact' as MoreSheetView, label: t('nav.contact'), icon: Phone },
                      {
                        id: 'settings' as MoreSheetView,
                        label: `${t('common.language')} & ${t('common.appearance')}`,
                        icon: Settings,
                      },
                    ].map((row) => {
                      const Icon = row.icon;
                      return (
                        <button
                          key={row.id}
                          type="button"
                          onClick={() => setMoreView(row.id)}
                          className="w-full flex items-center justify-between rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#020617] px-4 py-3 text-xs font-bold"
                        >
                          <span className="flex items-center gap-3">
                            <Icon className="w-4 h-4 text-[#0284C7] dark:text-[#38BDF8]" />
                            {row.label}
                          </span>
                          <ChevronRight className="w-4 h-4 text-[#94A3B8]" />
                        </button>
                      );
                    })}
                  </div>

                  <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#1E293B] space-y-2">
                    <button
                      type="button"
                      onClick={() => {
                        setMoreOpen(false);
                        navigate('/');
                      }}
                      className="w-full flex items-center justify-between rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] px-4 py-3 text-xs font-semibold"
                    >
                      <span className="flex items-center gap-3">
                        <Globe className="w-4 h-4 text-[#0284C7] dark:text-[#38BDF8]" />
                        {tr('Switch to Full Website')}
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#94A3B8]" />
                    </button>

                    {isAdmin && (
                      <Link
                        to="/admin"
                        onClick={() => setMoreOpen(false)}
                        className="w-full flex items-center justify-between rounded-2xl bg-[#0F172A] dark:bg-[#0EA5E9] text-white px-4 py-3 text-xs font-bold"
                      >
                        <span className="flex items-center gap-3">
                          <Shield className="w-4 h-4 text-[#38BDF8] dark:text-white" />
                          {t('nav.admin')}
                        </span>
                        <ChevronRight className="w-4 h-4" />
                      </Link>
                    )}

                    {user ? (
                      <button
                        type="button"
                        onClick={() => {
                          void signOutUser();
                          setMoreOpen(false);
                        }}
                        className="w-full flex items-center justify-center gap-2 rounded-2xl border border-red-200 dark:border-red-500/30 py-3 text-xs font-bold text-red-600 dark:text-red-400"
                      >
                        <LogOut className="w-4 h-4" /> Sign Out ({profile?.displayName || user.email})
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          openAuthModal('login');
                          setMoreOpen(false);
                        }}
                        className="w-full flex items-center justify-center gap-2 rounded-2xl border border-[#CBD5E1] dark:border-[#1E293B] py-3 text-xs font-bold"
                      >
                        <UserCheck className="w-4 h-4 text-[#0284C7] dark:text-[#38BDF8]" /> Sign In / Register
                      </button>
                    )}
                  </div>
                </>
              )}

              {moreView === 'about' && (
                <div className="space-y-3 text-xs leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
                  <p className="font-display text-base font-bold text-[#0F172A] dark:text-white">
                    S.R. Associates — Land Surveyors
                  </p>
                  <p>
                    {tr(
                      'Providing accurate Leica TS10 Total Station, DGPS/GNSS, topographic contour, layout demarcation, and CAD/GIS surveying services across Daund, Pune District, and Maharashtra.'
                    )}
                  </p>
                </div>
              )}

              {moreView === 'team' && (
                <div className="space-y-2.5">
                  {displayTeam.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setSelectedMember(m);
                        setMoreOpen(false);
                      }}
                      className="w-full text-left flex items-center gap-3 rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#020617] p-3"
                    >
                      <div className="h-14 w-14 shrink-0 rounded-xl overflow-hidden bg-white dark:bg-[#0F172A] flex items-center justify-center p-0.5">
                        {m.photoData ? (
                          <img src={m.photoData} alt={m.name} className="h-full w-full object-contain rounded-lg" />
                        ) : (
                          <span className="font-display text-sm font-bold">{getInitials(m.name)}</span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-display text-sm font-bold truncate">{m.name}</p>
                        <p className="text-[11px] font-semibold text-[#0284C7] dark:text-[#38BDF8]">
                          {tr(m.roleTitle)}
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
                    </button>
                  ))}
                </div>
              )}

              {moreView === 'equipment' && <EquipmentShowcaseSection compact mobileLayout />}

              {moreView === 'contact' && (
                <div className="space-y-3 text-xs">
                  <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#020617] p-4 space-y-2">
                    <p className="font-bold text-[#0F172A] dark:text-white">
                      {businessSettings.companyName || 'S.R. Associates'}
                    </p>
                    <p className="text-[#475569] dark:text-[#CBD5E1]">
                      {businessSettings.address || 'Daund, Pune District, Maharashtra'}
                    </p>
                    <p className="font-semibold">{phoneDisplay}</p>
                    {businessSettings.email && (
                      <p className="text-[#64748B]">{businessSettings.email}</p>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <a
                      href={`tel:${phoneDisplay.replace(/\s+/g, '')}`}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0EA5E9] py-2.5 text-xs font-bold text-white"
                    >
                      <Phone className="w-4 h-4" /> {t('common.call')}
                    </a>
                    <a
                      href={buildWhatsAppLink(waDigits, BUSINESS_CONFIG.whatsappPrefill)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F172A] dark:bg-white/10 py-2.5 text-xs font-bold text-white"
                    >
                      <MessageCircle className="w-4 h-4 text-[#38BDF8]" /> {t('common.whatsapp')}
                    </a>
                  </div>
                  <Link
                    to="/contact"
                    onClick={() => setMoreOpen(false)}
                    className="flex items-center justify-center rounded-xl border border-[#CBD5E1] dark:border-[#1E293B] py-2.5 text-xs font-bold"
                  >
                    {tr('Request Quotation')}
                  </Link>
                </div>
              )}

              {moreView === 'settings' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between rounded-2xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#020617] p-3.5">
                    <span className="text-xs font-bold">{t('common.appearance')}</span>
                    <button
                      type="button"
                      onClick={toggleTheme}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F172A] dark:bg-[#0EA5E9] px-3 py-1.5 text-xs font-bold text-white"
                    >
                      {theme === 'dark' ? (
                        <Sun className="w-3.5 h-3.5" />
                      ) : (
                        <Moon className="w-3.5 h-3.5" />
                      )}
                      {theme === 'dark' ? 'Light' : 'Dark'}
                    </button>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-bold flex items-center gap-1.5">
                      <Languages className="w-4 h-4 text-[#0284C7] dark:text-[#38BDF8]" />{' '}
                      {t('common.language')}
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {languageOptions.map((opt) => (
                        <button
                          key={opt.code}
                          type="button"
                          onClick={() => setLocale(opt.code)}
                          className={`rounded-xl border py-2 text-xs font-bold transition-colors ${
                            locale === opt.code
                              ? 'border-[#0EA5E9] bg-[#0EA5E9] text-white'
                              : 'border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#020617]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <TeamMemberProfileModal member={selectedMember} onClose={() => setSelectedMember(null)} />
      <FullscreenImageViewer
        items={syncedPhotos.map((p) => ({
          id: p.id,
          url: p.url,
          title: tr(p.title),
          category: tr(p.category),
          location: p.location ? tr(p.location) : undefined,
          date: p.date,
          caption: p.caption ? tr(p.caption) : undefined,
        }))}
        activeIndex={viewerIndex}
        onClose={() => setViewerIndex(null)}
        onChangeIndex={setViewerIndex}
      />
    </div>
  );
};

export default MobileAppShell;
