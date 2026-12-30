import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, useLocation, useNavigate, Link } from 'react-router-dom';
import {
  ArrowRight,
  Sparkles,
  MapPin,
  Briefcase,
  ShieldCheck,
  Loader2,
  Calendar,
  Receipt,
  Phone,
  Clock,
  Compass,
  Bell,
  AlertTriangle,
  Eye,
  X,
} from 'lucide-react';
import { getContent, type LocaleCode } from './content';
import { BUSINESS_CONFIG } from './config/business';
import { Header } from './components/layout/Header';
import { Sidebar } from './components/layout/Sidebar';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { Footer } from './components/layout/Footer';
import { AuthModal } from './components/auth/AuthModal';
import { WhatsAppFloat } from './components/ui/WhatsAppFloat';
import { ToastContainer } from './components/ui/ToastContainer';
import { OfflineIndicator } from './components/ui/OfflineIndicator';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { HeroSection } from './components/sections/HeroSection';
import { WorkGallerySection } from './components/sections/WorkGallerySection';
import { AssignedSectionGallery } from './components/gallery/AssignedSectionGallery';
import { FaqSection } from './components/sections/FaqSection';
import { NotFoundPage } from './components/sections/NotFoundPage';
import { AppProvider, useApp } from './contexts/AppContext';
import { useSwipe } from './hooks/useSwipe';
import { apiFetch } from './lib/api';
import { initGA4, trackPageView } from './lib/analytics';
import { applyPageLanguage } from './lib/translate';
import { useUserDisplayPreferences } from './hooks/useUserPreferences';

// Lazy-loaded heavy modules for fast initial load on mobile & slower networks
const HowWeSurveyPage = lazy(() =>
  import('./components/sections/HowWeSurveyPage').then((m) => ({ default: m.HowWeSurveyPage }))
);
const InstrumentLabSection = lazy(() =>
  import('./components/sections/InstrumentLabSection').then((m) => ({ default: m.InstrumentLabSection }))
);
const ServicesSection = lazy(() =>
  import('./components/sections/ServicesSection').then((m) => ({ default: m.ServicesSection }))
);
const ToolsSection = lazy(() =>
  import('./components/sections/ToolsSection').then((m) => ({ default: m.ToolsSection }))
);
const DeliverablesSection = lazy(() =>
  import('./components/sections/DeliverablesSection').then((m) => ({ default: m.DeliverablesSection }))
);
const PeopleSection = lazy(() =>
  import('./components/sections/PeopleSection').then((m) => ({ default: m.PeopleSection }))
);
const ContactSection = lazy(() =>
  import('./components/sections/ContactSection').then((m) => ({ default: m.ContactSection }))
);
const SurveyGptPage = lazy(() =>
  import('./pages/SurveyGptPage').then((m) => ({ default: m.SurveyGptPage }))
);
const ClientPortalPage = lazy(() =>
  import('./pages/ClientPortalPage').then((m) => ({ default: m.ClientPortalPage }))
);
const AdminDashboardPage = lazy(() =>
  import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const GisMapExplorer = lazy(() =>
  import('./components/gis/GisMapExplorer').then((m) => ({ default: m.GisMapExplorer }))
);
const GalleryPage = lazy(() =>
  import('./pages/GalleryPage').then((m) => ({ default: m.GalleryPage }))
);
const MobileAppShell = lazy(() =>
  import('./components/mobile-app/MobileAppShell').then((m) => ({ default: m.MobileAppShell }))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

const SWIPE_ROUTE_ORDER = ['/', '/portal', '/gis', '/services', '/instrument-lab', '/tools', '/gallery', '/projects', '/contact'];

const ROUTE_TITLES: Record<string, string> = {
  '/': 'S.R. Associates — Land Surveying Platform | Daund, Pune',
  '/services': 'Services | S.R. Associates Land Surveying',
  '/how-we-survey': 'How We Survey | S.R. Associates',
  '/instrument-lab': 'Instrument Lab | S.R. Associates',
  '/tools': 'Area Calculator & Unit Converter | S.R. Associates',
  '/gallery': 'Project Gallery | S.R. Associates Land Surveyors',
  '/app': 'Mobile App | S.R. Associates',
  '/projects': 'Projects & Work Records | S.R. Associates',
  '/team': 'Team & Company Profile | S.R. Associates',
  '/about': 'Team & Company Profile | S.R. Associates',
  '/contact': 'Contact & Free Quote | S.R. Associates',
  '/survey-gpt': 'SurveyX AI Assistant | S.R. Associates',
  '/portal': 'Client Portal | S.R. Associates',
  '/admin': 'Admin Operations & Website CMS | S.R. Associates',
  '/gis': 'Interactive GIS Map Explorer | S.R. Associates',
  '/settings': 'Settings | S.R. Associates',
};

interface HomeSummaryState {
  projectsCount: number;
  latestProjectTitle: string | null;
  latestProjectStatus: string | null;
  quotationsCount: number;
  pendingQuotesCount: number;
  upcomingVisit: { title: string; visitDate: string; timeSlot: string } | null;
}

function RouteFallback() {
  return (
    <div className="min-h-[45vh] flex items-center justify-center bg-[#FFF9F2] dark:bg-[#000000] text-[#181411] dark:text-white gap-2 text-sm">
      <Loader2 className="w-5 h-5 animate-spin text-[#B47B1B] dark:text-[#168BFF]" />
      <span className="text-[#6E5A49] dark:text-[#A1A1AA]">Loading module…</span>
    </div>
  );
}

function ScrollAndTitleManager() {
  const { pathname } = useLocation();
  useEffect(() => {
    initGA4();
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
    const title = ROUTE_TITLES[pathname] || '404 | S.R. Associates';
    document.title = title;
    trackPageView(pathname, title);
  }, [pathname]);
  return null;
}

function AppShell() {
  const {
    locale,
    setLocale,
    user,
    profile,
    userSettings,
    saveUserSettings,
    isAdmin,
    unreadCount,
    businessSettings,
    cmsConfig,
    cmsSections,
    cmsPreviewMode,
    setCmsPreviewMode,
    openAuthModal,
  } = useApp();
  const content = getContent(locale);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  useUserDisplayPreferences(user?.uid);
  const [preselectedService, setPreselectedService] = useState(content.services.items[0].title);
  const [homeSummary, setHomeSummary] = useState<HomeSummaryState | null>(null);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  const loadHomeSummary = useCallback(async () => {
    if (!user) {
      setHomeSummary(null);
      return;
    }
    try {
      const [pRes, qRes, sRes] = await Promise.all([
        apiFetch<{ projects: Array<{ title: string; status: string }> }>('/api/projects').catch(() => ({ projects: [] })),
        apiFetch<{ quotations: Array<{ status: string }> }>('/api/quotations').catch(() => ({ quotations: [] })),
        apiFetch<{ schedules: Array<{ title: string; visitDate: string; timeSlot: string; status: string }> }>('/api/schedules').catch(() => ({ schedules: [] })),
      ]);
      const upcoming = sRes.schedules.find((s) => s.status !== 'cancelled' && s.status !== 'completed') || null;
      setHomeSummary({
        projectsCount: pRes.projects.length,
        latestProjectTitle: pRes.projects[0]?.title || null,
        latestProjectStatus: pRes.projects[0]?.status || null,
        quotationsCount: qRes.quotations.length,
        pendingQuotesCount: qRes.quotations.filter((q) => q.status === 'sent').length,
        upcomingVisit: upcoming ? { title: upcoming.title, visitDate: upcoming.visitDate, timeSlot: upcoming.timeSlot } : null,
      });
    } catch {
      // ignore summary errors
    }
  }, [user]);

  useEffect(() => {
    void loadHomeSummary();
  }, [loadHomeSummary]);

  useEffect(() => {
    const onRealtime = () => {
      void loadHomeSummary();
    };
    window.addEventListener('sr:realtime', onRealtime);
    return () => window.removeEventListener('sr:realtime', onRealtime);
  }, [loadHomeSummary]);

  const handleSelectServiceForQuote = (serviceTitle: string) => {
    setPreselectedService(serviceTitle);
    navigate('/contact');
  };

  const handleLanguageChange = (loc: LocaleCode) => {
    setLocale(loc);
    applyPageLanguage(loc);
    const label = loc === 'mr' ? 'मराठी (Marathi)' : loc === 'hi' ? 'हिन्दी (Hindi)' : 'English';
    void saveUserSettings({ language: loc }, { message: `Language switched to ${label}.` }).catch(() => undefined);
  };

  const swipeIdx = SWIPE_ROUTE_ORDER.indexOf(pathname);
  const swipeEnabled =
    (userSettings?.swipeEnabled ?? true) &&
    swipeIdx !== -1 &&
    typeof window !== 'undefined' &&
    window.innerWidth < 840;

  const { onTouchStart, onTouchMove, onTouchEnd, swipeStyle } = useSwipe({
    enabled: swipeEnabled,
    onSwipeLeft: () => {
      if (swipeIdx >= 0 && swipeIdx < SWIPE_ROUTE_ORDER.length - 1) {
        navigate(SWIPE_ROUTE_ORDER[swipeIdx + 1]);
      }
    },
    onSwipeRight: () => {
      if (swipeIdx > 0) {
        navigate(SWIPE_ROUTE_ORDER[swipeIdx - 1]);
      }
    },
  });

  const customCmsSections = cmsSections.filter(
    (s) => s.visible && (s.sectionType === 'custom' || s.sectionType === 'text' || s.sectionType === 'banner')
  );

  const isStandaloneApp =
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as unknown as { standalone?: boolean }).standalone) ||
      Boolean((window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()));

  if (pathname === '/app' || (isStandaloneApp && pathname === '/' && window.location.search.includes('source=pwa'))) {
    return (
      <div className="min-h-screen bg-[#FFF9F2] dark:bg-[#000000]">
        <ScrollAndTitleManager />
        <Suspense fallback={<RouteFallback />}>
          <MobileAppShell />
        </Suspense>
        <AuthModal />
        <OfflineIndicator />
        <ToastContainer />
      </div>
    );
  }

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#FFF9F2] dark:bg-[#000000] text-[#1C1612] dark:text-white pb-16 min-[840px]:pb-0 transition-colors duration-200">
      <ScrollAndTitleManager />
      <a href="#main" className="skip-link">
        Skip to main content
      </a>

      {/* Google Maps Platform Case A Quota / Billing Defense Banner */}
      {gmpQuotaExceeded && (
        <div
          role="alert"
          className="sticky top-0 z-50 border-b border-amber-500/40 bg-[#140B00] px-4 py-2.5 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              Google Maps Platform quota or API authorization warning detected. Interactive GIS overlays and server geocoding remain monitored in Google Cloud Console.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setGmpQuotaExceeded(false)}
            className="rounded border border-amber-500/40 px-2 py-0.5 text-[11px] font-semibold hover:bg-amber-500/15"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Admin Live Draft Preview Banner */}
      {isAdmin && cmsPreviewMode === 'draft' && (
        <div className="border-b border-[#EAD8C5] dark:border-[#168BFF]/40 bg-[#FDF1E6] dark:bg-[#07182D] px-4 py-2 text-xs text-[#181411] dark:text-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 text-[#B47B1B] dark:text-[#00C8FF] shrink-0" />
            <span>
              <strong>Draft Preview Mode Active</strong> — viewing unpublished Website CMS edits before going live.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/admin"
              className="rounded-md bg-[#B47B1B] hover:bg-[#6E431C] dark:bg-[#168BFF] dark:hover:bg-[#0E74E0] px-3 py-1 text-[11px] font-semibold text-white"
            >
              Back to CMS Editor
            </Link>
            <button
              type="button"
              onClick={() => setCmsPreviewMode('published')}
              className="inline-flex items-center gap-1 rounded-md border border-[#EAD8C5] dark:border-[#242424] bg-[#FFFFFF] dark:bg-[#0A0A0A] px-2.5 py-1 text-[11px] font-semibold text-[#6E5A49] dark:text-[#A1A1AA] hover:text-[#181411] dark:hover:text-white"
            >
              <X className="w-3 h-3" /> Exit Draft View
            </button>
          </div>
        </div>
      )}

      <Header content={content} locale={locale} onChangeLocale={handleLanguageChange} />

      <div className="flex flex-1 min-w-0">
        <Sidebar content={content} />

        <main
          id="main"
          className="flex-1 min-w-0 bg-[#FFF9F2] dark:bg-[#000000] text-[#181411] dark:text-white transition-colors duration-200"
          style={swipeStyle}
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
        >
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route
                path="/"
                element={
                  <>
                    <HeroSection content={content} />

                    {/* Explore Our Surveying Work Showcase */}
                    <WorkGallerySection />

                    {/* Admin-Assigned Homepage Highlights (hidden until photos assigned to homepage) */}
                    <AssignedSectionGallery
                      section="homepage"
                      eyebrow="Featured Fieldwork"
                      heading="Homepage Field Highlights"
                    />

                    {/* Admin-Created Custom CMS Sections */}
                    {customCmsSections.map((sec) => (
                      <section
                        key={sec.id}
                        id={`section-${sec.slug}`}
                        className="bg-[#FFFFFF] dark:bg-[#000000] border-b border-[#EAD8C5] dark:border-[#242424] py-12 lg:py-16"
                      >
                        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                          <div className="rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#0A0A0A] p-6 sm:p-8 space-y-3 shadow-sm dark:shadow-none">
                            {sec.eyebrow && (
                              <p className="font-display text-[11px] font-bold uppercase tracking-[0.2em] text-[#B47B1B] dark:text-[#00C8FF]">
                                {sec.eyebrow}
                              </p>
                            )}
                            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#181411] dark:text-white">
                              {sec.title}
                            </h2>
                            {sec.subtitle && (
                              <p className="text-sm sm:text-base text-[#6E5A49] dark:text-[#A1A1AA] max-w-3xl leading-relaxed">
                                {sec.subtitle}
                              </p>
                            )}
                            {sec.body && (
                              <p className="text-sm text-[#2E2218] dark:text-white/85 whitespace-pre-line leading-relaxed pt-1">
                                {sec.body}
                              </p>
                            )}
                          </div>
                        </div>
                      </section>
                    ))}

                    {/* Authenticated Role-Adaptive Live Summary Strip */}
                    {user && homeSummary && (
                      <section className="bg-[#FDF1E6]/65 dark:bg-[#050505] border-b border-[#EAD8C5] dark:border-[#242424] py-8">
                        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                            <div>
                              <p className="text-[11px] font-display font-bold uppercase tracking-[0.18em] text-[#B47B1B] dark:text-[#00C8FF]">
                                Welcome back, {profile?.displayName || user.email} · {(profile?.role || 'client').replace('_', ' ')}
                              </p>
                              <h2 className="font-display text-lg font-bold text-[#181411] dark:text-white">
                                Live Workspace Snapshot
                              </h2>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <Link
                                to="/portal"
                                className="inline-flex items-center gap-1.5 rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-[#FFFFFF] dark:bg-[#111111] px-3.5 py-2 text-xs font-semibold text-[#181411] dark:text-white hover:border-[#B47B1B] dark:hover:border-[#168BFF]"
                              >
                                <Briefcase className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#00C8FF]" /> Open Portal
                              </Link>
                              {isAdmin && (
                                <Link
                                  to="/admin"
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#B47B1B] hover:bg-[#6E431C] dark:bg-[#168BFF] dark:hover:bg-[#0E74E0] px-3.5 py-2 text-xs font-semibold text-white"
                                >
                                  <ShieldCheck className="w-3.5 h-3.5" /> Admin Console &amp; CMS
                                </Link>
                              )}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
                            <Link to="/portal" className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFFFFF] dark:bg-[#0A0A0A] p-4 hover:border-[#B47B1B] dark:hover:border-[#168BFF] transition-colors shadow-sm dark:shadow-none">
                              <div className="flex items-center justify-between text-[#6E5A49] dark:text-[#A1A1AA]">
                                <span className="font-semibold">Active Projects</span>
                                <Briefcase className="w-4 h-4 text-[#B47B1B] dark:text-[#00C8FF]" />
                              </div>
                              <p className="font-display text-2xl font-bold text-[#181411] dark:text-white mt-1 tabular-nums">{homeSummary.projectsCount}</p>
                              <p className="text-[11px] text-[#85705B] dark:text-[#A1A1AA] truncate mt-0.5">
                                {homeSummary.latestProjectTitle
                                  ? `${homeSummary.latestProjectTitle} (${homeSummary.latestProjectStatus?.replace('_', ' ')})`
                                  : 'No active project yet'}
                              </p>
                            </Link>

                            <Link to="/portal" className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFFFFF] dark:bg-[#0A0A0A] p-4 hover:border-[#B47B1B] dark:hover:border-[#168BFF] transition-colors shadow-sm dark:shadow-none">
                              <div className="flex items-center justify-between text-[#6E5A49] dark:text-[#A1A1AA]">
                                <span className="font-semibold">Quotations</span>
                                <Receipt className="w-4 h-4 text-[#B47B1B] dark:text-[#168BFF]" />
                              </div>
                              <p className="font-display text-2xl font-bold text-[#181411] dark:text-white mt-1 tabular-nums">{homeSummary.quotationsCount}</p>
                              <p className="text-[11px] text-[#85705B] dark:text-[#A1A1AA] mt-0.5">
                                {homeSummary.pendingQuotesCount > 0
                                  ? `${homeSummary.pendingQuotesCount} awaiting your review`
                                  : 'View all verified estimates'}
                              </p>
                            </Link>

                            <Link to="/portal" className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFFFFF] dark:bg-[#0A0A0A] p-4 hover:border-[#B47B1B] dark:hover:border-[#168BFF] transition-colors shadow-sm dark:shadow-none">
                              <div className="flex items-center justify-between text-[#6E5A49] dark:text-[#A1A1AA]">
                                <span className="font-semibold">Upcoming Site Visit</span>
                                <Calendar className="w-4 h-4 text-[#B47B1B] dark:text-[#00C8FF]" />
                              </div>
                              <p className="font-display text-sm font-bold text-[#181411] dark:text-white mt-2 truncate">
                                {homeSummary.upcomingVisit ? homeSummary.upcomingVisit.visitDate : 'None scheduled'}
                              </p>
                              <p className="text-[11px] text-[#85705B] dark:text-[#A1A1AA] truncate mt-0.5">
                                {homeSummary.upcomingVisit
                                  ? `${homeSummary.upcomingVisit.timeSlot} — ${homeSummary.upcomingVisit.title}`
                                  : 'Request a site visit anytime'}
                              </p>
                            </Link>

                            <Link to="/portal" className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFFFFF] dark:bg-[#0A0A0A] p-4 hover:border-[#B47B1B] dark:hover:border-[#168BFF] transition-colors shadow-sm dark:shadow-none">
                              <div className="flex items-center justify-between text-[#6E5A49] dark:text-[#A1A1AA]">
                                <span className="font-semibold">Alerts &amp; Updates</span>
                                <Bell className="w-4 h-4 text-[#B47B1B] dark:text-[#168BFF]" />
                              </div>
                              <p className="font-display text-2xl font-bold text-[#181411] dark:text-white mt-1 tabular-nums">{unreadCount}</p>
                              <p className="text-[11px] text-[#85705B] dark:text-[#A1A1AA] mt-0.5">
                                {unreadCount > 0 ? 'Unread real-time updates' : 'All notifications read'}
                              </p>
                            </Link>
                          </div>
                        </div>
                      </section>
                    )}

                    {/* Digital Surveying Platform Hub */}
                    <section className="bg-[#FFFFFF] dark:bg-[#000000] border-b border-[#EAD8C5] dark:border-[#242424] py-12 lg:py-16">
                      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
                          <div>
                            <p className="font-display text-[11px] font-bold uppercase tracking-[0.2em] text-[#B47B1B] dark:text-[#00C8FF]">
                              Digital Surveying Platform
                            </p>
                            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#181411] dark:text-white mt-1">
                              From site request to verified GIS drawing — online.
                            </h2>
                          </div>
                          <div className="flex flex-wrap items-center gap-3">
                            {!user && (
                              <button
                                type="button"
                                onClick={() => openAuthModal('login')}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[#B47B1B] hover:bg-[#6E431C] dark:bg-[#168BFF] dark:hover:bg-[#0E74E0] px-4 py-2 text-xs font-semibold text-white transition-colors"
                              >
                                Sign In / Register
                              </button>
                            )}
                            <Link
                              to="/portal"
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B47B1B] dark:text-[#00C8FF] hover:text-[#181411] dark:hover:text-white transition-colors shrink-0"
                            >
                              Open Client Portal <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                          {[
                            ...(cmsConfig.surveyGptEnabled !== false
                              ? [
                                  {
                                    icon: <Sparkles className="w-5 h-5 text-[#B47B1B] dark:text-[#00C8FF]" />,
                                    title: 'SurveyX AI',
                                    desc: 'Specialist agents for support, draft quotes, GIS files, and uploaded 7/12 site document analysis.',
                                    to: '/survey-gpt',
                                  },
                                ]
                              : []),
                            {
                              icon: <Briefcase className="w-5 h-5 text-[#B47B1B] dark:text-[#168BFF]" />,
                              title: 'Client Portal',
                              desc: 'Submit requests, upload 7/12 & CAD files, approve quotes, and track 9-step milestones.',
                              to: '/portal',
                            },
                            {
                              icon: <MapPin className="w-5 h-5 text-[#B47B1B] dark:text-[#00C8FF]" />,
                              title: 'GIS Map Explorer',
                              desc: 'Inspect Google Maps & satellite layers, drop coordinates, and preview GeoJSON/KML/CSV/XLSX.',
                              to: '/gis',
                            },
                            {
                              icon: <ShieldCheck className="w-5 h-5 text-[#B47B1B] dark:text-[#168BFF]" />,
                              title: isAdmin ? 'Admin Console & CMS' : 'Verified Reports',
                              desc: isAdmin
                                ? 'Manage operations, live website CMS, 6-category galleries, field team, and rates.'
                                : 'Every AI draft quotation & site document summary undergoes licensed surveyor verification.',
                              to: isAdmin ? '/admin' : '/projects',
                            },
                          ].map((item) => (
                            <Link
                              key={item.title}
                              to={item.to}
                              className="group rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#0A0A0A] p-5 hover:border-[#B47B1B] dark:hover:border-[#168BFF] hover:bg-[#FDF1E6]/70 dark:hover:bg-[#111111] transition-colors flex flex-col justify-between gap-4 shadow-sm dark:shadow-none"
                            >
                              <div className="space-y-2.5">
                                {item.icon}
                                <h3 className="font-display text-base font-bold text-[#181411] dark:text-white group-hover:text-[#B47B1B] dark:group-hover:text-[#168BFF] transition-colors">
                                  {item.title}
                                </h3>
                                <p className="text-xs text-[#6E5A49] dark:text-[#A1A1AA] leading-relaxed">{item.desc}</p>
                              </div>
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B47B1B] dark:text-[#00C8FF]">
                                Launch <ArrowRight className="w-3 h-3" />
                              </span>
                            </Link>
                          ))}
                        </div>
                      </div>
                    </section>

                    <section className="bg-[#FDF1E6]/65 dark:bg-[#050505] border-b border-[#EAD8C5] dark:border-[#242424] py-12">
                      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 gap-5">
                        {[
                          {
                            title: 'Survey Services',
                            desc: 'Boundary, contour, layout marking, road/canal levelling, subdivision & stakeout.',
                            to: '/services',
                          },
                          {
                            title: 'Instrument Lab',
                            desc: 'Inspect Total Station, GNSS/RTK & Auto Level and try live technical demonstrations.',
                            to: '/instrument-lab',
                          },
                          {
                            title: 'Land Area Tools',
                            desc: 'Calculate plot area by coordinates and convert sq m, sq ft, guntha, acre & hectare.',
                            to: '/tools',
                          },
                        ].map((card) => (
                          <Link
                            key={card.to}
                            to={card.to}
                            className="group rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFFFFF] dark:bg-[#0A0A0A] p-6 hover:border-[#B47B1B] dark:hover:border-[#168BFF] transition-colors flex flex-col justify-between gap-4 shadow-sm dark:shadow-none"
                          >
                            <div>
                              <h2 className="font-display text-xl font-bold text-[#181411] dark:text-white group-hover:text-[#B47B1B] dark:group-hover:text-[#168BFF] transition-colors">
                                {card.title}
                              </h2>
                              <p className="mt-2 text-sm text-[#6E5A49] dark:text-[#A1A1AA] leading-relaxed">{card.desc}</p>
                            </div>
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B47B1B] dark:text-[#00C8FF]">
                              Open page <ArrowRight className="w-3.5 h-3.5" />
                            </span>
                          </Link>
                        ))}
                      </div>
                    </section>

                    {/* Field Instruments, Team & Office Contact Showcase */}
                    <section className="bg-[#FFFFFF] dark:bg-[#000000] border-b border-[#EAD8C5] dark:border-[#242424] py-12">
                      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                        <div className="lg:col-span-7 rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#0A0A0A] p-6 space-y-5 shadow-sm dark:shadow-none">
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <p className="text-[11px] font-display font-bold uppercase tracking-[0.18em] text-[#B47B1B] dark:text-[#00C8FF]">
                                Field Fleet &amp; Survey Team
                              </p>
                              <h2 className="font-display text-xl font-bold text-[#181411] dark:text-white mt-0.5">
                                Calibrated Instruments &amp; Daund Field Crew
                              </h2>
                            </div>
                            <Link to="/team" className="text-xs font-semibold text-[#B47B1B] dark:text-[#00C8FF] hover:text-[#181411] dark:hover:text-white">
                              Meet Team →
                            </Link>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                            <div className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFFFFF] dark:bg-[#050505] p-3.5">
                              <Compass className="w-4 h-4 text-[#B47B1B] dark:text-[#168BFF] mb-1.5" />
                              <p className="font-bold text-[#181411] dark:text-white">Leica Total Station</p>
                              <p className="text-[#6E5A49] dark:text-[#A1A1AA] mt-0.5">High-precision optical angular &amp; EDM layout and boundary stakeout</p>
                            </div>
                            <div className="rounded-xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFFFFF] dark:bg-[#050505] p-3.5">
                              <Compass className="w-4 h-4 text-[#C48A3A] dark:text-[#00C8FF] mb-1.5" />
                              <p className="font-bold text-[#181411] dark:text-white">Trimble GPS / GNSS Receiver</p>
                              <p className="text-[#6E5A49] dark:text-[#A1A1AA] mt-0.5">Multi-constellation GNSS-RTK positioning for control, boundaries &amp; contours</p>
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-2 pt-1 text-xs">
                            <span className="rounded-lg border border-[#B47B1B]/45 dark:border-[#168BFF]/40 bg-[#FDF1E6] dark:bg-[#111111] px-3 py-1.5 font-semibold text-[#181411] dark:text-white">
                              {BUSINESS_CONFIG.owner.name} · Owner
                            </span>
                            {BUSINESS_CONFIG.team.map((m) => (
                              <span key={m.id} className="rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-[#FFFFFF] dark:bg-[#050505] px-3 py-1.5 text-[#6E5A49] dark:text-[#A1A1AA]">
                                <strong className="text-[#181411] dark:text-white">{m.name}</strong> · {m.role}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="lg:col-span-5 rounded-2xl border border-[#EAD8C5] dark:border-[#242424] bg-[#FFF9F2] dark:bg-[#0A0A0A] p-6 flex flex-col justify-between gap-4 shadow-sm dark:shadow-none">
                          <div className="space-y-2.5 text-xs">
                            <p className="text-[11px] font-display font-bold uppercase tracking-[0.18em] text-[#B47B1B] dark:text-[#00C8FF]">
                              Office &amp; Direct Support
                            </p>
                            <h2 className="font-display text-xl font-bold text-[#181411] dark:text-white">
                              {businessSettings.companyName}
                            </h2>
                            <p className="text-[#6E5A49] dark:text-[#A1A1AA] leading-relaxed">
                              <MapPin className="w-3.5 h-3.5 inline mr-1.5 text-[#B47B1B] dark:text-[#168BFF]" />
                              {businessSettings.address}
                            </p>
                            <p className="text-[#6E5A49] dark:text-[#A1A1AA]">
                              <Clock className="w-3.5 h-3.5 inline mr-1.5 text-[#C48A3A] dark:text-[#00C8FF]" />
                              {businessSettings.workingHours}
                            </p>
                            <p className="text-[#6E5A49] dark:text-[#A1A1AA] tabular-nums">
                              <Phone className="w-3.5 h-3.5 inline mr-1.5 text-[#B47B1B] dark:text-[#168BFF]" />
                              {businessSettings.phone} · {businessSettings.email}
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <Link
                              to="/contact"
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#B47B1B] hover:bg-[#6E431C] dark:bg-[#168BFF] dark:hover:bg-[#0E74E0] px-4 py-2.5 text-xs font-semibold text-white transition-colors"
                            >
                              Request a Survey <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                            <a
                              href={BUSINESS_CONFIG.owner.phoneHref}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#EAD8C5] dark:border-[#242424] bg-[#FFFFFF] dark:bg-[#111111] px-4 py-2.5 text-xs font-semibold text-[#181411] dark:text-white hover:border-[#B47B1B] dark:hover:border-[#168BFF] transition-colors"
                            >
                              <Phone className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#00C8FF]" /> Call Now
                            </a>
                          </div>
                        </div>
                      </div>
                    </section>

                    <FaqSection content={content} />
                  </>
                }
              />
              <Route
                path="/services"
                element={
                  <ServicesSection
                    content={content}
                    onSelectServiceForQuote={handleSelectServiceForQuote}
                  />
                }
              />
              <Route path="/how-we-survey" element={<HowWeSurveyPage />} />
              <Route path="/instrument-lab" element={<InstrumentLabSection content={content} />} />
              <Route path="/tools" element={<ToolsSection />} />
              <Route path="/gallery" element={<GalleryPage />} />
              <Route
                path="/projects"
                element={
                  <>
                    <GalleryPage />
                    <AssignedSectionGallery
                      section="projects"
                      eyebrow="Assigned Field Records"
                      heading="Project Site Showcase"
                    />
                    <DeliverablesSection />
                    <PeopleSection content={content} gallerySection="team" />
                  </>
                }
              />
              <Route
                path="/team"
                element={<PeopleSection content={content} gallerySection={['about', 'team']} fullPage />}
              />
              <Route
                path="/team/:memberId"
                element={<PeopleSection content={content} gallerySection={['about', 'team']} fullPage />}
              />
              <Route
                path="/about"
                element={<PeopleSection content={content} gallerySection={['about', 'team']} fullPage />}
              />
              <Route
                path="/contact"
                element={
                  <ContactSection content={content} preselectedService={preselectedService} />
                }
              />
              <Route path="/survey-gpt" element={<SurveyGptPage />} />
              <Route path="/portal" element={<ClientPortalPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/admin" element={<AdminDashboardPage />} />
              <Route
                path="/gis"
                element={
                  <section className="bg-[#F6EFE2] dark:bg-[#000000] py-10 lg:py-14">
                    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-5">
                      <div>
                        <p className="font-display text-[11px] font-bold uppercase tracking-[0.2em] text-[#B47B1B] dark:text-[#00C8FF]">
                          Google Maps Platform &amp; GIS
                        </p>
                        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#241A12] dark:text-white mt-1">
                          {cmsConfig.gisTitle || 'Interactive Survey Map Explorer'}
                        </h1>
                        <p className="text-sm text-[#6E5A49] dark:text-[#A1A1AA] mt-1 max-w-2xl">
                          {cmsConfig.gisSubtitle ||
                            'Search site locations across Maharashtra, inspect WGS84 coordinates, and preview GeoJSON, KML, KMZ, CSV, or XLSX surveying files.'}
                        </p>
                      </div>
                      <GisMapExplorer heightClass="h-[540px]" />
                    </div>
                  </section>
                }
              />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </main>
      </div>

      <Footer content={content} />
      <WhatsAppFloat />
      <MobileBottomNav />
      <AuthModal />
      <OfflineIndicator />
      <ToastContainer />
    </div>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <BrowserRouter>
          <AppShell />
        </BrowserRouter>
      </AppProvider>
    </ErrorBoundary>
  );
}

export default App;
