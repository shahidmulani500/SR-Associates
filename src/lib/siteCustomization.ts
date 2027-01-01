import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from './firebase';

export type GalleryFlowDirection = 'vertical' | 'horizontal';
export type GalleryMoveDirection = 'up' | 'down' | 'left' | 'right';
export type GallerySpeedPreset = 'very-slow' | 'slow' | 'normal' | 'fast' | 'custom';
export type GalleryLayoutStyle = 'flow-vertical' | 'flow-horizontal' | 'editorial-bento';
export type GalleryEntranceStyle = 'none' | 'fade-up' | 'scale-in' | 'slide-in';
export type LandResourceIconKey =
  | 'landmark'
  | 'map'
  | 'building'
  | 'scale'
  | 'compass'
  | 'satellite'
  | 'globe';

export interface GalleryThemePalette {
  background: string;
  headingColor: string;
  descriptionColor: string;
  cardBackground: string;
  cardBorder: string;
  captionColor: string;
  accentColor: string;
  iconColor: string;
}

export interface GalleryStudioSettings {
  visible: boolean;
  heading: string;
  subtitle: string;
  buttonText: string;
  showButton: boolean;
  showCategoryFilter: boolean;
  layoutStyle: GalleryLayoutStyle;
  columnsDesktop: 2 | 3 | 4;
  cardWidthPx: number;
  cardHeightPx: number;
  gapPx: number;
  borderRadiusPx: number;
  objectFit: 'cover' | 'contain';
  cardAlignment: 'start' | 'center';
  featuredScale: number; // 1.0 - 1.35
  paddingYpx: number;
  maxDisplayed: number;
  categoryLabels: Record<string, string>;
  categoryOrder: string[];
  // Animation controls
  animationDirection: GalleryFlowDirection;
  movementDirection: GalleryMoveDirection;
  speedPreset: GallerySpeedPreset;
  customDurationSec: number;
  transitionIntervalSec: number;
  displayDurationSec: number;
  pauseOnHover: boolean;
  autoPlay: boolean;
  continuousLoop: boolean;
  tiltIntensity: number; // 0 - 12 deg
  parallaxIntensity: number; // 0 - 100
  zoomIntensity: number; // 1.0 - 1.15
  entranceAnimation: GalleryEntranceStyle;
  scrollAnimationEnabled: boolean;
  // Independent theme customization
  overlayOpacity: number; // 0 - 0.9
  hoverShadowIntensity: number; // 0 - 1
  lightTheme: GalleryThemePalette;
  darkTheme: GalleryThemePalette;
}

export interface FieldworkStudioSettings {
  heading: string;
  description: string;
  layoutMode: 'editorial' | 'grid';
  columnsDesktop: 2 | 3 | 4;
  gapPx: number;
  borderRadiusPx: number;
  aspectRatio: 'auto' | '4/3' | '16/10' | '16/9' | '1/1' | '3/2' | '3/4' | '21/9';
  objectFit: 'cover' | 'contain';
  captionPosition?: 'overlay' | 'below';
  showLocations: boolean;
  showCaptions: boolean;
}

export interface HomepageMotionSettings {
  galleryAnimSpeed: number; // multiplier 0.4 - 2.0
  imageFlowSpeed: number; // multiplier 0.4 - 2.0
  scrollRevealIntensity: number; // 0 - 100
  scrollRevealDurationMs: number; // 180 - 1200
  parallaxIntensity: number; // 0 - 100
}

export interface LandResourceRecord {
  id: string;
  name: string;
  url: string;
  type: 'Government Portal' | 'Private Service';
  description: string;
  availabilityNote?: string;
  iconKey: LandResourceIconKey;
  sortOrder: number;
  published: boolean;
}

export interface CuratedPhoto {
  id: string;
  url: string;
  title: string;
  category: string;
  location: string;
  caption: string;
  featured?: boolean;
  equipment?: string;
}

/**
 * Authentic high-resolution surveying photographs attached by S.R. Associates
 * (stored under /public/assets/aistudio/, served statically without bloating JS bundles).
 */
export const CURATED_SURVEY_PHOTOS: CuratedPhoto[] = [
  {
    id: 'curated-bridge-ts',
    url: '/assets/aistudio/image_3_bf13371a.webp',
    title: 'Precision Land Survey',
    category: 'Total Station Survey',
    location: 'Infrastructure Corridor, Maharashtra',
    caption: 'Robotic total station control network overlooking major cable-stayed bridge infrastructure at dusk.',
    featured: true,
    equipment: 'Leica Robotic Total Station',
  },
  {
    id: 'curated-highway-ts',
    url: '/assets/aistudio/image_1_b74693bf.webp',
    title: 'Total Station Fieldwork',
    category: 'Total Station Survey',
    location: 'Highway Interchange Traverse',
    caption: 'High-accuracy angular and EDM traverse across a multi-level highway interchange.',
    equipment: 'Total Station & Prism',
  },
  {
    id: 'curated-gnss-rover',
    url: '/assets/aistudio/image_2_ecc54d24.webp',
    title: 'GPS Survey Operations',
    category: 'DGPS/GNSS Survey',
    location: 'Commercial Development Site',
    caption: 'Real-time kinematic GNSS rover positioning for large-area industrial park and earthwork mapping.',
    equipment: 'Trimble GNSS Rover',
  },
  {
    id: 'curated-boundary-stake',
    url: '/assets/aistudio/image_4_d51e60df.webp',
    title: 'Boundary Measurement',
    category: 'Land Survey',
    location: 'Commercial Plot Demarcation',
    caption: 'Precision property monument verification, corner pegging, and legal perimeter staking.',
    equipment: 'Total Station & Range Pole',
  },
  {
    id: 'curated-site-grading',
    url: '/assets/aistudio/image_5_e111a734.webp',
    title: 'Site Inspection & Layout',
    category: 'Field Operations',
    location: 'Civil Grading Zone',
    caption: 'Engineering verification of cut-and-fill grading elevations, drainage slopes, and layout staking.',
    equipment: 'Total Station & Field Tablet',
  },
  {
    id: 'curated-viaduct-align',
    url: '/assets/aistudio/image_7_10bf0044.webp',
    title: 'Viaduct Prism Alignment',
    category: 'Topographical Survey',
    location: 'Elevated Viaduct Deck',
    caption: 'Structural control traverse and prism alignment checks along active elevated viaduct infrastructure.',
    equipment: 'Dual Survey Team & Prism',
  },
  {
    id: 'curated-leica-unit',
    url: '/assets/aistudio/image_6_9dac4462.webp',
    title: 'Leica Total Station',
    category: 'Equipment',
    location: 'Calibrated Field Instrument',
    caption: 'High-precision electronic distance and angular measurement unit for topographic and structural surveys.',
    equipment: 'Leica Total Station',
  },
  {
    id: 'curated-trimble-unit',
    url: '/assets/aistudio/image_9_305cc216.webp',
    title: 'Trimble GPS / GNSS System',
    category: 'Equipment',
    location: 'Satellite Positioning Kit',
    caption: 'Multi-constellation RTK GNSS receiver and rugged controller for rapid geodetic control surveys.',
    equipment: 'Trimble R10 GNSS & Controller',
  },
  {
    id: 'curated-sokkia-level',
    url: '/assets/aistudio/image_8_aa8f9d34.webp',
    title: 'SOKKIA Auto Level',
    category: 'Equipment',
    location: 'Optical Levelling Kit',
    caption: 'Dependable automatic optical compensator level for benchmark transfer, slab checks, and grading.',
    equipment: 'SOKKIA B20 Auto Level',
  },
];

export const DEFAULT_GALLERY_CATEGORIES = [
  'Total Station Survey',
  'DGPS/GNSS Survey',
  'Land Survey',
  'Topographical Survey',
  'Field Operations',
  'Equipment',
];

export const DEFAULT_GALLERY_STUDIO_SETTINGS: GalleryStudioSettings = {
  visible: true,
  heading: 'Precision Beyond Boundaries',
  subtitle: 'Explore our surveying expertise, advanced instruments, and real-world projects through every perspective.',
  buttonText: 'View Full Gallery',
  showButton: true,
  showCategoryFilter: true,
  layoutStyle: 'flow-horizontal',
  columnsDesktop: 3,
  cardWidthPx: 360,
  cardHeightPx: 270,
  gapPx: 20,
  borderRadiusPx: 18,
  objectFit: 'contain',
  cardAlignment: 'center',
  featuredScale: 1.08,
  paddingYpx: 84,
  maxDisplayed: 12,
  categoryLabels: Object.fromEntries(DEFAULT_GALLERY_CATEGORIES.map((c) => [c, c])),
  categoryOrder: [...DEFAULT_GALLERY_CATEGORIES],
  animationDirection: 'horizontal',
  movementDirection: 'left',
  speedPreset: 'normal',
  customDurationSec: 36,
  transitionIntervalSec: 4,
  displayDurationSec: 5,
  pauseOnHover: true,
  autoPlay: true,
  continuousLoop: true,
  tiltIntensity: 5,
  parallaxIntensity: 35,
  zoomIntensity: 1.04,
  entranceAnimation: 'fade-up',
  scrollAnimationEnabled: true,
  overlayOpacity: 0.78,
  hoverShadowIntensity: 0.45,
  lightTheme: {
    background: '#F7F3EC',
    headingColor: '#181411',
    descriptionColor: '#5B4B3D',
    cardBackground: '#FFFFFF',
    cardBorder: '#E5D5C1',
    captionColor: '#5B4B3D',
    accentColor: '#8C6521',
    iconColor: '#181411',
  },
  darkTheme: {
    background: '#060A11',
    headingColor: '#F8FAFC',
    descriptionColor: '#94A3B8',
    cardBackground: '#0E1522',
    cardBorder: '#1E293B',
    captionColor: '#CBD5E1',
    accentColor: '#38BDF8',
    iconColor: '#E2E8F0',
  },
};

export const DEFAULT_FIELDWORK_STUDIO_SETTINGS: FieldworkStudioSettings = {
  heading: 'Real Work. Real Precision.',
  description: 'Discover our actual surveying operations, field expertise, and professional equipment in action.',
  layoutMode: 'editorial',
  columnsDesktop: 3,
  gapPx: 20,
  borderRadiusPx: 18,
  aspectRatio: '4/3',
  objectFit: 'contain',
  captionPosition: 'below',
  showLocations: true,
  showCaptions: true,
};

export const DEFAULT_HOMEPAGE_MOTION_SETTINGS: HomepageMotionSettings = {
  galleryAnimSpeed: 1.0,
  imageFlowSpeed: 1.0,
  scrollRevealIntensity: 50,
  scrollRevealDurationMs: 480,
  parallaxIntensity: 35,
};

export const DEFAULT_LAND_RESOURCES: LandResourceRecord[] = [
  {
    id: 'bhumi-abhilekh',
    name: 'Maharashtra Bhumi Abhilekh',
    url: 'https://bhumiabhilekh.maharashtra.gov.in/Services/View712',
    type: 'Government Portal',
    description: 'Access Maharashtra land-record services, including relevant 7/12 information where supported by the state portal.',
    availabilityNote: 'Official state portals may load slowly or time out outside India. Open directly in your browser.',
    iconKey: 'landmark',
    sortOrder: 1,
    published: true,
  },
  {
    id: 'landreport',
    name: 'LandReport',
    url: 'https://app.landreport.in/',
    type: 'Private Service',
    description: 'Explore available land-report and survey-information services offered by an independent third-party platform.',
    iconKey: 'map',
    sortOrder: 2,
    published: true,
  },
  {
    id: 'mahabhumi',
    name: 'Maharashtra Mahabhumi Portal',
    url: 'https://mahabhumi.gov.in/',
    type: 'Government Portal',
    description: 'Maharashtra land administration and related online public services.',
    iconKey: 'building',
    sortOrder: 3,
    published: true,
  },
  {
    id: 'dolr',
    name: 'Digital India Land Records Modernization Programme',
    url: 'https://dolr.gov.in/',
    type: 'Government Portal',
    description: 'Government information about land-record modernization and related initiatives.',
    iconKey: 'scale',
    sortOrder: 4,
    published: true,
  },
  {
    id: 'survey-of-india',
    name: 'Survey of India',
    url: 'https://surveyofindia.gov.in/',
    type: 'Government Portal',
    description: 'National mapping, geospatial information, and surveying resources.',
    iconKey: 'compass',
    sortOrder: 5,
    published: true,
  },
  {
    id: 'bhuvan',
    name: 'Bhuvan – ISRO',
    url: 'https://bhuvan.nrsc.gov.in/',
    type: 'Government Portal',
    description: 'Explore satellite imagery and geospatial information services.',
    iconKey: 'satellite',
    sortOrder: 6,
    published: true,
  },
  {
    id: 'india-geoportal',
    name: 'India Geoportal',
    url: 'https://indianmapportal.gov.in/',
    type: 'Government Portal',
    description: 'Explore available national geospatial mapping resources.',
    availabilityNote: 'This external portal did not respond during our latest check and may be temporarily offline.',
    iconKey: 'globe',
    sortOrder: 7,
    published: true,
  },
];

export function resolveFlowDurationSec(settings: GalleryStudioSettings, speedMultiplier = 1): number {
  const base =
    settings.speedPreset === 'very-slow'
      ? 68
      : settings.speedPreset === 'slow'
      ? 48
      : settings.speedPreset === 'normal'
      ? 34
      : settings.speedPreset === 'fast'
      ? 18
      : Math.max(8, Math.min(120, Number(settings.customDurationSec) || 34));
  const safeMult = Math.max(0.35, Math.min(2.5, speedMultiplier || 1));
  return Number((base / safeMult).toFixed(2));
}

const CACHE_TTL_MS = 60_000;
const LS_PREFIX = 'sr_custom_';

type SettingKey = 'gallery_config' | 'fieldwork_config' | 'homepage_motion';

interface CacheEntry<T> {
  value: T;
  fetchedAt: number;
}

const memCache = new Map<string, CacheEntry<unknown>>();
const inFlight = new Map<string, Promise<unknown>>();
let resourcesCache: CacheEntry<LandResourceRecord[]> | null = null;
let resourcesInFlight: Promise<LandResourceRecord[]> | null = null;

function notifyCustomizationUpdate(key: string) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sr:customization', { detail: { key } }));
  }
}

function readLs<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(LS_PREFIX + key);
    if (!raw) return fallback;
    return deepMerge(fallback, JSON.parse(raw) as Partial<T>);
  } catch {
    return fallback;
  }
}

function writeLs<T>(key: string, value: T) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LS_PREFIX + key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

function deepMerge<T>(base: T, override: Partial<T> | null | undefined): T {
  if (!override || typeof override !== 'object') return base;
  const out = { ...base } as Record<string, unknown>;
  for (const [k, v] of Object.entries(override as Record<string, unknown>)) {
    if (v === undefined) continue;
    const baseVal = (base as Record<string, unknown>)[k];
    if (
      v &&
      typeof v === 'object' &&
      !Array.isArray(v) &&
      baseVal &&
      typeof baseVal === 'object' &&
      !Array.isArray(baseVal)
    ) {
      out[k] = deepMerge(baseVal as Record<string, unknown>, v as Record<string, unknown>);
    } else {
      out[k] = v;
    }
  }
  return out as T;
}

async function fetchSettingDoc<T>(key: SettingKey, defaults: T, force = false): Promise<T> {
  const now = Date.now();
  const cached = memCache.get(key) as CacheEntry<T> | undefined;
  if (!force && cached && now - cached.fetchedAt < CACHE_TTL_MS) {
    return cached.value;
  }
  const existing = inFlight.get(key) as Promise<T> | undefined;
  if (!force && existing) return existing;

  const task = (async () => {
    const localSeed = readLs<T>(key, defaults);
    try {
      const snap = await getDoc(doc(db, 'siteSettings', key));
      if (snap.exists()) {
        const raw = snap.data()?.configJson;
        if (typeof raw === 'string') {
          const parsed = JSON.parse(raw) as Partial<T>;
          const merged = deepMerge(defaults, parsed);
          memCache.set(key, { value: merged, fetchedAt: Date.now() });
          writeLs(key, merged);
          return merged;
        }
      }
    } catch {
      // fall back to local cache / defaults cleanly
    }
    memCache.set(key, { value: localSeed, fetchedAt: Date.now() });
    return localSeed;
  })();

  inFlight.set(key, task);
  try {
    return await task;
  } finally {
    inFlight.delete(key);
  }
}

async function saveSettingDoc<T>(key: SettingKey, value: T): Promise<{ savedToCloud: boolean }> {
  writeLs(key, value);
  memCache.set(key, { value, fetchedAt: Date.now() });
  notifyCustomizationUpdate(key);

  const json = JSON.stringify(value);
  if (json.length > 245_000) {
    throw new Error('Settings payload is too large. Shorten custom text fields or use Storage URLs and try again.');
  }
  try {
    await auth.authStateReady();
    const user = auth.currentUser;
    if (!user) return { savedToCloud: false };
    const ref = doc(db, 'siteSettings', key);
    const snap = await getDoc(ref);
    const nextVersion = snap.exists() ? Number(snap.data()?.version || 0) + 1 : 1;
    if (snap.exists()) {
      await updateDoc(ref, {
        configJson: json,
        version: nextVersion,
        updatedByUid: user.uid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        settingId: key,
        configJson: json,
        version: nextVersion,
        updatedByUid: user.uid,
        updatedAt: serverTimestamp(),
      });
    }
    return { savedToCloud: true };
  } catch {
    return { savedToCloud: false };
  }
}

export const getGallerySettingsSync = (): GalleryStudioSettings =>
  (memCache.get('gallery_config')?.value as GalleryStudioSettings) ||
  readLs('gallery_config', DEFAULT_GALLERY_STUDIO_SETTINGS);

export const getFieldworkSettingsSync = (): FieldworkStudioSettings =>
  (memCache.get('fieldwork_config')?.value as FieldworkStudioSettings) ||
  readLs('fieldwork_config', DEFAULT_FIELDWORK_STUDIO_SETTINGS);

export const getHomepageMotionSync = (): HomepageMotionSettings =>
  (memCache.get('homepage_motion')?.value as HomepageMotionSettings) ||
  readLs('homepage_motion', DEFAULT_HOMEPAGE_MOTION_SETTINGS);

export const fetchGallerySettings = (force = false) =>
  fetchSettingDoc('gallery_config', DEFAULT_GALLERY_STUDIO_SETTINGS, force);
export const saveGallerySettings = (val: GalleryStudioSettings) =>
  saveSettingDoc('gallery_config', val);

export const fetchFieldworkSettings = (force = false) =>
  fetchSettingDoc('fieldwork_config', DEFAULT_FIELDWORK_STUDIO_SETTINGS, force);
export const saveFieldworkSettings = (val: FieldworkStudioSettings) =>
  saveSettingDoc('fieldwork_config', val);

export const fetchHomepageMotionSettings = (force = false) =>
  fetchSettingDoc('homepage_motion', DEFAULT_HOMEPAGE_MOTION_SETTINGS, force);
export const saveHomepageMotionSettings = (val: HomepageMotionSettings) =>
  saveSettingDoc('homepage_motion', val);

export function applyHomepageMotionCssVars(motion: HomepageMotionSettings) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.style.setProperty('--sr-reveal-duration', `${Math.max(180, Math.min(1200, motion.scrollRevealDurationMs))}ms`);
  root.style.setProperty('--sr-reveal-distance', `${Math.round((Math.max(0, Math.min(100, motion.scrollRevealIntensity)) / 100) * 34)}px`);
  root.style.setProperty('--sr-parallax-factor', String(Math.max(0, Math.min(100, motion.parallaxIntensity)) / 100));
}

export function subscribeCustomizationUpdates(listener: (key: string) => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const handler = (e: Event) => {
    const custom = e as CustomEvent<{ key?: string }>;
    listener(custom.detail?.key || 'all');
  };
  window.addEventListener('sr:customization', handler);
  return () => window.removeEventListener('sr:customization', handler);
}

// ---------------------------------------------------------------------------
// Land Survey Resources & External Links (Firestore `land_resources` + defaults)
// ---------------------------------------------------------------------------

export async function fetchLandResources(includeUnpublished = false, force = false): Promise<LandResourceRecord[]> {
  const now = Date.now();
  if (!includeUnpublished && !force && resourcesCache && now - resourcesCache.fetchedAt < CACHE_TTL_MS) {
    return resourcesCache.value;
  }
  if (!includeUnpublished && !force && resourcesInFlight) return resourcesInFlight;

  const task = (async () => {
    try {
      const q = includeUnpublished
        ? query(collection(db, 'land_resources'), limit(60))
        : query(collection(db, 'land_resources'), where('published', '==', true), limit(60));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const list: LandResourceRecord[] = [];
        snap.forEach((d) => {
          const data = d.data();
          if (typeof data.url !== 'string' || !data.url) return;
          list.push({
            id: d.id,
            name: String(data.name || 'Resource'),
            url: String(data.url),
            type: data.type === 'Private Service' ? 'Private Service' : 'Government Portal',
            description: String(data.description || ''),
            availabilityNote: data.availabilityNote ? String(data.availabilityNote) : undefined,
            iconKey: (data.iconKey as LandResourceIconKey) || 'globe',
            sortOrder: Number(data.sortOrder ?? 100),
            published: Boolean(data.published),
          });
        });
        list.sort((a, b) => a.sortOrder - b.sortOrder);
        if (!includeUnpublished) {
          resourcesCache = { value: list, fetchedAt: Date.now() };
          writeLs('land_resources', list);
        }
        return list;
      }
    } catch {
      // fall through to local/default seed
    }
    const local = readLs<LandResourceRecord[]>('land_resources', DEFAULT_LAND_RESOURCES);
    const filtered = includeUnpublished ? local : local.filter((r) => r.published);
    if (!includeUnpublished) {
      resourcesCache = { value: filtered, fetchedAt: Date.now() };
    }
    return filtered;
  })();

  if (!includeUnpublished) {
    resourcesInFlight = task;
  }
  try {
    return await task;
  } finally {
    if (!includeUnpublished) resourcesInFlight = null;
  }
}

export async function saveLandResource(item: LandResourceRecord): Promise<{ savedToCloud: boolean }> {
  const safeId = item.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80) || `res_${Date.now()}`;
  const current = readLs<LandResourceRecord[]>('land_resources', DEFAULT_LAND_RESOURCES);
  const idx = current.findIndex((r) => r.id === safeId);
  const next = idx >= 0 ? current.map((r) => (r.id === safeId ? { ...item, id: safeId } : r)) : [...current, { ...item, id: safeId }];
  next.sort((a, b) => a.sortOrder - b.sortOrder);
  writeLs('land_resources', next);
  resourcesCache = null;
  notifyCustomizationUpdate('land_resources');

  try {
    await auth.authStateReady();
    const user = auth.currentUser;
    if (!user) return { savedToCloud: false };
    const ref = doc(db, 'land_resources', safeId);
    const snap = await getDoc(ref);
    const payload = {
      name: item.name.trim().slice(0, 160),
      url: item.url.trim().slice(0, 1000),
      type: item.type,
      description: item.description.trim().slice(0, 600),
      ...(item.availabilityNote ? { availabilityNote: item.availabilityNote.trim().slice(0, 400) } : {}),
      iconKey: item.iconKey,
      sortOrder: Math.max(0, Math.min(100_000, Math.round(item.sortOrder))),
      published: Boolean(item.published),
      updatedByUid: user.uid,
      updatedAt: serverTimestamp(),
    };
    if (snap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    }
    return { savedToCloud: true };
  } catch {
    return { savedToCloud: false };
  }
}

export async function deleteLandResource(id: string): Promise<void> {
  const current = readLs<LandResourceRecord[]>('land_resources', DEFAULT_LAND_RESOURCES);
  writeLs('land_resources', current.filter((r) => r.id !== id));
  resourcesCache = null;
  notifyCustomizationUpdate('land_resources');
  try {
    await deleteDoc(doc(db, 'land_resources', id));
  } catch {
    // ignore if local seed only
  }
}
