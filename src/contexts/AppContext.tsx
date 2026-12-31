import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  auth,
  BOOTSTRAP_SUPER_ADMIN_EMAIL,
  googleProvider,
} from '../lib/firebase';
import { apiFetch, urlBase64ToUint8Array } from '../lib/api';
import { applyPageLanguage } from '../lib/translate';
import { BUSINESS_CONFIG } from '../config/business';
import {
  DEFAULT_BUSINESS_RATES,
  type BusinessSettings,
  type CmsSectionItem,
  type CmsSiteConfig,
  type DashboardLayoutPreference,
  type MapStylePreference,
  type NotificationItem,
  type NotificationType,
  type ThemePreference,
  type UserProfile,
  type UserRole,
  type UserSettings,
} from '../types/platform';
import type { AreaUnit } from '../lib/units';
import type { LocaleCode } from '../content';

export interface ToastMessage {
  id: string;
  tone: 'success' | 'warning' | 'error' | 'info';
  text: string;
}

export interface AuthSessionUser {
  uid: string;
  email: string;
  displayName: string | null;
  photoURL?: string | null;
  emailVerified?: boolean;
}

export type AuthModalMode = 'login' | 'signup' | 'forgot' | 'admin';

const PRIVILEGED_SET = new Set<string>(['super_admin', 'admin', 'project_manager', 'staff', 'surveyor']);

const DEFAULT_USER_SETTINGS = (uid: string): UserSettings => ({
  uid,
  language: 'en',
  theme: 'light',
  accentColor: '#8C5828',
  defaultAreaUnit: 'guntha',
  notificationsEnabled: true,
  pushEnabled: false,
  soundEnabled: false,
  soundVolume: 65,
  swipeEnabled: true,
  compactDashboard: false,
  mapStyle: 'street',
  dashboardLayout: 'standard',
});

const DEFAULT_CMS_CONFIG: CmsSiteConfig = {
  heroEyebrow: 'GANESH PETH, PUNE · MAHARASHTRA · PRIVATE LAND SURVEYORS',
  heroHeadline: 'Precision Land Surveying. From Field to Verified Drawing.',
  heroSubheadline:
    'Boundary demarcation, contour mapping, layout marking, road & canal levelling, and GIS deliverables executed with Trimble GPS R12i GNSS/RTK and Leica Total Station 16.',
  heroPrimaryCta: 'Get a Free Quote',
  heroSecondaryCta: 'Explore Our Work',
  heroMetaNote:
    'Amir Mulani & Team · Ganesh Peth, Pune, Maharashtra, 411002 · Mon–Sun 9 AM – 6 PM',
  heroImage: '/assets/aistudio/ts10_1f19a925.jpg',
  heroSecondaryImage: '/assets/aistudio/rover_0f531264.jpg',
  galleryTitle: 'Explore Our Surveying Work',
  gallerySubtitle:
    'Discover how precision, technology, and expertise come together in every surveying project.',
  processTitle: 'How Our Surveying Process Works',
  processSubtitle:
    'Every survey follows a disciplined five-step engineering sequence from document verification to signed CAD/GIS delivery.',
  gisTitle: 'Interactive Survey Map Explorer',
  gisSubtitle:
    'Search villages, talukas, or landmarks across Maharashtra, place precise site location pins, read WGS84 coordinates, and inspect GeoJSON, KML, KMZ, CSV, or XLSX surveying files.',
  surveyGptTitle: 'SurveyX AI — Specialist Surveying AI & Site Document Analyzer',
  surveyGptEnabled: true,
  primaryAccent: '#168BFF',
  secondaryAccent: '#00C8FF',
  whatsappVisible: true,
  whatsappNumber: '919975765600',
  whatsappLabel: 'Chat with us',
  whatsappPrefill: 'Hello S.R. Associates, I need a land survey. My location is: ',
  navVisibility: {
    portal: true,
    gis: true,
    surveyGpt: true,
    services: true,
    instrumentLab: true,
    tools: true,
    projects: true,
    about: true,
    contact: true,
  },
  navLabels: {},
};

const DEFAULT_BUSINESS_SETTINGS: BusinessSettings = {
  companyName: BUSINESS_CONFIG.brandName,
  tagline: BUSINESS_CONFIG.tagline,
  phone: BUSINESS_CONFIG.owner.phoneDisplay,
  email: BUSINESS_CONFIG.businessEmail,
  address: BUSINESS_CONFIG.officeAddress,
  workingHours: BUSINESS_CONFIG.workingHours,
  serviceRates: DEFAULT_BUSINESS_RATES,
  disclaimer:
    'A private land survey conducted by S.R. Associates provides technical measurement, mapping, and layout support for planning, design, and reference. It does not replace an official government land measurement (TILR / Bhumi Abhilekh / Revenue Department).',
  updatedBy: 'system',
};

function darkenHex(hex: string, factor = 0.84): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#C84E02';
  const r = Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * factor));
  const g = Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * factor));
  const b = Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * factor));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function paleHex(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#FDEEE4';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, 0.12)`;
}

const DEFAULT_LIGHT_ACCENT = '#8C5828';
const DEFAULT_DARK_ACCENT = '#168BFF';

export function applyThemeAndAccent(theme: ThemePreference = 'light', accentColor?: string): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.remove('dark', 'light');

  let effectiveTheme = theme;
  if (effectiveTheme === 'system') {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    effectiveTheme = prefersDark ? 'dark' : 'light';
  }

  const isLight = effectiveTheme === 'light';
  if (isLight) {
    root.classList.add('light');
  } else {
    root.classList.add('dark');
  }

  const normalizedInput = typeof accentColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(accentColor)
    ? accentColor.toUpperCase()
    : '';
  const isGenericDefault =
    !normalizedInput ||
    normalizedInput === '#168BFF' ||
    normalizedInput === '#0284C7' ||
    normalizedInput === '#8C5828';

  const resolvedAccent = isGenericDefault
    ? isLight
      ? DEFAULT_LIGHT_ACCENT
      : DEFAULT_DARK_ACCENT
    : normalizedInput;

  root.style.setProperty('--accent-peg', resolvedAccent);
  root.style.setProperty('--accent-peg-hover', isLight && resolvedAccent === DEFAULT_LIGHT_ACCENT ? '#6E431C' : darkenHex(resolvedAccent));
  root.style.setProperty('--accent-peg-pale', paleHex(resolvedAccent));
  root.style.setProperty('--accent-secondary', isLight ? '#C48A3A' : '#00C8FF');

  const meta = document.getElementById('theme-color-meta');
  if (meta) {
    meta.setAttribute('content', isLight ? '#F6EFE2' : '#000000');
  }

  try {
    localStorage.setItem('sr_theme_mode', theme);
  } catch {
    // ignore
  }
}

function playNotificationTone(volume = 65) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 660;
    const normalized = Math.max(0.01, Math.min(0.25, (volume / 100) * 0.12));
    gain.gain.value = normalized;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.15);
  } catch {
    // Audio playback blocked before interaction
  }
}

interface SqlUserPayload {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  phone: string | null;
  role: string;
  emailVerified: boolean;
  hasPassword?: boolean;
}

interface SqlProfilePayload {
  fullName?: string | null;
  phone?: string | null;
  companyOrVillage?: string | null;
  address?: string | null;
  city?: string | null;
}

interface SqlPreferencesPayload {
  language?: string;
  theme?: string;
  accentColor?: string;
  defaultAreaUnit?: string;
  notificationsEnabled?: boolean;
  pushEnabled?: boolean;
  soundEnabled?: boolean;
  soundVolume?: number;
  swipeEnabled?: boolean;
  compactDashboard?: boolean;
  mapStyle?: string;
  dashboardLayout?: string;
}

interface SqlSessionResponse {
  authenticated?: boolean;
  user: SqlUserPayload | null;
  profile?: SqlProfilePayload | null;
  preferences?: SqlPreferencesPayload | null;
}

function mapSqlPreferences(uid: string, prefs?: SqlPreferencesPayload | null): UserSettings {
  const base = DEFAULT_USER_SETTINGS(uid);
  if (!prefs) return base;
  return {
    uid,
    language:
      prefs.language === 'en' || prefs.language === 'mr' || prefs.language === 'hi'
        ? prefs.language
        : base.language,
    theme:
      prefs.theme === 'light' || prefs.theme === 'dark' || prefs.theme === 'system'
        ? prefs.theme
        : base.theme,
    accentColor:
      typeof prefs.accentColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(prefs.accentColor)
        ? prefs.accentColor
        : base.accentColor,
    defaultAreaUnit: (prefs.defaultAreaUnit as AreaUnit) || base.defaultAreaUnit,
    notificationsEnabled:
      typeof prefs.notificationsEnabled === 'boolean'
        ? prefs.notificationsEnabled
        : base.notificationsEnabled,
    pushEnabled:
      typeof prefs.pushEnabled === 'boolean' ? prefs.pushEnabled : base.pushEnabled,
    soundEnabled:
      typeof prefs.soundEnabled === 'boolean' ? prefs.soundEnabled : base.soundEnabled,
    soundVolume:
      typeof prefs.soundVolume === 'number' ? prefs.soundVolume : base.soundVolume,
    swipeEnabled:
      typeof prefs.swipeEnabled === 'boolean' ? prefs.swipeEnabled : base.swipeEnabled,
    compactDashboard:
      typeof prefs.compactDashboard === 'boolean'
        ? prefs.compactDashboard
        : base.compactDashboard,
    mapStyle:
      prefs.mapStyle === 'street' || prefs.mapStyle === 'satellite' || prefs.mapStyle === 'topo'
        ? (prefs.mapStyle as MapStylePreference)
        : base.mapStyle,
    dashboardLayout:
      prefs.dashboardLayout === 'standard' ||
      prefs.dashboardLayout === 'compact' ||
      prefs.dashboardLayout === 'focus'
        ? (prefs.dashboardLayout as DashboardLayoutPreference)
        : base.dashboardLayout,
  };
}

interface AppContextValue {
  user: AuthSessionUser | null;
  profile: UserProfile | null;
  authReady: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  userSettings: UserSettings | null;
  settingsLoaded: boolean;
  settingsSaving: boolean;
  businessSettings: BusinessSettings;
  cmsConfig: CmsSiteConfig;
  cmsSections: CmsSectionItem[];
  cmsPreviewMode: 'published' | 'draft';
  setCmsPreviewMode: (mode: 'published' | 'draft') => void;
  refreshCms: () => Promise<void>;
  locale: LocaleCode;
  setLocale: (loc: LocaleCode) => void;
  notifications: NotificationItem[];
  unreadCount: number;
  realtimeConnected: boolean;
  toasts: ToastMessage[];
  pushToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
  authModalOpen: boolean;
  authModalMode: AuthModalMode;
  openAuthModal: (mode?: AuthModalMode) => void;
  closeAuthModal: () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<boolean>;
  signUpWithEmail: (payload: {
    email: string;
    password: string;
    displayName: string;
    phone?: string;
  }) => Promise<boolean>;
  signInAdmin: (email: string, password: string) => Promise<boolean>;
  claimFirstAdmin: (payload: {
    email: string;
    password: string;
    displayName?: string;
  }) => Promise<boolean>;
  forgotPassword: (email: string) => Promise<string>;
  resetPassword: (payload: { email: string; token: string; newPassword: string }) => Promise<boolean>;
  setAccountPassword: (newPassword: string) => Promise<boolean>;
  reauthSuperAdmin: () => Promise<boolean>;
  signOutUser: () => Promise<void>;
  saveUserSettings: (
    patch: Partial<Omit<UserSettings, 'uid' | 'updatedAt'>>,
    options?: { silent?: boolean; message?: string }
  ) => Promise<boolean>;
  saveProfile: (
    patch: Partial<Pick<UserProfile, 'displayName' | 'phone' | 'companyOrVillage' | 'address' | 'city'>>
  ) => Promise<boolean>;
  saveBusinessSettings: (next: Omit<BusinessSettings, 'updatedBy' | 'updatedAt'>) => Promise<boolean>;
  theme: ThemePreference;
  toggleTheme: () => void;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  requestPushPermission: () => Promise<NotificationPermission | 'unsupported'>;
}

const AppContext = createContext<AppContextValue | null>(null);

const GUEST_PREFS_KEY = 'sr_guest_prefs';

function loadGuestPreferences(): UserSettings {
  const base = DEFAULT_USER_SETTINGS('guest');
  try {
    const raw = localStorage.getItem(GUEST_PREFS_KEY);
    const storedTheme = localStorage.getItem('sr_theme_mode');
    if (storedTheme === 'dark' || storedTheme === 'light' || storedTheme === 'system') {
      base.theme = storedTheme as ThemePreference;
    }
    if (!raw) return base;
    const parsed = JSON.parse(raw) as SqlPreferencesPayload;
    const mapped = mapSqlPreferences('guest', parsed);
    if (storedTheme === 'dark' || storedTheme === 'light' || storedTheme === 'system') {
      mapped.theme = storedTheme as ThemePreference;
    }
    return mapped;
  } catch {
    return base;
  }
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthSessionUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [userSettings, setUserSettings] = useState<UserSettings | null>(() => loadGuestPreferences());
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [businessSettings, setBusinessSettings] = useState<BusinessSettings>(DEFAULT_BUSINESS_SETTINGS);
  const [cmsConfig, setCmsConfig] = useState<CmsSiteConfig>(DEFAULT_CMS_CONFIG);
  const [cmsSections, setCmsSections] = useState<CmsSectionItem[]>([]);
  const [cmsPreviewMode, setCmsPreviewMode] = useState<'published' | 'draft'>('published');
  const [locale, setLocaleState] = useState<LocaleCode>(() => {
    try {
      const saved = localStorage.getItem('sr_locale');
      if (saved === 'en' || saved === 'mr' || saved === 'hi') return saved;
    } catch {
      // ignore
    }
    return 'en';
  });
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('login');

  const settingsRef = useRef<UserSettings | null>(null);
  settingsRef.current = userSettings;
  const bizSavingRef = useRef(false);

  const pushToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const cleanText = text.trim();
    if (!cleanText) return;
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    let added = false;
    setToasts((prev) => {
      // Deduplicate identical active notifications
      if (prev.some((t) => t.text === cleanText && t.tone === tone)) {
        return prev;
      }
      added = true;
      return [...prev.slice(-2), { id, tone, text: cleanText }];
    });
    if (added) {
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, tone === 'error' || tone === 'warning' ? 5500 : 4000);
    }
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const openAuthModal = useCallback((mode: AuthModalMode = 'login') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
  }, []);

  const setLocale = useCallback((loc: LocaleCode) => {
    setLocaleState(loc);
    applyPageLanguage(loc);
    try {
      localStorage.setItem('sr_locale', loc);
    } catch {
      // ignore
    }
  }, []);

  const applyHydratedSession = useCallback(
    (data: SqlSessionResponse, fallbackPhoto?: string | null) => {
      if (!data.user) return;
      const sqlU = data.user;
      const isBootstrap =
        Boolean(sqlU.emailVerified) &&
        sqlU.email.toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL.toLowerCase();
      const effectiveRole = (isBootstrap ? 'super_admin' : sqlU.role) as UserRole;

      setUser({
        uid: sqlU.uid,
        email: sqlU.email,
        displayName: sqlU.displayName,
        photoURL: fallbackPhoto || null,
        emailVerified: sqlU.emailVerified,
      });
      setProfile({
        id: sqlU.id,
        uid: sqlU.uid,
        email: sqlU.email,
        displayName: data.profile?.fullName || sqlU.displayName || sqlU.email.split('@')[0],
        phone: data.profile?.phone || sqlU.phone || '',
        companyOrVillage: data.profile?.companyOrVillage || '',
        address: data.profile?.address || '',
        city: data.profile?.city || '',
        role: effectiveRole,
        photoURL: fallbackPhoto || '',
        hasPassword: Boolean(sqlU.hasPassword),
      });
      setIsAdmin(PRIVILEGED_SET.has(effectiveRole));
      setIsSuperAdmin(effectiveRole === 'super_admin');

      // Hydrate permanently stored database preferences WITHOUT overwriting with frontend defaults!
      const mapped = mapSqlPreferences(sqlU.uid, data.preferences);
      setUserSettings(mapped);
      setLocaleState(mapped.language);
      applyPageLanguage(mapped.language);
      applyThemeAndAccent(mapped.theme, mapped.accentColor);
      try {
        localStorage.setItem('sr_locale', mapped.language);
      } catch {
        // ignore
      }
      setSettingsLoaded(true);
    },
    []
  );

  // Sync system theme listener & initial guest theme
  useEffect(() => {
    applyPageLanguage(locale);
    const initialPrefs = settingsRef.current;
    if (initialPrefs) {
      applyThemeAndAccent(initialPrefs.theme, initialPrefs.accentColor);
    }
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const onChange = () => {
      if (settingsRef.current?.theme === 'system') {
        applyThemeAndAccent('system', settingsRef.current.accentColor);
      }
    };
    mq?.addEventListener?.('change', onChange);
    return () => mq?.removeEventListener?.('change', onChange);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load Public Business & Pricing Catalogue on Boot
  const loadPublicConfig = useCallback(async () => {
    try {
      const res = await fetch('/api/public/services');
      if (!res.ok) return;
      const d = (await res.json()) as {
        company?: {
          companyName: string;
          tagline: string;
          phone: string;
          email: string;
          address: string;
          workingHours: string;
          disclaimer: string;
          updatedByUid?: string;
        } | null;
        pricing?: Array<{ serviceName: string; basePriceInr?: number | null; unitLabel?: string; notes?: string | null }>;
      };
      const ratesMap: Record<string, string | number> = { ...DEFAULT_BUSINESS_RATES };
      if (Array.isArray(d.pricing) && d.pricing.length > 0) {
        d.pricing.forEach((p) => {
          ratesMap[p.serviceName] = p.basePriceInr
            ? `INR ${p.basePriceInr} (${p.unitLabel || 'unit'})`
            : p.notes || `Quoted ${p.unitLabel || 'after site inspection'}`;
        });
      }
      if (d.company) {
        setBusinessSettings({
          companyName: d.company.companyName,
          tagline: d.company.tagline,
          phone: d.company.phone,
          email: d.company.email,
          address: d.company.address,
          workingHours: d.company.workingHours,
          disclaimer: d.company.disclaimer,
          serviceRates: ratesMap,
          updatedBy: d.company.updatedByUid || 'admin',
        });
      }
    } catch {
      // Keep defaults when offline
    }
  }, []);

  const refreshCms = useCallback(async () => {
    try {
      const qs = cmsPreviewMode === 'draft' && isAdmin ? '?preview=draft' : '';
      const res = await fetch(`/api/cms/public${qs}`, { credentials: 'include' });
      if (!res.ok) return;
      const d = (await res.json()) as {
        siteConfig?: CmsSiteConfig;
        sections?: CmsSectionItem[];
      };
      if (d.siteConfig) {
        setCmsConfig({ ...DEFAULT_CMS_CONFIG, ...d.siteConfig });
        applyThemeAndAccent(settingsRef.current?.theme || 'light', settingsRef.current?.accentColor || d.siteConfig.primaryAccent);
      }
      if (Array.isArray(d.sections)) {
        setCmsSections(d.sections);
      }
    } catch {
      // keep fallback CMS state cleanly
    }
  }, [cmsPreviewMode, isAdmin]);

  useEffect(() => {
    void loadPublicConfig();
    void refreshCms();
  }, [loadPublicConfig, refreshCms]);

  // Dual Session Hydration Gate: Cookie Session + Firebase Google Auth
  useEffect(() => {
    let active = true;
    const bootstrapCookieSession = async () => {
      try {
        const res = await fetch('/api/auth/session', { credentials: 'include' });
        if (res.ok && active) {
          const data = (await res.json()) as SqlSessionResponse;
          if (data.authenticated && data.user) {
            applyHydratedSession(data);
          }
        }
      } catch {
        // Ignore offline/unauthenticated
      }
    };

    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!active) return;
      if (fbUser) {
        try {
          const idToken = await fbUser.getIdToken();
          const data = await apiFetch<SqlSessionResponse>('/api/auth/google', {
            method: 'POST',
            body: JSON.stringify({ idToken }),
          });
          if (active && data.user) {
            applyHydratedSession(data, fbUser.photoURL);
          }
        } catch (err) {
          console.warn('Google session sync error:', err);
        } finally {
          if (active) setAuthReady(true);
        }
      } else {
        await bootstrapCookieSession();
        if (active) {
          setSettingsLoaded((prev) => prev || true);
          setAuthReady(true);
        }
      }
    });

    return () => {
      active = false;
      unsub();
    };
  }, [applyHydratedSession]);

  // Notifications Fetcher + Actions
  const refreshNotifications = useCallback(async () => {
    if (!user) {
      setNotifications([]);
      return;
    }
    try {
      const data = await apiFetch<{
        notifications: Array<{
          id: number | string;
          recipientUid: string;
          dedupeKey?: string | null;
          type: string;
          title: string;
          message: string;
          link?: string | null;
          read: boolean;
          createdAt?: string;
        }>;
      }>('/api/notifications');

      setNotifications(
        data.notifications.map((n) => ({
          id: String(n.id),
          recipientUid: n.recipientUid,
          dedupeKey: n.dedupeKey || undefined,
          type: (n.type as NotificationType) || 'system',
          title: n.title,
          message: n.message,
          link: n.link || '/portal',
          read: n.read,
          createdAt: n.createdAt,
        }))
      );
    } catch {
      // Keep current notifications on transient network error
    }
  }, [user]);

  const markNotificationRead = useCallback(async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    await apiFetch(`/api/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' }).catch(() => undefined);
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    await apiFetch('/api/notifications/read-all', { method: 'POST' }).catch(() => undefined);
  }, []);

  const deleteNotification = useCallback(async (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    await apiFetch(`/api/notifications/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => undefined);
  }, []);

  // Real-Time SSE Stream + Polling Fallback (Section 13)
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid) {
      setRealtimeConnected(false);
      setNotifications([]);
      return;
    }

    void refreshNotifications();

    let closed = false;
    let es: EventSource | null = null;
    let pollTimer: number | null = null;
    let latestSeq = 0;

    const handleIncomingEvent = (eventType: string, rawPayload: Record<string, unknown>) => {
      window.dispatchEvent(new CustomEvent('sr:realtime', { detail: { type: eventType, payload: rawPayload } }));
      if (eventType === 'notification:new') {
        void refreshNotifications();
        const s = settingsRef.current;
        if (s?.notificationsEnabled !== false) {
          const title = String(rawPayload.title || 'S.R. Associates');
          const msg = String(rawPayload.message || '');
          // Background updates appear quietly in the Notification Bell without popup spam
          if (s?.soundEnabled) playNotificationTone(s.soundVolume ?? 65);
          if (
            s?.pushEnabled &&
            typeof Notification !== 'undefined' &&
            Notification.permission === 'granted'
          ) {
            try {
              new Notification(title, { body: msg, icon: '/pwa-192x192.png' });
            } catch {
              // ignore browser restriction
            }
          }
        }
      }
    };

    const startPollingFallback = () => {
      if (pollTimer !== null || closed) return;
      pollTimer = window.setInterval(async () => {
        try {
          const res = await apiFetch<{
            events: Array<{ seq: number; type: string; payload: Record<string, unknown> }>;
            latestSeq: number;
          }>(`/api/realtime/events?since=${latestSeq}`);
          latestSeq = Math.max(latestSeq, res.latestSeq || 0);
          res.events.forEach((ev) => handleIncomingEvent(ev.type, ev.payload));
        } catch {
          // silent retry
        }
      }, 15_000);
    };

    const connectSse = async () => {
      try {
        const { ticket } = await apiFetch<{ ticket: string }>('/api/realtime/ticket');
        if (closed) return;
        es = new EventSource(`/api/realtime/stream?ticket=${encodeURIComponent(ticket)}`, {
          withCredentials: true,
        });

        es.addEventListener('connected', (e) => {
          setRealtimeConnected(true);
          try {
            const d = JSON.parse((e as MessageEvent).data) as { seq?: number };
            if (typeof d.seq === 'number') latestSeq = Math.max(latestSeq, d.seq);
          } catch {
            // ignore
          }
        });

        const trackedEvents = [
          'notification:new',
          'request:created',
          'request:updated',
          'project:created',
          'project:updated',
          'project:milestone',
          'project:update',
          'quotation:created',
          'quotation:updated',
          'schedule:created',
          'schedule:updated',
          'document:uploaded',
          'gis:uploaded',
          'gis:verified',
          'cms:updated',
          'system:reset',
        ];
        trackedEvents.forEach((evt) => {
          es?.addEventListener(evt, (e) => {
            try {
              const parsed = JSON.parse((e as MessageEvent).data) as {
                seq?: number;
                payload?: Record<string, unknown>;
              };
              if (typeof parsed.seq === 'number') latestSeq = Math.max(latestSeq, parsed.seq);
              handleIncomingEvent(evt, parsed.payload || {});
              if (evt === 'cms:updated') {
                void refreshCms();
              }
            } catch {
              handleIncomingEvent(evt, {});
            }
          });
        });

        es.onerror = () => {
          setRealtimeConnected(false);
          es?.close();
          es = null;
          startPollingFallback();
        };
      } catch {
        setRealtimeConnected(false);
        startPollingFallback();
      }
    };

    void connectSse();

    return () => {
      closed = true;
      setRealtimeConnected(false);
      es?.close();
      if (pollTimer !== null) window.clearInterval(pollTimer);
    };
  }, [authReady, uid, refreshNotifications, pushToast]);

  // Auth Methods
  const signInWithGoogle = useCallback(async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const idToken = await cred.user.getIdToken();
      const data = await apiFetch<SqlSessionResponse>('/api/auth/google', {
        method: 'POST',
        body: JSON.stringify({ idToken }),
      });
      applyHydratedSession(data, cred.user.photoURL);
      setAuthModalOpen(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled.';
      pushToast(msg.includes('popup-closed') ? 'Sign-in popup closed.' : msg, 'error');
    }
  }, [applyHydratedSession, pushToast]);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      try {
        const data = await apiFetch<SqlSessionResponse>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        applyHydratedSession(data);
        setAuthModalOpen(false);
        return true;
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Invalid email or password.', 'error');
        return false;
      }
    },
    [applyHydratedSession, pushToast]
  );

  const signUpWithEmail = useCallback(
    async (payload: {
      email: string;
      password: string;
      displayName: string;
      phone?: string;
    }): Promise<boolean> => {
      try {
        const data = await apiFetch<SqlSessionResponse>('/api/auth/signup', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        applyHydratedSession(data);
        setAuthModalOpen(false);
        pushToast('Account created & signed in!', 'success');
        return true;
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Signup failed.', 'error');
        return false;
      }
    },
    [applyHydratedSession, pushToast]
  );

  const signInAdmin = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      try {
        const data = await apiFetch<SqlSessionResponse>('/api/auth/admin-login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        applyHydratedSession(data);
        setAuthModalOpen(false);
        pushToast('Admin Console session active.', 'success');
        return true;
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Admin login failed.', 'error');
        return false;
      }
    },
    [applyHydratedSession, pushToast]
  );

  const claimFirstAdmin = useCallback(
    async (payload: { email: string; password: string; displayName?: string }): Promise<boolean> => {
      try {
        const data = await apiFetch<SqlSessionResponse>('/api/auth/admin-claim', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        applyHydratedSession(data);
        setAuthModalOpen(false);
        pushToast('Administrator account configured & signed in!', 'success');
        return true;
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Administrator setup failed.', 'error');
        return false;
      }
    },
    [applyHydratedSession, pushToast]
  );

  const forgotPassword = useCallback(async (email: string): Promise<string> => {
    const res = await apiFetch<{ message: string }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
    return res.message;
  }, []);

  const resetPassword = useCallback(
    async (payload: { email: string; token: string; newPassword: string }): Promise<boolean> => {
      try {
        const res = await apiFetch<{ message: string }>('/api/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        pushToast(res.message || 'Password updated. Please sign in.', 'success');
        return true;
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Could not reset password.', 'error');
        return false;
      }
    },
    [pushToast]
  );

  const setAccountPassword = useCallback(
    async (newPassword: string): Promise<boolean> => {
      try {
        await apiFetch('/api/auth/set-password', {
          method: 'POST',
          body: JSON.stringify({ newPassword }),
        });
        setProfile((prev) => (prev ? { ...prev, hasPassword: true } : prev));
        pushToast('Account password configured permanently.', 'success');
        return true;
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Failed to save password.', 'error');
        return false;
      }
    },
    [pushToast]
  );

  const reauthSuperAdmin = useCallback(async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    try {
      await reauthenticateWithPopup(auth.currentUser, googleProvider);
      pushToast('Identity verified securely.', 'success');
      return true;
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Re-authentication failed.', 'error');
      return false;
    }
  }, [pushToast]);

  const signOutUser = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
      await signOut(auth).catch(() => undefined);
      // Clear active UI session state ONLY — database preferences remain preserved
      setUser(null);
      setProfile(null);
      setIsAdmin(false);
      setIsSuperAdmin(false);
      const guestPrefs = loadGuestPreferences();
      setUserSettings(guestPrefs);
      setNotifications([]);
      applyThemeAndAccent(guestPrefs.theme, guestPrefs.accentColor);
      pushToast('Signed out safely.', 'info');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not sign out.', 'error');
    }
  }, [pushToast]);

  // Permanent Settings Save (PostgreSQL for signed-in users, localStorage for guests)
  const saveUserSettings = useCallback(
    async (
      patch: Partial<Omit<UserSettings, 'uid' | 'updatedAt'>>,
      options?: { silent?: boolean; message?: string }
    ): Promise<boolean> => {
      const silent = Boolean(options?.silent);
      if (!user) {
        const nextGuest: UserSettings = {
          ...(settingsRef.current || loadGuestPreferences()),
          ...patch,
          uid: 'guest',
        };
        try {
          localStorage.setItem(GUEST_PREFS_KEY, JSON.stringify(nextGuest));
          localStorage.setItem('sr_locale', nextGuest.language);
        } catch {
          // ignore storage quota errors
        }
        setUserSettings(nextGuest);
        setLocaleState(nextGuest.language);
        applyPageLanguage(nextGuest.language);
        applyThemeAndAccent(nextGuest.theme, nextGuest.accentColor);
        if (!silent) {
          pushToast(
            options?.message || 'System preferences saved on this device.',
            'success'
          );
        }
        return true;
      }
      setSettingsSaving(true);
      try {
        const res = await apiFetch<{ ok: boolean; preferences: SqlPreferencesPayload }>(
          '/api/profile/preferences',
          {
            method: 'PATCH',
            body: JSON.stringify(patch),
          }
        );
        const mapped = mapSqlPreferences(user.uid, res.preferences);
        setUserSettings(mapped);
        setLocaleState(mapped.language);
        applyPageLanguage(mapped.language);
        applyThemeAndAccent(mapped.theme, mapped.accentColor);
        try {
          localStorage.setItem('sr_locale', mapped.language);
        } catch {
          // ignore
        }
        if (!silent) {
          pushToast(
            options?.message || 'Preferences saved to your account.',
            'success'
          );
        }
        return true;
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Failed to save preferences.', 'error');
        return false;
      } finally {
        setSettingsSaving(false);
      }
    },
    [user, pushToast]
  );

  const saveProfile = useCallback(
    async (
      patch: Partial<Pick<UserProfile, 'displayName' | 'phone' | 'companyOrVillage' | 'address' | 'city'>>
    ): Promise<boolean> => {
      if (!user || !profile) return false;
      try {
        await apiFetch('/api/profile', {
          method: 'PATCH',
          body: JSON.stringify(patch),
        });
        setProfile({ ...profile, ...patch });
        setUser((prev) =>
          prev
            ? { ...prev, displayName: patch.displayName ?? prev.displayName }
            : prev
        );
        return true;
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Could not update profile.', 'error');
        return false;
      }
    },
    [user, profile, pushToast]
  );

  const saveBusinessSettings = useCallback(
    async (next: Omit<BusinessSettings, 'updatedBy' | 'updatedAt'>): Promise<boolean> => {
      if (!user || !isAdmin) {
        pushToast('Admin authorization required.', 'error');
        return false;
      }
      if (bizSavingRef.current) return false;
      bizSavingRef.current = true;
      try {
        await apiFetch('/api/admin/company', {
          method: 'PATCH',
          body: JSON.stringify({
            companyName: next.companyName,
            tagline: next.tagline,
            phone: next.phone,
            email: next.email,
            address: next.address,
            workingHours: next.workingHours,
            disclaimer: next.disclaimer,
          }),
        });
        setBusinessSettings({ ...next, updatedBy: user.uid });
        pushToast('Global company settings saved.', 'success');
        return true;
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Failed to save business settings.', 'error');
        return false;
      } finally {
        bizSavingRef.current = false;
      }
    },
    [user, isAdmin, pushToast]
  );

  const requestPushPermission = useCallback(async () => {
    if (typeof Notification === 'undefined') {
      pushToast('Browser notifications are not supported on this device.', 'error');
      return 'unsupported' as const;
    }
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') {
      pushToast('Notification permission was not granted.', 'info');
      return perm;
    }

    // Attempt real VAPID PushManager registration if configured
    try {
      const keyRes = await fetch('/api/push/public-key').then((r) =>
        r.json() as Promise<{ configured?: boolean; publicKey?: string | null }>
      );
      if (keyRes.configured && keyRes.publicKey && 'serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        const existingSub = await reg.pushManager.getSubscription();
        const sub =
          existingSub ||
          (await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(keyRes.publicKey) as unknown as BufferSource,
          }));
        const subJson = sub.toJSON();
        if (subJson.endpoint && subJson.keys?.p256dh && subJson.keys?.auth) {
          await apiFetch('/api/push/subscribe', {
            method: 'POST',
            body: JSON.stringify(subJson),
          });
        }
        pushToast('Background Web Push notifications enabled!', 'success');
      } else {
        pushToast(
          'In-app & browser alerts enabled (configure VAPID keys on server for closed-tab background push).',
          'success'
        );
      }
    } catch {
      pushToast('Browser alerts enabled.', 'success');
    }

    if (user) {
      await saveUserSettings({ pushEnabled: true });
    }
    return perm;
  }, [pushToast, saveUserSettings, user]);

  const currentTheme: ThemePreference = userSettings?.theme || 'light';

  const toggleTheme = useCallback(() => {
    const nextTheme: ThemePreference = currentTheme === 'dark' ? 'light' : 'dark';
    // Quick theme toggle updates immediately and silently without toast spam
    void saveUserSettings({ theme: nextTheme }, { silent: true });
  }, [currentTheme, saveUserSettings]);

  useEffect(() => {
    applyThemeAndAccent(userSettings?.theme || 'light', userSettings?.accentColor);
  }, [userSettings?.theme, userSettings?.accentColor]);

  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);

  const contextValue = useMemo<AppContextValue>(
    () => ({
      user,
      profile,
      authReady,
      isAdmin,
      isSuperAdmin,
      userSettings,
      settingsLoaded,
      settingsSaving,
      theme: currentTheme,
      toggleTheme,
      businessSettings,
      cmsConfig,
      cmsSections,
      cmsPreviewMode,
      setCmsPreviewMode,
      refreshCms,
      locale,
      setLocale,
      notifications,
      unreadCount,
      realtimeConnected,
      toasts,
      pushToast,
      dismissToast,
      authModalOpen,
      authModalMode,
      openAuthModal,
      closeAuthModal,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      signInAdmin,
      claimFirstAdmin,
      forgotPassword,
      resetPassword,
      setAccountPassword,
      reauthSuperAdmin,
      signOutUser,
      saveUserSettings,
      saveProfile,
      saveBusinessSettings,
      refreshNotifications,
      markNotificationRead,
      markAllNotificationsRead,
      deleteNotification,
      requestPushPermission,
    }),
    [
      user,
      profile,
      authReady,
      isAdmin,
      isSuperAdmin,
      userSettings,
      settingsLoaded,
      settingsSaving,
      currentTheme,
      toggleTheme,
      businessSettings,
      cmsConfig,
      cmsSections,
      cmsPreviewMode,
      refreshCms,
      locale,
      setLocale,
      notifications,
      unreadCount,
      realtimeConnected,
      toasts,
      pushToast,
      dismissToast,
      authModalOpen,
      authModalMode,
      openAuthModal,
      closeAuthModal,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      signInAdmin,
      claimFirstAdmin,
      forgotPassword,
      resetPassword,
      setAccountPassword,
      reauthSuperAdmin,
      signOutUser,
      saveUserSettings,
      saveProfile,
      saveBusinessSettings,
      refreshNotifications,
      markNotificationRead,
      markAllNotificationsRead,
      deleteNotification,
      requestPushPermission,
    ]
  );

  return <AppContext.Provider value={contextValue}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
