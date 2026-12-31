import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ChevronRight,
  FolderKanban,
  Globe,
  Home,
  Images,
  Layers,
  Loader2,
  LogOut,
  Menu,
  MessageCircle,
  Moon,
  Phone,
  Settings,
  Shield,
  Sparkles,
  Sun,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { apiFetch } from '../../lib/api';
import { fetchPublicGalleryCached, invalidateGalleryCache } from '../../lib/galleryCache';
import { BUSINESS_CONFIG, buildWhatsAppLink } from '../../config/business';
import { SIDEBAR_NAV_GROUPS, ADMIN_NAV_ITEM } from '../../config/navigation';
import { EquipmentShowcaseSection } from '../sections/EquipmentShowcaseSection';
import { NotificationBell } from '../ui/NotificationBell';
import {
  TeamMemberProfileModal,
  type PublicTeamMemberProfile,
} from '../team/TeamMemberProfileModal';
import { PhotoDetailsModal } from '../gallery/PhotoDetailsModal';
import type { GalleryCategoryItem, GalleryImageItem, ProcessStepItem } from '../../types/platform';

type MobileTab = 'home' | 'projects' | 'working' | 'team' | 'gallery';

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

export const MobileAppShell: React.FC = () => {
  const {
    theme,
    toggleTheme,
    user,
    profile,
    isAdmin,
    openAuthModal,
    signOutUser,
    businessSettings,
    pushToast,
    cmsConfig,
  } = useApp();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<MobileTab>('home');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [team, setTeam] = useState<PublicTeamMemberProfile[]>([]);
  const [selectedMember, setSelectedMember] = useState<PublicTeamMemberProfile | null>(null);

  const [categories, setCategories] = useState<GalleryCategoryItem[]>([]);
  const [images, setImages] = useState<GalleryImageItem[]>([]);
  const [galleryLoading, setGalleryLoading] = useState(true);
  const [photoIdx, setPhotoIdx] = useState<number | null>(null);

  const [steps, setSteps] = useState<ProcessStepItem[]>([]);

  // Mobile Admin Quick Photo Upload Drawer
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadLocation, setUploadLocation] = useState('Daund, Pune');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadPreview, setUploadPreview] = useState('');
  const [uploading, setUploading] = useState(false);

  const loadSharedData = useCallback(async () => {
    try {
      const [teamRes, galRes, processRes] = await Promise.all([
        apiFetch<{ team: PublicTeamMemberProfile[] }>('/api/public/team').catch(() => ({ team: [] })),
        fetchPublicGalleryCached(false, false).catch(() => ({ categories: [], images: [] })),
        apiFetch<{ steps?: ProcessStepItem[] }>('/api/process/public').catch(() => ({ steps: [] })),
      ]);
      setTeam(teamRes.team || []);
      setCategories(galRes.categories || []);
      setImages(galRes.images || []);
      setSteps(processRes.steps || []);
    } finally {
      setGalleryLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSharedData();
    const onRealtime = () => void loadSharedData();
    window.addEventListener('sr:realtime', onRealtime);
    return () => window.removeEventListener('sr:realtime', onRealtime);
  }, [loadSharedData]);

  useEffect(() => {
    document.body.style.overflow = drawerOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [drawerOpen]);

  const catMap = new Map(categories.map((c) => [c.id, c]));

  const displayTeam: PublicTeamMemberProfile[] =
    team.length > 0
      ? team
      : [
          {
            id: 'owner',
            name: BUSINESS_CONFIG.owner.name,
            roleTitle: BUSINESS_CONFIG.owner.role,
            phone: BUSINESS_CONFIG.owner.phoneDisplay,
            shortBio: 'Founder & principal lead at S.R. Associates.',
            isOwner: true,
          },
          ...BUSINESS_CONFIG.team.map((m) => ({
            id: m.id,
            name: m.name,
            roleTitle: m.role,
            phone: m.phoneDisplay,
            shortBio: 'Field surveying specialist at S.R. Associates.',
          })),
        ];

  const handleMobileUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile || !uploadTitle.trim()) {
      pushToast('Please select a photo and enter a title.', 'warning');
      return;
    }
    setUploading(true);
    try {
      const bitmap = await createImageBitmap(uploadFile);
      const scale = bitmap.width > 1600 ? 1600 / bitmap.width : 1;
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.88));
      if (!blob) throw new Error('Could not process photo.');
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const rd = new FileReader();
        rd.onload = () => resolve(String(rd.result || ''));
        rd.onerror = () => reject(new Error('Read error.'));
        rd.readAsDataURL(blob);
      });
      const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
      await apiFetch('/api/admin/gallery/images', {
        method: 'POST',
        body: JSON.stringify({
          categoryId: categories[0]?.id,
          projectTitle: uploadTitle.trim(),
          projectName: uploadTitle.trim(),
          location: uploadLocation.trim(),
          imageBase64: base64,
          mimeType: 'image/jpeg',
          status: 'published',
          assignedSections: ['gallery', 'field_operations'],
        }),
      });
      invalidateGalleryCache();
      setUploadOpen(false);
      setUploadTitle('');
      setUploadFile(null);
      setUploadPreview('');
      await loadSharedData();
      pushToast('Updated Successfully', 'success');
    } catch (err) {
      pushToast((err as Error).message || 'Upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const phoneDisplay = businessSettings.phone || BUSINESS_CONFIG.owner.phoneDisplay;
  const waDigits = phoneDisplay.replace(/\D/g, '') || BUSINESS_CONFIG.owner.whatsappDigits;

  return (
    <div className="min-h-screen bg-[#FFF9F2] dark:bg-[#000000] text-[#1C1612] dark:text-white flex flex-col max-w-lg mx-auto shadow-2xl border-x border-[#EAD8C5]/70 dark:border-[#242424] pb-24">
      {/* Native-Style Mobile App Top Bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 bg-white/95 dark:bg-[#050505]/95 backdrop-blur-md border-b border-[#EAD8C5] dark:border-[#242424] px-3.5 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open full app navigation menu"
            className="h-9 w-9 shrink-0 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#0A0A0A] flex items-center justify-center text-[#181411] dark:text-white"
          >
            <Menu className="w-4 h-4" />
          </button>
          <img
            src={BUSINESS_CONFIG.logoSrc}
            alt="SR Associates"
            className="h-8 w-8 rounded-lg object-contain bg-white border border-[#EAD8C5] p-0.5 shrink-0"
          />
          <div className="min-w-0">
            <p className="font-display text-sm font-bold text-[#181411] dark:text-white truncate leading-tight">
              SR Associates
            </p>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[#B47B1B] dark:text-[#00C8FF] truncate">
              Full Surveying App
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <NotificationBell />
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle Theme"
            className="h-9 w-9 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#0A0A0A] flex items-center justify-center"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-700 dark:text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-[#181411]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => navigate('/')}
            title="Switch to Website View"
            className="h-9 px-2.5 rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FDF1E6] dark:bg-[#0A0A0A] text-[10px] font-bold text-[#181411] dark:text-white inline-flex items-center gap-1"
          >
            <Globe className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#00C8FF]" />
            Web
          </button>
        </div>
      </header>

      {/* Main Scrollable App Body */}
      <main className="flex-1 p-4 space-y-5">
        {activeTab === 'home' && (
          <>
            {/* Welcome Card */}
            <div className="rounded-3xl bg-[#181411] dark:bg-[#0A0A0A] dark:border dark:border-[#242424] text-white p-5 space-y-3 shadow-md">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#D49B2A]">
                {businessSettings.address ? 'Daund · Pune District' : 'Land Surveyors'}
              </p>
              <h1 className="font-display text-2xl font-bold leading-tight">
                {cmsConfig.heroHeadline || 'Accurate Land Surveying, From Field to Drawing'}
              </h1>
              <p className="text-xs text-white/75 leading-relaxed">
                Complete access to SurveyX AI, GIS Map Explorer, Client Portal, Projects, Gallery, Team, Settings, and Admin tools.
              </p>
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <a
                  href={`tel:${phoneDisplay.replace(/\s+/g, '')}`}
                  className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#D49B2A] text-[#181411] py-3 text-xs font-bold"
                >
                  <Phone className="w-4 h-4" /> Call Now
                </a>
                <a
                  href={buildWhatsAppLink(waDigits, BUSINESS_CONFIG.whatsappPrefill)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-white/12 text-white border border-white/15 py-3 text-xs font-bold"
                >
                  <MessageCircle className="w-4 h-4 text-[#D49B2A]" /> WhatsApp
                </a>
              </div>
            </div>

            {/* Real Equipment Showcase (7 Leica Total Station + 7 Trimble GPS photos) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-[#181411] dark:text-white">
                  Our Primary Equipment
                </h2>
                <span className="text-[10px] font-semibold text-[#8E7763] dark:text-[#A1A1AA]">
                  Real Photos · Tap to Zoom
                </span>
              </div>
              <EquipmentShowcaseSection compact mobileLayout />
            </div>

            {/* Complete App Modules Quick Grid */}
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { label: 'SurveyX AI', sub: 'Ask questions', to: '/survey-gpt', bg: 'bg-violet-100 dark:bg-violet-500/20', fg: 'text-violet-700 dark:text-violet-300', icon: Sparkles },
                { label: 'GIS Explorer', sub: 'Live map & coords', to: '/gis', bg: 'bg-emerald-100 dark:bg-emerald-500/20', fg: 'text-emerald-700 dark:text-emerald-300', icon: FolderKanban },
                { label: 'Client Portal', sub: 'Track your job', to: '/portal', bg: 'bg-blue-100 dark:bg-blue-500/20', fg: 'text-blue-700 dark:text-blue-300', icon: UserCheck },
                { label: 'Settings', sub: 'Theme & display', to: '/settings', bg: 'bg-yellow-100 dark:bg-yellow-500/20', fg: 'text-yellow-800 dark:text-yellow-300', icon: Settings },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <Link
                    key={card.to}
                    to={card.to}
                    className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-3.5 space-y-2 shadow-sm active:scale-[0.98] transition-transform"
                  >
                    <span className={`h-9 w-9 rounded-xl flex items-center justify-center ${card.bg} ${card.fg}`}>
                      <Icon className="w-4 h-4" />
                    </span>
                    <div>
                      <p className="font-display text-sm font-bold text-[#181411] dark:text-white">{card.label}</p>
                      <p className="text-[11px] text-[#8E7763] dark:text-[#A1A1AA]">{card.sub}</p>
                    </div>
                  </Link>
                );
              })}
            </div>

            {/* Admin-Only Mobile Quick Action */}
            {isAdmin && (
              <div className="rounded-2xl border border-[#D49B2A]/45 dark:border-[#168BFF]/40 bg-[#FDF0D5]/70 dark:bg-[#168BFF]/10 p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Shield className="w-5 h-5 text-[#B47B1B] dark:text-[#00C8FF] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#181411] dark:text-white">Admin &amp; Operations</p>
                    <p className="text-[10px] text-[#6E5A49] dark:text-[#A1A1AA]">Upload gallery photos or manage records</p>
                  </div>
                </div>
                <div className="flex gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setUploadOpen(true)}
                    className="rounded-xl bg-[#181411] dark:bg-[#168BFF] px-3 py-2 text-[11px] font-bold text-white inline-flex items-center gap-1"
                  >
                    <Upload className="w-3.5 h-3.5" /> Photo
                  </button>
                  <Link
                    to="/admin"
                    className="rounded-xl border border-[#181411] dark:border-[#168BFF] px-3 py-2 text-[11px] font-bold text-[#181411] dark:text-white"
                  >
                    Admin
                  </Link>
                </div>
              </div>
            )}

            {/* Quick Team Preview */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-[#181411] dark:text-white">Our Team</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('team')}
                  className="text-xs font-bold text-[#B47B1B] dark:text-[#00C8FF] inline-flex items-center gap-0.5"
                >
                  See all <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
                {displayTeam.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMember(m)}
                    className="shrink-0 w-36 text-left rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] overflow-hidden shadow-sm"
                  >
                    <div className="aspect-square bg-[#FDF1E6] dark:bg-[#111111] flex items-center justify-center overflow-hidden">
                      {m.photoData ? (
                        <img src={m.photoData} alt={m.name} className="h-full w-full object-cover object-top" />
                      ) : (
                        <span className="h-14 w-14 rounded-2xl bg-[#181411] dark:bg-[#168BFF] text-white font-display font-bold text-lg flex items-center justify-center">
                          {getInitials(m.name)}
                        </span>
                      )}
                    </div>
                    <div className="p-2.5">
                      <p className="text-xs font-bold text-[#181411] dark:text-white truncate">{m.name}</p>
                      <p className="text-[10px] text-[#B47B1B] dark:text-[#00C8FF] truncate">{m.roleTitle}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {activeTab === 'projects' && (
          <div className="space-y-4">
            <h1 className="font-display text-xl font-bold text-[#181411] dark:text-white">Survey Projects &amp; Services</h1>
            <div className="space-y-3">
              {[
                { title: 'Boundary & Demarcation', desc: 'Corner recovery and plot marking with Total Station & GNSS/RTK.' },
                { title: 'Topographic & Contour Plans', desc: 'Spot elevations, drainage relief, and CAD drawings.' },
                { title: 'Layout & Subdivision Marking', desc: 'Plot staking, road centerlines, and site control benchmarks.' },
                { title: 'Road & Canal Levelling', desc: 'Longitudinal and cross-section profiling with digital auto level.' },
              ].map((s) => (
                <Link
                  key={s.title}
                  to="/services"
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-4 shadow-sm"
                >
                  <div>
                    <p className="font-display text-sm font-bold text-[#181411] dark:text-white">{s.title}</p>
                    <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA] mt-0.5">{s.desc}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#B47B1B] shrink-0" />
                </Link>
              ))}
            </div>
            <Link
              to="/projects"
              className="flex items-center justify-center gap-2 rounded-2xl bg-[#181411] dark:bg-[#168BFF] py-3.5 text-xs font-bold text-white"
            >
              Open Full Projects &amp; Deliverables
            </Link>
          </div>
        )}

        {activeTab === 'working' && (
          <div className="space-y-4">
            <div className="space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#B47B1B] dark:text-[#00C8FF]">
                Five-Stage Engineering Methodology
              </p>
              <h1 className="font-display text-xl font-bold text-[#181411] dark:text-white">
                {cmsConfig.processTitle || 'How Our Surveying Process Works'}
              </h1>
              <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA] leading-relaxed">
                {cmsConfig.processSubtitle ||
                  'Every survey follows a disciplined five-step engineering sequence from document verification to signed CAD/GIS delivery.'}
              </p>
            </div>
            <div className="space-y-3">
              {(steps.length > 0
                ? steps
                : [
                    { id: 1, stepNumber: 1, title: 'Initial Consultation', subtitle: 'Scope, 7/12 Extract & Project Briefing', caption: 'Review parcel documents, purpose, and site access.', detail: '', imageUrl: '/images/step-1-site-visit.jpg' },
                    { id: 2, stepNumber: 2, title: 'Site Inspection & Planning', subtitle: 'Reconnaissance & Control Network Setup', caption: 'Identify stable control benchmarks and prism sightlines.', detail: '', imageUrl: '/images/step-2-setup.jpg' },
                    { id: 3, stepNumber: 3, title: 'Field Survey & Data Collection', subtitle: 'Total Station & GNSS/RTK Observations', caption: 'Record boundary corners, spot elevations, and structures.', detail: '', imageUrl: '/images/step-3-measurement.jpg' },
                    { id: 4, stepNumber: 4, title: 'Data Processing & Analysis', subtitle: 'Traverse Adjustment & Contours', caption: 'Verify closure accuracy and draft CAD/GIS layers.', detail: '', imageUrl: '/images/step-4-processing.jpg' },
                    { id: 5, stepNumber: 5, title: 'Final Report & Delivery', subtitle: 'Verified Drawings & Client Walkthrough', caption: 'Deliver signed PDF plans, DXF/DWG, and GIS files.', detail: '', imageUrl: '/images/step-5-final-drawing.jpg' },
                  ]
              ).map((st) => (
                <div
                  key={st.id}
                  className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] overflow-hidden shadow-sm"
                >
                  {'imageUrl' in st && st.imageUrl && (
                    <img
                      src={st.imageUrl}
                      alt={st.title}
                      loading="lazy"
                      className="w-full aspect-[4/3] object-cover"
                    />
                  )}
                  <div className="p-4 flex items-start gap-3">
                    <span className="h-7 w-7 shrink-0 rounded-lg bg-[#181411] dark:bg-[#168BFF] text-[#D49B2A] dark:text-white font-display text-xs font-bold flex items-center justify-center tabular-nums">
                      {String(st.stepNumber).padStart(2, '0')}
                    </span>
                    <div className="space-y-1">
                      <p className="font-display text-sm font-bold text-[#181411] dark:text-white">{st.title}</p>
                      {st.subtitle && (
                        <p className="text-[11px] font-semibold text-[#B47B1B] dark:text-[#00C8FF]">
                          {st.subtitle}
                        </p>
                      )}
                      {'caption' in st && st.caption && (
                        <p className="text-xs text-[#2E2218] dark:text-white/85 leading-relaxed">
                          {st.caption}
                        </p>
                      )}
                      {'detail' in st && st.detail && (
                        <p className="text-[11px] text-[#6E5A49] dark:text-[#A1A1AA] leading-relaxed">
                          {st.detail}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'team' && (
          <div className="space-y-4">
            <h1 className="font-display text-xl font-bold text-[#181411] dark:text-white">Meet Our Team</h1>
            <div className="space-y-3">
              {displayTeam.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMember(m)}
                  className="w-full text-left flex items-center gap-3.5 rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-3.5 shadow-sm active:scale-[0.99] transition-transform"
                >
                  <div className="h-16 w-16 shrink-0 rounded-2xl overflow-hidden bg-[#FDF1E6] dark:bg-[#111111] flex items-center justify-center">
                    {m.photoData ? (
                      <img src={m.photoData} alt={m.name} className="h-full w-full object-cover object-top" />
                    ) : (
                      <span className="font-display text-lg font-bold text-[#181411] dark:text-white">
                        {getInitials(m.name)}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-sm font-bold text-[#181411] dark:text-white truncate">{m.name}</p>
                    <p className="text-xs font-semibold text-[#B47B1B] dark:text-[#00C8FF]">{m.roleTitle}</p>
                    {m.shortBio && (
                      <p className="text-[11px] text-[#6E5A49] dark:text-[#A1A1AA] line-clamp-1 mt-0.5">{m.shortBio}</p>
                    )}
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#8E7763] shrink-0" />
                </button>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'gallery' && (
          <div className="space-y-4">
            <h1 className="font-display text-xl font-bold text-[#181411] dark:text-white">Project Gallery</h1>
            {galleryLoading ? (
              <div className="flex items-center justify-center py-12 gap-2 text-xs text-[#6E5A49]">
                <Loader2 className="w-4 h-4 animate-spin" /> Loading gallery…
              </div>
            ) : images.length === 0 ? (
              <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-8 text-center space-y-2">
                <Images className="w-8 h-8 mx-auto text-[#B47B1B] dark:text-[#00C8FF]" />
                <p className="text-sm font-bold text-[#181411] dark:text-white">Project Gallery</p>
                <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA]">
                  Project photographs will appear here once published.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {images.map((img, idx) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setPhotoIdx(idx)}
                    className="rounded-2xl overflow-hidden border border-[#EAD8C5] dark:border-[#242424] bg-white dark:bg-[#0A0A0A] text-left shadow-sm"
                  >
                    <img src={img.imageUrl} alt={img.projectTitle} className="aspect-[4/3] w-full object-cover" />
                    <p className="p-2 text-[11px] font-bold text-[#181411] dark:text-white truncate">{img.projectTitle}</p>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Fixed Native-Style Bottom Navigation Bar */}
      <nav
        aria-label="Mobile app navigation"
        className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-lg z-40 border-t border-[#EAD8C5] dark:border-[#242424] bg-white/95 dark:bg-[#050505]/95 backdrop-blur-md pb-[max(0.5rem,env(safe-area-inset-bottom))] px-2 pt-1.5"
      >
        <div className="grid grid-cols-5 gap-1">
          {[
            { id: 'home' as MobileTab, label: 'Home', icon: Home },
            { id: 'projects' as MobileTab, label: 'Projects', icon: FolderKanban },
            { id: 'working' as MobileTab, label: 'Working', icon: Layers },
            { id: 'team' as MobileTab, label: 'Team', icon: Users },
            { id: 'gallery' as MobileTab, label: 'Gallery', icon: Images },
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
                    ? 'bg-[#181411] dark:bg-[#168BFF] text-white shadow-sm'
                    : 'text-[#6E5A49] dark:text-[#A1A1AA]'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-[#D49B2A] dark:text-white' : ''}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Full-Parity Slide-Out App Sidebar Drawer (Same Colored Icons as Website) */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Full application navigation"
          onClick={() => setDrawerOpen(false)}
        >
          <aside
            className="w-[82vw] max-w-xs h-full bg-white dark:bg-[#050505] border-r border-[#EAD8C5] dark:border-[#242424] flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-[#EAD8C5] dark:border-[#242424]">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={BUSINESS_CONFIG.logoSrc}
                  alt="SR Associates"
                  className="h-9 w-9 rounded-xl object-contain bg-white border border-[#EAD8C5] p-0.5"
                />
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-[#181411] dark:text-white truncate">
                    SR Associates
                  </p>
                  <p className="text-[10px] text-[#8E7763] dark:text-[#A1A1AA] truncate">
                    {user ? profile?.displayName || user.email : 'All Features Menu'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
                className="h-8 w-8 rounded-lg border border-[#EAD8C5] dark:border-[#242424] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
              {SIDEBAR_NAV_GROUPS.map((sec) => (
                <div key={sec.group} className="space-y-1">
                  <p className="px-2 text-[10px] font-bold uppercase tracking-wider text-[#8E7763] dark:text-zinc-500">
                    {sec.group}
                  </p>
                  {sec.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.key}
                        to={item.to}
                        onClick={() => setDrawerOpen(false)}
                        className="sr-sidebar-link flex items-center justify-between gap-2 rounded-xl px-2 py-2 text-xs font-semibold text-[#5A4839] dark:text-[#D4D4D8] hover:bg-[#FDF1E6] dark:hover:bg-[#111111] border border-transparent hover:border-[#EAD8C5] dark:hover:border-[#168BFF]/35"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className={`h-7 w-7 shrink-0 rounded-lg flex items-center justify-center ${item.iconBgClass}`}>
                            <Icon className={`w-4 h-4 ${item.iconColorClass}`} />
                          </span>
                          <span className="truncate">{item.label}</span>
                        </div>
                        {item.badge && (
                          <span className="rounded-md bg-violet-100 dark:bg-violet-500/25 px-1.5 py-0.5 text-[9px] font-bold text-violet-700 dark:text-violet-300">
                            {item.badge}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              ))}

              {isAdmin && (() => {
                const AdminIcon = ADMIN_NAV_ITEM.icon;
                return (
                  <div className="pt-2 border-t border-[#EAD8C5] dark:border-[#242424]">
                    <Link
                      to={ADMIN_NAV_ITEM.to}
                      onClick={() => setDrawerOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl border border-[#EAD8C5] dark:border-[#168BFF]/40 bg-[#FDF1E6] dark:bg-[#168BFF]/15 px-2.5 py-2.5 text-xs font-bold text-[#181411] dark:text-[#00C8FF]"
                    >
                      <span className={`h-7 w-7 shrink-0 rounded-lg flex items-center justify-center ${ADMIN_NAV_ITEM.iconBgClass}`}>
                        <AdminIcon className={`w-4 h-4 ${ADMIN_NAV_ITEM.iconColorClass}`} />
                      </span>
                      <span>{ADMIN_NAV_ITEM.label} &amp; Operations</span>
                    </Link>
                  </div>
                );
              })()}
            </div>

            <div className="border-t border-[#EAD8C5] dark:border-[#242424] p-3">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    void signOutUser();
                    setDrawerOpen(false);
                  }}
                  className="w-full flex items-center justify-center gap-2 rounded-xl border border-[#EAD8C5] dark:border-[#242424] py-2.5 text-xs font-bold text-[#181411] dark:text-white"
                >
                  <LogOut className="w-4 h-4" /> Sign Out
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    openAuthModal('login');
                    setDrawerOpen(false);
                  }}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#181411] dark:bg-[#168BFF] py-2.5 text-xs font-bold text-white"
                >
                  <UserCheck className="w-4 h-4 text-[#D49B2A] dark:text-white" /> Sign In / Register
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Mobile Admin Upload Sheet */}
      {uploadOpen && isAdmin && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true">
          <form onSubmit={handleMobileUpload} className="w-full max-w-lg rounded-t-3xl bg-[#FFF9F2] dark:bg-[#0A0A0A] border-t border-[#EAD8C5] dark:border-[#242424] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#181411] dark:text-white">Publish Gallery Photo</h3>
              <button type="button" onClick={() => setUploadOpen(false)} className="h-8 w-8 rounded-lg border border-[#EAD8C5] flex items-center justify-center"><X className="w-4 h-4" /></button>
            </div>
            {uploadPreview && <img src={uploadPreview} alt="Preview" className="w-full aspect-[4/3] object-cover rounded-2xl" />}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0] || null;
                setUploadFile(f);
                if (f) setUploadPreview(URL.createObjectURL(f));
              }}
              className="w-full text-xs"
            />
            <input required value={uploadTitle} onChange={(e) => setUploadTitle(e.target.value)} placeholder="Photo title" className="w-full rounded-xl border border-[#EAD8C5] bg-white px-3 py-2.5 text-xs" />
            <input value={uploadLocation} onChange={(e) => setUploadLocation(e.target.value)} placeholder="Location" className="w-full rounded-xl border border-[#EAD8C5] bg-white px-3 py-2.5 text-xs" />
            <button type="submit" disabled={uploading} className="w-full rounded-2xl bg-[#181411] dark:bg-[#168BFF] py-3 text-xs font-bold text-white">
              {uploading ? 'Publishing…' : 'Upload & Publish'}
            </button>
          </form>
        </div>
      )}

      <TeamMemberProfileModal member={selectedMember} onClose={() => setSelectedMember(null)} />
      <PhotoDetailsModal
        items={images}
        activeIndex={photoIdx}
        categoriesMap={catMap}
        onClose={() => setPhotoIdx(null)}
        onChangeIndex={setPhotoIdx}
      />
    </div>
  );
};

export default MobileAppShell;
