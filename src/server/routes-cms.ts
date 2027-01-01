import crypto from 'node:crypto';
import express, { type Express, type Request, type RequestHandler, type Response } from 'express';
import { asc, desc, eq, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  adminActionLogs,
  cmsRevisions,
  cmsSections,
  cmsSiteConfig,
  equipmentModels,
  galleryCategories,
  galleryImages,
  processSteps,
  surveyDocumentAnalyses,
} from '../db/schema.ts';
import {
  ADMIN_ROLES,
  requireRole,
  resolveUserFromRequest,
  type SessionRequest,
} from './security.ts';
import { emitRealtimeEvent } from './realtime.ts';
import { getSharedGeminiClient } from './surveygpt.ts';

export interface CmsSiteConfigPayload {
  heroEyebrow: string;
  heroHeadline: string;
  heroSubheadline: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  heroMetaNote: string;
  heroImage: string;
  heroSecondaryImage: string;
  galleryTitle: string;
  gallerySubtitle: string;
  processTitle: string;
  processSubtitle: string;
  gisTitle: string;
  gisSubtitle: string;
  surveyGptTitle: string;
  surveyGptEnabled: boolean;
  primaryAccent: string;
  secondaryAccent: string;
  whatsappVisible: boolean;
  whatsappNumber: string;
  whatsappLabel: string;
  whatsappPrefill: string;
  navVisibility: Record<string, boolean>;
  navLabels: Record<string, string>;
  equipmentShowcase?: unknown;
}

export const DEFAULT_CMS_SITE_CONFIG: CmsSiteConfigPayload = {
  heroEyebrow: 'GANESH PETH, PUNE · MAHARASHTRA · PRIVATE LAND SURVEYORS',
  heroHeadline: 'Precision Land Surveying. From Field to Verified Drawing.',
  heroSubheadline:
    'Boundary demarcation, contour mapping, layout marking, road & canal levelling, and GIS deliverables executed with Trimble GPS R12i GNSS/RTK and Leica Total Station 10.',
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

const SEED_GALLERY_CATEGORIES = [
  {
    slug: 'total-station-survey',
    title: 'Total Station Survey',
    description:
      'High-precision optical angular and distance measurement for boundary traversing, prism observations, and pinpoint stakeout.',
    sortOrder: 1,
  },
  {
    slug: 'gnss-gps-survey',
    title: 'GNSS / GPS Survey',
    description:
      'Centimeter-accurate Trimble R12i GNSS/RTK and DGPS satellite positioning, control network setup, and rapid terrain capture.',
    sortOrder: 2,
  },
  {
    slug: 'topographic-survey',
    title: 'Topographic Survey',
    description:
      'Detailed elevation spot levels, contour generation, drainage slopes, and natural or built-feature terrain mapping.',
    sortOrder: 3,
  },
  {
    slug: 'boundary-survey',
    title: 'Land and Boundary Survey',
    description:
      'Verified acre, guntha, and hectare land measurement, corner pegging, plot demarcation, and 7/12 layout checks.',
    sortOrder: 4,
  },
  {
    slug: 'construction-survey',
    title: 'Construction Survey',
    description:
      'Column centerline marking, plinth level transfer, structural grid alignment, and road or canal earthwork levels.',
    sortOrder: 5,
  },
  {
    slug: 'field-operations',
    title: 'Field Survey Operations',
    description:
      'On-site S.R. Associates field crew deployments, instrument stationing, quality verification, and signed CAD/GIS delivery.',
    sortOrder: 6,
  },
];

const ALLOWED_SECTION_PLACEMENTS = new Set([
  'homepage',
  'about',
  'projects',
  'team',
  'gallery',
  'working_process',
  'field_operations',
]);

function parseAssignedSections(raw?: string | null): string[] {
  if (!raw) return ['gallery'];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const cleaned = parsed
        .map((v) => String(v))
        .filter((v) => ALLOWED_SECTION_PLACEMENTS.has(v));
      return cleaned.length > 0 ? Array.from(new Set(cleaned)) : [];
    }
  } catch {
    // ignore malformed json
  }
  return ['gallery'];
}

function normalizeAssignedSectionsInput(input: unknown): string[] {
  if (!Array.isArray(input)) return ['gallery'];
  const cleaned = input
    .map((v) => String(v))
    .filter((v) => ALLOWED_SECTION_PLACEMENTS.has(v));
  return Array.from(new Set(cleaned));
}

const SEED_PROCESS_STEPS = [
  {
    stepNumber: 1,
    title: 'Initial Consultation',
    subtitle: 'Scope, 7/12 Extract & Project Briefing',
    caption: 'Review parcel documents, purpose (boundary, contour, layout, or stakeout), and site access.',
    detail:
      'Clients share village/taluka details, existing 7/12 Satbara or property cards, and required deliverables. S.R. Associates confirms the appropriate survey method and schedule.',
    imageUrl: '/images/step-1-site-visit.jpg',
    sortOrder: 1,
  },
  {
    stepNumber: 2,
    title: 'Site Inspection & Planning',
    subtitle: 'Reconnaissance & Control Network Setup',
    caption: 'Identify stable control benchmarks, sky visibility for GNSS/RTK, and prism sightlines.',
    detail:
      'Field surveyors inspect site terrain, boundary witnesses, and vegetation density to select between Trimble GPS R12i GNSS/RTK base-rover control and Leica Total Station 10 traversing.',
    imageUrl: '/images/step-2-setup.jpg',
    sortOrder: 2,
  },
  {
    stepNumber: 3,
    title: 'Field Survey & Data Collection',
    subtitle: 'High-Precision Total Station & GNSS/RTK Observations',
    caption: 'Record boundary corners, spot elevations, road alignments, and existing structures.',
    detail:
      'Surveyors capture coordinated N/E/Z points using calibrated optical EDM prisms and tilt-compensated RTK receivers with strict station backsight checks.',
    imageUrl: '/images/step-3-measurement.jpg',
    sortOrder: 3,
  },
  {
    stepNumber: 4,
    title: 'Data Processing & Analysis',
    subtitle: 'Traverse Adjustment, Contour Generation & Area Verification',
    caption: 'Clean raw field observations, verify closure accuracy, and draft CAD/GIS layers.',
    detail:
      'Observed coordinates are downloaded, checked for closure tolerance, surfaced into 0.25m–1.0m contour intervals where applicable, and verified against reference extracts.',
    imageUrl: '/images/step-4-processing.jpg',
    sortOrder: 4,
  },
  {
    stepNumber: 5,
    title: 'Final Report & Delivery',
    subtitle: 'Verified Drawings, Area Statements & Client Walkthrough',
    caption: 'Deliver signed PDF plans, AutoCAD DXF/DWG, GeoJSON/KML layers, and portal archive.',
    detail:
      'All completed drawings, coordinate tables, and summary reports undergo senior surveyor review before release via the Client Portal, email, and printed sheets.',
    imageUrl: '/images/step-5-final-drawing.jpg',
    sortOrder: 5,
  },
];

const SEED_SECTIONS = [
  {
    slug: 'hero',
    eyebrow: DEFAULT_CMS_SITE_CONFIG.heroEyebrow,
    title: DEFAULT_CMS_SITE_CONFIG.heroHeadline,
    subtitle: DEFAULT_CMS_SITE_CONFIG.heroSubheadline,
    body: DEFAULT_CMS_SITE_CONFIG.heroMetaNote,
    sectionType: 'hero',
    navLabel: 'Overview',
    showInNav: false,
    visible: true,
    status: 'published',
    sortOrder: 1,
  },
  {
    slug: 'work-gallery',
    eyebrow: 'PORTFOLIO & FIELD WORK',
    title: DEFAULT_CMS_SITE_CONFIG.galleryTitle,
    subtitle: DEFAULT_CMS_SITE_CONFIG.gallerySubtitle,
    body: 'Browse surveying categories across boundary, topographical, contour, GNSS/RTK, Total Station, and GIS workflows.',
    sectionType: 'gallery',
    navLabel: 'Work Gallery',
    showInNav: true,
    visible: true,
    status: 'published',
    sortOrder: 2,
  },
  {
    slug: 'surveying-process',
    eyebrow: 'FIELD METHODOLOGY',
    title: DEFAULT_CMS_SITE_CONFIG.processTitle,
    subtitle: DEFAULT_CMS_SITE_CONFIG.processSubtitle,
    body: '',
    sectionType: 'process',
    navLabel: 'Process',
    showInNav: false,
    visible: true,
    status: 'published',
    sortOrder: 3,
  },
  {
    slug: 'digital-platform',
    eyebrow: 'DIGITAL SURVEYING PLATFORM',
    title: 'From site request to verified GIS drawing — online.',
    subtitle: 'SurveyX AI, Client Portal, GIS Map Explorer, and Human-Verified Technical Reports.',
    body: '',
    sectionType: 'platform',
    navLabel: 'Platform',
    showInNav: false,
    visible: true,
    status: 'published',
    sortOrder: 4,
  },
  {
    slug: 'capabilities',
    eyebrow: 'CORE CAPABILITIES',
    title: 'Survey Services, Instrument Lab & Area Tools',
    subtitle: 'Dedicated engineering workflows for landowners, builders, architects, and developers.',
    body: '',
    sectionType: 'cards',
    navLabel: 'Capabilities',
    showInNav: false,
    visible: true,
    status: 'published',
    sortOrder: 5,
  },
  {
    slug: 'fleet-office',
    eyebrow: 'FIELD FLEET & DIRECT SUPPORT',
    title: 'Calibrated Instruments & Daund Field Crew',
    subtitle: 'Trimble GPS R12i, Leica Total Station 10, Digital Auto Level, and direct engineering consultation.',
    body: '',
    sectionType: 'contact',
    navLabel: 'Office',
    showInNav: false,
    visible: true,
    status: 'published',
    sortOrder: 6,
  },
];

let seedPromise: Promise<void> | null = null;

export async function ensureCmsSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      try {
        const existingConfigs = await db.select().from(cmsSiteConfig).limit(2);
        const existingKeys = new Set(existingConfigs.map((c) => c.configKey));
        if (!existingKeys.has('published')) {
          await db
            .insert(cmsSiteConfig)
            .values({
              configKey: 'published',
              payloadJson: JSON.stringify(DEFAULT_CMS_SITE_CONFIG),
              updatedByUid: 'system',
            })
            .onConflictDoNothing({ target: cmsSiteConfig.configKey });
        }
        if (!existingKeys.has('draft')) {
          await db
            .insert(cmsSiteConfig)
            .values({
              configKey: 'draft',
              payloadJson: JSON.stringify(DEFAULT_CMS_SITE_CONFIG),
              updatedByUid: 'system',
            })
            .onConflictDoNothing({ target: cmsSiteConfig.configKey });
        }

        const existingSections = await db.select().from(cmsSections).limit(1);
        if (existingSections.length === 0) {
          await db.insert(cmsSections).values(SEED_SECTIONS);
        }

        // Ensure the 6 predefined canonical surveying categories exist and stay up to date
        const existingCats = await db.select().from(galleryCategories);
        const existingBySlug = new Map(existingCats.map((c) => [c.slug, c]));
        const missingCats = SEED_GALLERY_CATEGORIES.filter((c) => !existingBySlug.has(c.slug));
        if (missingCats.length > 0) {
          await db.insert(galleryCategories).values(missingCats);
        }
        for (const cat of SEED_GALLERY_CATEGORIES) {
          const cur = existingBySlug.get(cat.slug);
          if (cur && (cur.title !== cat.title || cur.description !== cat.description || cur.sortOrder !== cat.sortOrder || !cur.visible)) {
            await db
              .update(galleryCategories)
              .set({ title: cat.title, description: cat.description, sortOrder: cat.sortOrder, visible: true })
              .where(eq(galleryCategories.id, cur.id));
          }
        }
        // Hide redundant legacy categories only when they contain zero uploaded images
        const legacySlugs = [
          'land-measurement',
          'completed-projects',
          'gis-mapping',
          'topographical-survey',
          'gps-dgps-survey',
          'construction-site-survey',
          'field-team-operations',
          'contour-survey',
        ];
        for (const legacySlug of legacySlugs) {
          const legacyRow = existingBySlug.get(legacySlug);
          if (legacyRow && legacyRow.visible) {
            const imgsInLegacy = await db
              .select({ id: galleryImages.id })
              .from(galleryImages)
              .where(eq(galleryImages.categoryId, legacyRow.id))
              .limit(1);
            if (imgsInLegacy.length === 0) {
              await db
                .update(galleryCategories)
                .set({ visible: false })
                .where(eq(galleryCategories.id, legacyRow.id));
            }
          }
        }

        // Purge any demo or template images so gallery is genuinely clean and empty by default
        await db.delete(galleryImages).where(eq(galleryImages.isDemo, true));

        const existingSteps = await db.select().from(processSteps).limit(1);
        if (existingSteps.length === 0) {
          await db.insert(processSteps).values(
            SEED_PROCESS_STEPS.map((st) => ({
              ...st,
              mimeType: 'image/jpeg',
              isDemo: true,
              visible: true,
            }))
          );
        }
      } catch (err) {
        console.error('CMS seed warning:', err);
        seedPromise = null;
      }
    })();
  }
  return seedPromise;
}

const PRIMARY_GALLERY_SLUG_ORDER: Record<string, number> = {
  'total-station-survey': 1,
  'gnss-gps-survey': 2,
  'topographic-survey': 3,
  'boundary-survey': 4,
  'construction-survey': 5,
  'field-operations': 6,
};

const LEGACY_GALLERY_SLUG_ALIAS: Record<string, string> = {
  'topographical-survey': 'topographic-survey',
  'gps-dgps-survey': 'gnss-gps-survey',
  'construction-site-survey': 'construction-survey',
  'field-team-operations': 'field-operations',
  'contour-survey': 'topographic-survey',
};

const MEDIA_CACHE_MAX_ENTRIES = 8;
const MEDIA_CACHE_MAX_TOTAL_BYTES = 64 * 1024 * 1024;
interface CachedMediaEntry {
  buf: Buffer;
  etag: string;
  mimeType: string;
}
const mediaBinaryCache = new Map<string, CachedMediaEntry>();

function getMediaCacheEntry(key: string): CachedMediaEntry | undefined {
  const hit = mediaBinaryCache.get(key);
  if (!hit) return undefined;
  mediaBinaryCache.delete(key);
  mediaBinaryCache.set(key, hit);
  return hit;
}

function setMediaCacheEntry(key: string, entry: CachedMediaEntry): void {
  if (entry.buf.length > 26 * 1024 * 1024) return;
  if (mediaBinaryCache.has(key)) {
    mediaBinaryCache.delete(key);
  }
  mediaBinaryCache.set(key, entry);
  let totalBytes = 0;
  for (const v of mediaBinaryCache.values()) totalBytes += v.buf.length;
  while (mediaBinaryCache.size > MEDIA_CACHE_MAX_ENTRIES || totalBytes > MEDIA_CACHE_MAX_TOTAL_BYTES) {
    const oldestKey = mediaBinaryCache.keys().next().value;
    if (!oldestKey) break;
    const removed = mediaBinaryCache.get(oldestKey);
    mediaBinaryCache.delete(oldestKey);
    totalBytes -= removed?.buf.length || 0;
  }
}

function dedupeAndOrderGalleryCategories<T extends { slug: string; sortOrder: number }>(cats: T[]): T[] {
  const seenSlugs = new Set<string>();
  return cats
    .filter((row) => row.slug !== 'general-gallery' && row.slug !== 'total-station-survey')
    .map((row) => {
      const canonical = LEGACY_GALLERY_SLUG_ALIAS[row.slug] || row.slug;
      const isCanonical = row.slug === canonical;
      return {
        row,
        canonicalSlug: canonical,
        isCanonical,
        order: PRIMARY_GALLERY_SLUG_ORDER[canonical] ?? 100 + row.sortOrder,
      };
    })
    .sort((a, b) => {
      if (a.order !== b.order) return a.order - b.order;
      return a.isCanonical === b.isCanonical ? 0 : a.isCanonical ? -1 : 1;
    })
    .filter((item) => {
      if (seenSlugs.has(item.canonicalSlug)) return false;
      seenSlugs.add(item.canonicalSlug);
      return true;
    })
    .map((item) => item.row);
}

function normalizeBrandCopy(text?: string | null): string {
  if (!text) return '';
  return text.replace(/SurveyGPT(?:\s+AI)?/gi, 'SurveyX AI');
}

function parseConfigJson(raw?: string | null): CmsSiteConfigPayload {
  if (!raw) return DEFAULT_CMS_SITE_CONFIG;
  try {
    const parsed = JSON.parse(raw) as Partial<CmsSiteConfigPayload>;
    const normalizedSurveyXTitle = parsed.surveyGptTitle
      ? normalizeBrandCopy(parsed.surveyGptTitle)
      : DEFAULT_CMS_SITE_CONFIG.surveyGptTitle;
    return {
      ...DEFAULT_CMS_SITE_CONFIG,
      ...parsed,
      surveyGptTitle: normalizedSurveyXTitle,
      navVisibility: {
        ...DEFAULT_CMS_SITE_CONFIG.navVisibility,
        ...(parsed.navVisibility || {}),
      },
      navLabels: {
        ...DEFAULT_CMS_SITE_CONFIG.navLabels,
        ...(parsed.navLabels || {}),
      },
    };
  } catch {
    return DEFAULT_CMS_SITE_CONFIG;
  }
}

// ---------------------------------------------------------------------------
// Strict Binary Validation (Magic Bytes + Allowed MIME + Size Ceiling)
// ---------------------------------------------------------------------------
function validateUploadedImageBuffer(
  base64Input: string,
  declaredMime?: string
): {
  ok: true;
  buffer: Buffer;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'video/mp4' | 'video/webm' | 'video/quicktime';
} | { ok: false; error: string } {
  const cleanB64 = base64Input.replace(/^data:[^;]+;base64,/, '').trim();
  if (!cleanB64) {
    return { ok: false, error: 'Empty media payload.' };
  }
  let buf: Buffer;
  try {
    buf = Buffer.from(cleanB64, 'base64');
  } catch {
    return { ok: false, error: 'Invalid base64 media encoding.' };
  }
  if (buf.length < 16) {
    return { ok: false, error: 'Uploaded file is too small or empty.' };
  }

  const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isPng =
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a;
  const isWebp =
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP';
  const hasFtyp = buf.length >= 12 && buf.subarray(4, 8).toString('ascii') === 'ftyp';
  const ftypBrand = hasFtyp ? buf.subarray(8, 12).toString('ascii') : '';
  const isMov = hasFtyp && ftypBrand.toLowerCase().startsWith('qt');
  const isMp4 = hasFtyp && !isMov;
  const isWebm =
    buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3;

  if (isJpeg || isPng || isWebp) {
    if (buf.length > 8 * 1024 * 1024) {
      return { ok: false, error: 'Image size must be 8 MB or smaller.' };
    }
    if (isJpeg) return { ok: true, buffer: buf, mimeType: 'image/jpeg' };
    if (isPng) return { ok: true, buffer: buf, mimeType: 'image/png' };
    return { ok: true, buffer: buf, mimeType: 'image/webp' };
  }

  if (isMp4 || isWebm || isMov) {
    if (buf.length > 24 * 1024 * 1024) {
      return { ok: false, error: 'Video size must be 24 MB or smaller.' };
    }
    return {
      ok: true,
      buffer: buf,
      mimeType: isMov ? 'video/quicktime' : isMp4 ? 'video/mp4' : 'video/webm',
    };
  }

  return {
    ok: false,
    error: `Unsupported or unrecognized file signature (${declaredMime || 'unknown'}). Upload valid JPG, PNG, WebP, MP4, WEBM, or MOV files only.`,
  };
}

function validateSurveyDocumentBuffer(
  base64Input: string
): { ok: true; buffer: Buffer; mimeType: 'image/jpeg' | 'image/png' | 'application/pdf' } | { ok: false; error: string } {
  const cleanB64 = base64Input.replace(/^data:[^;]+;base64,/, '').trim();
  if (!cleanB64) {
    return { ok: false, error: 'No file content provided.' };
  }
  let buf: Buffer;
  try {
    buf = Buffer.from(cleanB64, 'base64');
  } catch {
    return { ok: false, error: 'Invalid file encoding.' };
  }
  if (buf.length < 16 || buf.length > 10 * 1024 * 1024) {
    return { ok: false, error: 'Document size must be under 10 MB.' };
  }

  const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isPng =
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a;
  const isPdf = buf.subarray(0, 5).toString('ascii') === '%PDF-';

  if (isJpeg) return { ok: true, buffer: buf, mimeType: 'image/jpeg' };
  if (isPng) return { ok: true, buffer: buf, mimeType: 'image/png' };
  if (isPdf) return { ok: true, buffer: buf, mimeType: 'application/pdf' };

  return {
    ok: false,
    error: 'Invalid file format. Please upload a genuine JPG, PNG, or PDF file.',
  };
}

async function saveRevisionSnapshot(actorUid: string, actorEmail: string | null, action: string, summary: string) {
  try {
    const [draftCfg, sectionsList, stepsList] = await Promise.all([
      db.select().from(cmsSiteConfig).where(eq(cmsSiteConfig.configKey, 'draft')).limit(1),
      db.select().from(cmsSections).orderBy(asc(cmsSections.sortOrder)),
      db.select({
        id: processSteps.id,
        stepNumber: processSteps.stepNumber,
        title: processSteps.title,
        subtitle: processSteps.subtitle,
        caption: processSteps.caption,
        detail: processSteps.detail,
        imageUrl: processSteps.imageUrl,
        visible: processSteps.visible,
        sortOrder: processSteps.sortOrder,
      }).from(processSteps).orderBy(asc(processSteps.sortOrder)),
    ]);

    await db.insert(cmsRevisions).values({
      actorUid,
      actorEmail,
      action,
      summary,
      snapshotJson: JSON.stringify({
        config: parseConfigJson(draftCfg[0]?.payloadJson),
        sections: sectionsList,
        processSteps: stepsList,
      }),
    });
  } catch (err) {
    console.warn('CMS revision log skipped:', err);
  }
}

export function registerCmsRoutes(app: Express, checkRateLimit: RequestHandler) {
  // -------------------------------------------------------------------------
  // Public CMS, Gallery, Process Steps & Binary Media Endpoints
  // -------------------------------------------------------------------------
  app.get('/api/cms/public', async (req: Request, res: Response) => {
    try {
      await ensureCmsSeeded();
      let wantDraft = false;
      if (req.query.preview === 'draft') {
        const caller = await resolveUserFromRequest(req as SessionRequest).catch(() => null);
        if (caller && ADMIN_ROLES.has(caller.role)) {
          wantDraft = true;
        }
      }

      const [cfgRows, secRows] = await Promise.all([
        db
          .select()
          .from(cmsSiteConfig)
          .where(eq(cmsSiteConfig.configKey, wantDraft ? 'draft' : 'published'))
          .limit(1),
        db.select().from(cmsSections).orderBy(asc(cmsSections.sortOrder), asc(cmsSections.id)),
      ]);

      const siteConfig = parseConfigJson(cfgRows[0]?.payloadJson);
      const visibleSections = secRows
        .filter((s) => (wantDraft ? s.visible : s.visible && s.status === 'published'))
        .map((s) => ({
          ...s,
          subtitle: normalizeBrandCopy(s.subtitle),
        }));

      res.json({
        previewMode: wantDraft ? 'draft' : 'published',
        siteConfig,
        sections: visibleSections,
      });
    } catch (err) {
      console.error('Public CMS load failed:', err);
      res.json({
        previewMode: 'fallback',
        siteConfig: DEFAULT_CMS_SITE_CONFIG,
        sections: [],
      });
    }
  });

  app.get('/api/gallery/public', async (req: Request, res: Response) => {
    try {
      await ensureCmsSeeded();
      let wantDraft = false;
      if (req.query.preview === 'draft') {
        const caller = await resolveUserFromRequest(req as SessionRequest).catch(() => null);
        if (caller && ADMIN_ROLES.has(caller.role)) wantDraft = true;
      }

      const [cats, imgs] = await Promise.all([
        db
          .select()
          .from(galleryCategories)
          .where(eq(galleryCategories.visible, true))
          .orderBy(asc(galleryCategories.sortOrder), asc(galleryCategories.id)),
        db
          .select({
            id: galleryImages.id,
            categoryId: galleryImages.categoryId,
            projectTitle: galleryImages.projectTitle,
            projectName: galleryImages.projectName,
            caption: galleryImages.caption,
            location: galleryImages.location,
            surveyType: galleryImages.surveyType,
            dateOfWork: galleryImages.dateOfWork,
            equipmentUsed: galleryImages.equipmentUsed,
            additionalInfo: galleryImages.additionalInfo,
            focalPosition: galleryImages.focalPosition,
            assignedSections: galleryImages.assignedSections,
            mimeType: galleryImages.mimeType,
            sizeBytes: galleryImages.sizeBytes,
            width: galleryImages.width,
            height: galleryImages.height,
            imageUrl: galleryImages.imageUrl,
            hasBinary: sql<boolean>`(${galleryImages.dataBase64} IS NOT NULL AND ${galleryImages.dataBase64} <> '')`,
            isCover: galleryImages.isCover,
            isDemo: galleryImages.isDemo,
            visible: galleryImages.visible,
            status: galleryImages.status,
            sortOrder: galleryImages.sortOrder,
            createdAt: galleryImages.createdAt,
          })
          .from(galleryImages)
          .orderBy(asc(galleryImages.sortOrder), asc(galleryImages.id)),
      ]);

      const filteredImages = imgs
        .filter((img) => (wantDraft ? img.visible : img.visible && img.status === 'published'))
        .map((img) => ({
          id: img.id,
          categoryId: img.categoryId,
          projectTitle: img.projectTitle,
          projectName: img.projectName || '',
          caption: img.caption,
          location: img.location,
          surveyType: img.surveyType || '',
          dateOfWork: img.dateOfWork || '',
          equipmentUsed: img.equipmentUsed || '',
          additionalInfo: img.additionalInfo || '',
          focalPosition: img.focalPosition || 'center',
          assignedSections: parseAssignedSections(img.assignedSections),
          mimeType: img.mimeType,
          sizeBytes: img.sizeBytes,
          width: img.width,
          height: img.height,
          imageUrl: img.hasBinary ? `/api/media/gallery/${img.id}` : img.imageUrl || '/assets/aistudio/image_3_c3acd1b2.webp',
          isCover: img.isCover,
          isDemo: img.isDemo,
          visible: img.visible,
          status: img.status,
          sortOrder: img.sortOrder,
          createdAt: img.createdAt,
        }));

      const orderedCats = dedupeAndOrderGalleryCategories(cats);

      res.setHeader('Cache-Control', wantDraft ? 'no-store' : 'public, max-age=15, stale-while-revalidate=60');
      res.json({ categories: orderedCats, images: filteredImages });
    } catch (err) {
      console.error('Public gallery load failed:', err);
      res.status(500).json({ error: 'Could not load gallery.' });
    }
  });

  app.get('/api/process/public', async (_req: Request, res: Response) => {
    try {
      await ensureCmsSeeded();
      const rows = await db
        .select({
          id: processSteps.id,
          stepNumber: processSteps.stepNumber,
          title: processSteps.title,
          subtitle: processSteps.subtitle,
          caption: processSteps.caption,
          detail: processSteps.detail,
          imageUrl: processSteps.imageUrl,
          hasBinary: sql<boolean>`(${processSteps.dataBase64} IS NOT NULL AND ${processSteps.dataBase64} <> '')`,
          isDemo: processSteps.isDemo,
          visible: processSteps.visible,
          sortOrder: processSteps.sortOrder,
        })
        .from(processSteps)
        .where(eq(processSteps.visible, true))
        .orderBy(asc(processSteps.sortOrder), asc(processSteps.stepNumber));

      res.json({
        steps: rows.map((s) => ({
          id: s.id,
          stepNumber: s.stepNumber,
          title: s.title,
          subtitle: s.subtitle,
          caption: s.caption,
          detail: s.detail,
          imageUrl: s.hasBinary
            ? `/api/media/process/${s.id}`
            : s.imageUrl || `/images/step-${Math.min(5, Math.max(1, s.stepNumber))}-site-visit.jpg`,
          isDemo: s.isDemo,
          visible: s.visible,
          sortOrder: s.sortOrder,
        })),
      });
    } catch (err) {
      console.error('Process steps load failed:', err);
      res.status(500).json({ error: 'Could not load surveying process steps.' });
    }
  });

  app.get('/api/media/gallery/:id', async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(404).end();
      return;
    }
    const cacheKey = `gal:${id}`;
    try {
      let cached = getMediaCacheEntry(cacheKey);
      if (!cached) {
        const rows = await db
          .select({
            dataBase64: galleryImages.dataBase64,
            mimeType: galleryImages.mimeType,
            imageUrl: galleryImages.imageUrl,
          })
          .from(galleryImages)
          .where(eq(galleryImages.id, id))
          .limit(1);

        const item = rows[0];
        if (!item) {
          res.status(404).end();
          return;
        }
        if (!item.dataBase64 && item.imageUrl) {
          res.redirect(item.imageUrl);
          return;
        }
        if (!item.dataBase64) {
          res.status(404).end();
          return;
        }
        const buf = Buffer.from(item.dataBase64, 'base64');
        const etag = `"gal-${id}-${crypto.createHash('sha1').update(buf).digest('hex').slice(0, 16)}"`;
        const mimeType = item.mimeType || 'image/webp';
        cached = { buf, etag, mimeType };
        setMediaCacheEntry(cacheKey, cached);
      }

      const { buf, etag, mimeType } = cached;
      res.setHeader('ETag', etag);
      res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Content-Type', mimeType);
      if (req.headers['if-none-match'] === etag && !req.headers.range) {
        res.status(304).end();
        return;
      }
      const rangeHeader = req.headers.range;
      if (typeof rangeHeader === 'string' && rangeHeader.startsWith('bytes=')) {
        const [startStr, endStr] = rangeHeader.replace('bytes=', '').split('-');
        const start = Number.parseInt(startStr, 10);
        const end = endStr ? Number.parseInt(endStr, 10) : buf.length - 1;
        if (Number.isFinite(start) && start >= 0 && start < buf.length) {
          const safeEnd = Number.isFinite(end) ? Math.min(end, buf.length - 1) : buf.length - 1;
          const chunk = buf.subarray(start, safeEnd + 1);
          res.status(206);
          res.setHeader('Content-Range', `bytes ${start}-${safeEnd}/${buf.length}`);
          res.setHeader('Content-Length', String(chunk.length));
          res.send(chunk);
          return;
        }
      }
      res.setHeader('Content-Length', String(buf.length));
      res.send(buf);
    } catch {
      res.status(500).end();
    }
  });

  app.get('/api/media/process/:id', async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(404).end();
      return;
    }
    const cacheKey = `proc:${id}`;
    try {
      let cached = getMediaCacheEntry(cacheKey);
      if (!cached) {
        const rows = await db
          .select({
            dataBase64: processSteps.dataBase64,
            mimeType: processSteps.mimeType,
            imageUrl: processSteps.imageUrl,
          })
          .from(processSteps)
          .where(eq(processSteps.id, id))
          .limit(1);

        const item = rows[0];
        if (!item) {
          res.status(404).end();
          return;
        }
        if (!item.dataBase64 && item.imageUrl) {
          res.redirect(item.imageUrl);
          return;
        }
        if (!item.dataBase64) {
          res.status(404).end();
          return;
        }
        const buf = Buffer.from(item.dataBase64, 'base64');
        const etag = `"proc-${id}-${crypto.createHash('sha1').update(buf).digest('hex').slice(0, 16)}"`;
        cached = { buf, etag, mimeType: item.mimeType || 'image/webp' };
        setMediaCacheEntry(cacheKey, cached);
      }

      res.setHeader('ETag', cached.etag);
      res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
      if (req.headers['if-none-match'] === cached.etag) {
        res.status(304).end();
        return;
      }
      res.setHeader('Content-Type', cached.mimeType);
      res.send(cached.buf);
    } catch {
      res.status(500).end();
    }
  });

  // -------------------------------------------------------------------------
  // Admin CMS Management Routes (strict ADMIN_ROLES RBAC + Audit Logs)
  // -------------------------------------------------------------------------
  app.get('/api/admin/cms', requireRole(ADMIN_ROLES), async (_req: SessionRequest, res: Response) => {
    try {
      await ensureCmsSeeded();
      const [configs, sections, cats, imgs, steps, revs] = await Promise.all([
        db.select().from(cmsSiteConfig),
        db.select().from(cmsSections).orderBy(asc(cmsSections.sortOrder), asc(cmsSections.id)),
        db.select().from(galleryCategories).orderBy(asc(galleryCategories.sortOrder), asc(galleryCategories.id)),
        db
          .select({
            id: galleryImages.id,
            categoryId: galleryImages.categoryId,
            projectTitle: galleryImages.projectTitle,
            projectName: galleryImages.projectName,
            caption: galleryImages.caption,
            location: galleryImages.location,
            surveyType: galleryImages.surveyType,
            dateOfWork: galleryImages.dateOfWork,
            equipmentUsed: galleryImages.equipmentUsed,
            additionalInfo: galleryImages.additionalInfo,
            focalPosition: galleryImages.focalPosition,
            assignedSections: galleryImages.assignedSections,
            mimeType: galleryImages.mimeType,
            sizeBytes: galleryImages.sizeBytes,
            width: galleryImages.width,
            height: galleryImages.height,
            imageUrl: galleryImages.imageUrl,
            hasBinary: sql<boolean>`(${galleryImages.dataBase64} IS NOT NULL AND ${galleryImages.dataBase64} <> '')`,
            isCover: galleryImages.isCover,
            isDemo: galleryImages.isDemo,
            visible: galleryImages.visible,
            status: galleryImages.status,
            sortOrder: galleryImages.sortOrder,
            createdAt: galleryImages.createdAt,
          })
          .from(galleryImages)
          .orderBy(asc(galleryImages.sortOrder), asc(galleryImages.id)),
        db
          .select({
            id: processSteps.id,
            stepNumber: processSteps.stepNumber,
            title: processSteps.title,
            subtitle: processSteps.subtitle,
            caption: processSteps.caption,
            detail: processSteps.detail,
            imageUrl: processSteps.imageUrl,
            hasBinary: sql<boolean>`(${processSteps.dataBase64} IS NOT NULL AND ${processSteps.dataBase64} <> '')`,
            isDemo: processSteps.isDemo,
            visible: processSteps.visible,
            sortOrder: processSteps.sortOrder,
            updatedAt: processSteps.updatedAt,
          })
          .from(processSteps)
          .orderBy(asc(processSteps.sortOrder), asc(processSteps.stepNumber)),
        db
          .select({
            id: cmsRevisions.id,
            actorUid: cmsRevisions.actorUid,
            actorEmail: cmsRevisions.actorEmail,
            action: cmsRevisions.action,
            summary: cmsRevisions.summary,
            createdAt: cmsRevisions.createdAt,
          })
          .from(cmsRevisions)
          .orderBy(desc(cmsRevisions.id))
          .limit(20),
      ]);

      const draftRow = configs.find((c) => c.configKey === 'draft');
      const pubRow = configs.find((c) => c.configKey === 'published');

      res.json({
        draftConfig: parseConfigJson(draftRow?.payloadJson),
        publishedConfig: parseConfigJson(pubRow?.payloadJson),
        sections: sections.map((s) => ({ ...s, subtitle: normalizeBrandCopy(s.subtitle) })),
        categories: dedupeAndOrderGalleryCategories(cats),
        images: imgs.map((img) => ({
          ...img,
          hasBinary: undefined,
          assignedSections: parseAssignedSections(img.assignedSections),
          imageUrl: img.hasBinary ? `/api/media/gallery/${img.id}` : img.imageUrl || '/assets/aistudio/image_3_c3acd1b2.webp',
        })),
        processSteps: steps.map((s) => ({
          ...s,
          hasBinary: undefined,
          imageUrl: s.hasBinary
            ? `/api/media/process/${s.id}`
            : s.imageUrl || `/images/step-${Math.min(5, Math.max(1, s.stepNumber))}-site-visit.jpg`,
        })),
        revisions: revs,
      });
    } catch (err) {
      console.error('Admin CMS load error:', err);
      res.status(500).json({ error: 'Could not load Admin CMS state.' });
    }
  });

  app.patch('/api/admin/cms/config', requireRole(ADMIN_ROLES), async (req: SessionRequest, res: Response) => {
    try {
      await ensureCmsSeeded();
      const body = req.body as { config?: Partial<CmsSiteConfigPayload>; publishNow?: boolean };
      const existingDraft = await db
        .select()
        .from(cmsSiteConfig)
        .where(eq(cmsSiteConfig.configKey, 'draft'))
        .limit(1);
      const merged: CmsSiteConfigPayload = {
        ...parseConfigJson(existingDraft[0]?.payloadJson),
        ...(body.config || {}),
        navVisibility: {
          ...parseConfigJson(existingDraft[0]?.payloadJson).navVisibility,
          ...(body.config?.navVisibility || {}),
        },
        navLabels: {
          ...parseConfigJson(existingDraft[0]?.payloadJson).navLabels,
          ...(body.config?.navLabels || {}),
        },
      };

      const payloadJson = JSON.stringify(merged);
      await saveRevisionSnapshot(
        req.sqlUser!.uid,
        req.sqlUser!.email,
        body.publishNow ? 'CMS_CONFIG_PUBLISH' : 'CMS_CONFIG_DRAFT',
        body.publishNow ? 'Saved & published website CMS config' : 'Saved website CMS draft config'
      );

      await db
        .update(cmsSiteConfig)
        .set({ payloadJson, updatedByUid: req.sqlUser!.uid, updatedAt: new Date() })
        .where(eq(cmsSiteConfig.configKey, 'draft'));

      if (body.publishNow) {
        await db
          .update(cmsSiteConfig)
          .set({ payloadJson, updatedByUid: req.sqlUser!.uid, updatedAt: new Date() })
          .where(eq(cmsSiteConfig.configKey, 'published'));
        emitRealtimeEvent('cms:updated', { scope: 'config', status: 'published' });
      }

      await db.insert(adminActionLogs).values({
        adminUid: req.sqlUser!.uid,
        adminEmail: req.sqlUser!.email,
        action: body.publishNow ? 'CMS_PUBLISH_CONFIG' : 'CMS_SAVE_DRAFT',
        targetType: 'cms_site_config',
        targetId: body.publishNow ? 'published' : 'draft',
        payloadSummary: `Hero: ${merged.heroHeadline.slice(0, 60)}`,
      });

      res.json({ ok: true, config: merged, published: Boolean(body.publishNow) });
    } catch (err) {
      console.error('Save CMS config error:', err);
      res.status(500).json({ error: 'Could not save CMS configuration.' });
    }
  });

  app.post('/api/admin/cms/publish', requireRole(ADMIN_ROLES), async (req: SessionRequest, res: Response) => {
    try {
      await ensureCmsSeeded();
      const draftRows = await db
        .select()
        .from(cmsSiteConfig)
        .where(eq(cmsSiteConfig.configKey, 'draft'))
        .limit(1);
      const draftJson = draftRows[0]?.payloadJson || JSON.stringify(DEFAULT_CMS_SITE_CONFIG);

      await saveRevisionSnapshot(req.sqlUser!.uid, req.sqlUser!.email, 'CMS_PUBLISH_ALL', 'Published all draft changes live');

      await db
        .update(cmsSiteConfig)
        .set({ payloadJson: draftJson, updatedByUid: req.sqlUser!.uid, updatedAt: new Date() })
        .where(eq(cmsSiteConfig.configKey, 'published'));

      await db.update(cmsSections).set({ status: 'published', updatedAt: new Date() }).where(eq(cmsSections.status, 'draft'));
      await db.update(galleryImages).set({ status: 'published' }).where(eq(galleryImages.status, 'draft'));

      await db.insert(adminActionLogs).values({
        adminUid: req.sqlUser!.uid,
        adminEmail: req.sqlUser!.email,
        action: 'CMS_PUBLISH_ALL',
        targetType: 'cms',
        targetId: 'published',
        payloadSummary: 'Published draft sections, gallery & site settings',
      });

      emitRealtimeEvent('cms:updated', { scope: 'all', status: 'published' });
      res.json({ ok: true });
    } catch (err) {
      console.error('Publish CMS failed:', err);
      res.status(500).json({ error: 'Failed to publish website changes.' });
    }
  });

  app.post('/api/admin/cms/undo', requireRole(ADMIN_ROLES), async (req: SessionRequest, res: Response) => {
    try {
      const revs = await db.select().from(cmsRevisions).orderBy(desc(cmsRevisions.id)).limit(1);
      if (revs.length === 0) {
        res.status(404).json({ error: 'No previous revision available to undo.' });
        return;
      }
      const latest = revs[0];
      const snap = JSON.parse(latest.snapshotJson) as {
        config?: CmsSiteConfigPayload;
      };
      if (snap.config) {
        await db
          .update(cmsSiteConfig)
          .set({
            payloadJson: JSON.stringify(snap.config),
            updatedByUid: req.sqlUser!.uid,
            updatedAt: new Date(),
          })
          .where(eq(cmsSiteConfig.configKey, 'draft'));
      }
      await db.delete(cmsRevisions).where(eq(cmsRevisions.id, latest.id));
      res.json({ ok: true, restoredSummary: latest.summary, config: snap.config || DEFAULT_CMS_SITE_CONFIG });
    } catch (err) {
      console.error('Undo CMS failed:', err);
      res.status(500).json({ error: 'Could not undo last CMS change.' });
    }
  });

  // CMS Sections CRUD & Reorder
  app.post('/api/admin/cms/sections', requireRole(ADMIN_ROLES), async (req: SessionRequest, res: Response) => {
    try {
      const b = req.body as Record<string, unknown>;
      const title = String(b.title || '').trim().slice(0, 160);
      if (!title) {
        res.status(400).json({ error: 'Section title is required.' });
        return;
      }
      const slug =
        String(b.slug || title)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 60) || `section-${Date.now()}`;

      const existing = await db.select({ id: cmsSections.id }).from(cmsSections);
      const inserted = await db
        .insert(cmsSections)
        .values({
          slug,
          eyebrow: String(b.eyebrow || '').slice(0, 120),
          title,
          subtitle: String(b.subtitle || '').slice(0, 400),
          body: String(b.body || '').slice(0, 4000),
          sectionType: String(b.sectionType || 'custom').slice(0, 30),
          navLabel: String(b.navLabel || '').slice(0, 40),
          showInNav: Boolean(b.showInNav),
          visible: b.visible !== false,
          status: b.status === 'draft' ? 'draft' : 'published',
          sortOrder: typeof b.sortOrder === 'number' ? b.sortOrder : existing.length + 1,
        })
        .returning();

      emitRealtimeEvent('cms:updated', { scope: 'sections' });
      res.status(201).json({ section: inserted[0] });
    } catch (err) {
      console.error('Create section error:', err);
      res.status(500).json({ error: 'Failed to create section.' });
    }
  });

  app.patch('/api/admin/cms/sections/:id', requireRole(ADMIN_ROLES), async (req: SessionRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Invalid section ID.' });
      return;
    }
    try {
      const b = req.body as Record<string, unknown>;
      const patch: Partial<typeof cmsSections.$inferInsert> = { updatedAt: new Date() };
      if (typeof b.eyebrow === 'string') patch.eyebrow = b.eyebrow.slice(0, 120);
      if (typeof b.title === 'string' && b.title.trim()) patch.title = b.title.trim().slice(0, 160);
      if (typeof b.subtitle === 'string') patch.subtitle = b.subtitle.slice(0, 400);
      if (typeof b.body === 'string') patch.body = b.body.slice(0, 4000);
      if (typeof b.navLabel === 'string') patch.navLabel = b.navLabel.slice(0, 40);
      if (typeof b.showInNav === 'boolean') patch.showInNav = b.showInNav;
      if (typeof b.visible === 'boolean') patch.visible = b.visible;
      if (b.status === 'draft' || b.status === 'published') patch.status = b.status;
      if (typeof b.sortOrder === 'number') patch.sortOrder = b.sortOrder;

      const updated = await db.update(cmsSections).set(patch).where(eq(cmsSections.id, id)).returning();
      if (!updated.length) {
        res.status(404).json({ error: 'Section not found.' });
        return;
      }
      emitRealtimeEvent('cms:updated', { scope: 'sections' });
      res.json({ section: updated[0] });
    } catch (err) {
      console.error('Update section error:', err);
      res.status(500).json({ error: 'Could not update section.' });
    }
  });

  app.delete('/api/admin/cms/sections/:id', requireRole(ADMIN_ROLES), async (req: SessionRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Invalid section ID.' });
      return;
    }
    try {
      await db.delete(cmsSections).where(eq(cmsSections.id, id));
      emitRealtimeEvent('cms:updated', { scope: 'sections' });
      res.json({ ok: true });
    } catch (err) {
      console.error('Delete section error:', err);
      res.status(500).json({ error: 'Could not delete section.' });
    }
  });

  app.post('/api/admin/cms/sections/reorder', requireRole(ADMIN_ROLES), async (req: SessionRequest, res: Response) => {
    const body = req.body as { orderedIds?: number[] };
    if (!Array.isArray(body.orderedIds)) {
      res.status(400).json({ error: 'orderedIds array is required.' });
      return;
    }
    try {
      await Promise.all(
        body.orderedIds.map((secId, index) =>
          db
            .update(cmsSections)
            .set({ sortOrder: index + 1, updatedAt: new Date() })
            .where(eq(cmsSections.id, Number(secId)))
        )
      );
      emitRealtimeEvent('cms:updated', { scope: 'sections' });
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Failed to reorder sections.' });
    }
  });

  // -------------------------------------------------------------------------
  // Admin Gallery Categories & Multi-Image Upload / Cover / Reorder / Replace
  // -------------------------------------------------------------------------
  app.post('/api/admin/gallery/categories', requireRole(ADMIN_ROLES), async (req: SessionRequest, res: Response) => {
    const b = req.body as Record<string, unknown>;
    const title = String(b.title || '').trim().slice(0, 80);
    if (!title) {
      res.status(400).json({ error: 'Category title is required.' });
      return;
    }
    const slug =
      String(b.slug || title)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 60) || `cat-${Date.now()}`;

    try {
      const existing = await db.select({ id: galleryCategories.id }).from(galleryCategories);
      const inserted = await db
        .insert(galleryCategories)
        .values({
          slug,
          title,
          description: String(b.description || '').slice(0, 300),
          visible: b.visible !== false,
          sortOrder: existing.length + 1,
        })
        .returning();
      emitRealtimeEvent('cms:updated', { scope: 'gallery' });
      res.status(201).json({ category: inserted[0] });
    } catch (err) {
      console.error('Create gallery category error:', err);
      res.status(500).json({ error: 'Could not create gallery category.' });
    }
  });

  app.patch('/api/admin/gallery/categories/:id', requireRole(ADMIN_ROLES), async (req: SessionRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Invalid category ID.' });
      return;
    }
    const b = req.body as Record<string, unknown>;
    const patch: Partial<typeof galleryCategories.$inferInsert> = {};
    if (typeof b.title === 'string' && b.title.trim()) patch.title = b.title.trim().slice(0, 80);
    if (typeof b.description === 'string') patch.description = b.description.slice(0, 300);
    if (typeof b.visible === 'boolean') patch.visible = b.visible;
    if (typeof b.sortOrder === 'number') patch.sortOrder = b.sortOrder;

    try {
      const updated = await db
        .update(galleryCategories)
        .set(patch)
        .where(eq(galleryCategories.id, id))
        .returning();
      emitRealtimeEvent('cms:updated', { scope: 'gallery' });
      res.json({ category: updated[0] });
    } catch {
      res.status(500).json({ error: 'Could not update category.' });
    }
  });

  app.delete('/api/admin/gallery/categories/:id', requireRole(ADMIN_ROLES), async (req: SessionRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Invalid category ID.' });
      return;
    }
    try {
      await db.delete(galleryCategories).where(eq(galleryCategories.id, id));
      emitRealtimeEvent('cms:updated', { scope: 'gallery' });
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Could not delete category.' });
    }
  });

  const handleGalleryUpload = async (req: SessionRequest, res: Response) => {
    try {
      const b = req.body as {
        categoryId?: number;
        projectTitle?: string;
        projectName?: string;
        caption?: string;
        location?: string;
        surveyType?: string;
        dateOfWork?: string;
        equipmentUsed?: string;
        additionalInfo?: string;
        focalPosition?: string;
        assignedSections?: string[];
        imageBase64?: string;
        mimeType?: string;
        width?: number;
        height?: number;
        isCover?: boolean;
        status?: 'draft' | 'published';
      };

      let categoryId = Number(b.categoryId);
      const projectTitle = String(b.projectTitle || '').trim().slice(0, 140) || 'Field Media';
      if (!b.imageBase64) {
        res.status(400).json({ error: 'imageBase64 is required.' });
        return;
      }
      if (!Number.isFinite(categoryId) || categoryId <= 0) {
        const generalCat = await db
          .select({ id: galleryCategories.id })
          .from(galleryCategories)
          .where(eq(galleryCategories.slug, 'general-gallery'))
          .limit(1);
        if (generalCat.length > 0) {
          categoryId = generalCat[0].id;
        } else {
          const createdCat = await db
            .insert(galleryCategories)
            .values({
              slug: 'general-gallery',
              title: 'Uncategorized',
              description: 'Company field photography and videos.',
              visible: false,
              sortOrder: 999,
            })
            .returning({ id: galleryCategories.id });
          categoryId = createdCat[0].id;
        }
      }

      const validation = validateUploadedImageBuffer(b.imageBase64, b.mimeType);
      if (!validation.ok) {
        res.status(400).json({ error: validation.error });
        return;
      }

      if (b.isCover) {
        await db
          .update(galleryImages)
          .set({ isCover: false })
          .where(eq(galleryImages.categoryId, categoryId));
      }

      const existing = await db
        .select({ id: galleryImages.id })
        .from(galleryImages)
        .where(eq(galleryImages.categoryId, categoryId));

      const sectionsList = normalizeAssignedSectionsInput(b.assignedSections);
      const cleanBase64 = validation.buffer.toString('base64');
      const inserted = await db
        .insert(galleryImages)
        .values({
          categoryId,
          projectTitle,
          projectName: String(b.projectName || '').trim().slice(0, 140),
          caption: String(b.caption || '').slice(0, 800),
          location: String(b.location || '').trim().slice(0, 140),
          surveyType: String(b.surveyType || '').trim().slice(0, 120),
          dateOfWork: String(b.dateOfWork || '').slice(0, 80),
          equipmentUsed: String(b.equipmentUsed || '').slice(0, 160),
          additionalInfo: String(b.additionalInfo || '').slice(0, 1000),
          focalPosition: String(b.focalPosition || 'center').slice(0, 40),
          assignedSections: JSON.stringify(sectionsList),
          mimeType: validation.mimeType,
          sizeBytes: validation.buffer.length,
          width: typeof b.width === 'number' ? b.width : null,
          height: typeof b.height === 'number' ? b.height : null,
          dataBase64: cleanBase64,
          imageUrl: null,
          isCover: Boolean(b.isCover),
          isDemo: false,
          visible: true,
          status: b.status === 'draft' ? 'draft' : 'published',
          sortOrder: existing.length + 1,
        })
        .returning({
          id: galleryImages.id,
          categoryId: galleryImages.categoryId,
          projectTitle: galleryImages.projectTitle,
          projectName: galleryImages.projectName,
          caption: galleryImages.caption,
          location: galleryImages.location,
          surveyType: galleryImages.surveyType,
          dateOfWork: galleryImages.dateOfWork,
          equipmentUsed: galleryImages.equipmentUsed,
          additionalInfo: galleryImages.additionalInfo,
          focalPosition: galleryImages.focalPosition,
          assignedSections: galleryImages.assignedSections,
          mimeType: galleryImages.mimeType,
          sizeBytes: galleryImages.sizeBytes,
          width: galleryImages.width,
          height: galleryImages.height,
          isCover: galleryImages.isCover,
          isDemo: galleryImages.isDemo,
          visible: galleryImages.visible,
          status: galleryImages.status,
          sortOrder: galleryImages.sortOrder,
          createdAt: galleryImages.createdAt,
        });

      await db.insert(adminActionLogs).values({
        adminUid: req.sqlUser!.uid,
        adminEmail: req.sqlUser!.email,
        action: 'GALLERY_UPLOAD',
        targetType: 'gallery_images',
        targetId: String(inserted[0].id),
        payloadSummary: `${projectTitle} (${validation.mimeType}, ${Math.round(validation.buffer.length / 1024)} KB)`,
      });

      emitRealtimeEvent('cms:updated', { scope: 'gallery' });
      res.status(201).json({
        image: {
          ...inserted[0],
          assignedSections: parseAssignedSections(inserted[0].assignedSections),
          imageUrl: `/api/media/gallery/${inserted[0].id}`,
        },
      });
    } catch (err) {
      console.error('Gallery upload failed:', err);
      res.status(500).json({ error: 'Image upload failed.' });
    }
  };

  app.post('/api/admin/gallery/upload', requireRole(ADMIN_ROLES), handleGalleryUpload);
  app.post('/api/admin/gallery/images', requireRole(ADMIN_ROLES), handleGalleryUpload);

  app.patch('/api/admin/gallery/images/:id', requireRole(ADMIN_ROLES), async (req: SessionRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Invalid image ID.' });
      return;
    }
    try {
      const existing = await db.select().from(galleryImages).where(eq(galleryImages.id, id)).limit(1);
      if (!existing.length) {
        res.status(404).json({ error: 'Image not found.' });
        return;
      }

      const b = req.body as Record<string, unknown>;
      const patch: Partial<typeof galleryImages.$inferInsert> = {};
      if (typeof b.categoryId === 'number' && Number.isFinite(b.categoryId)) patch.categoryId = b.categoryId;
      if (typeof b.projectTitle === 'string' && b.projectTitle.trim()) patch.projectTitle = b.projectTitle.trim().slice(0, 140);
      if (typeof b.projectName === 'string') patch.projectName = b.projectName.trim().slice(0, 140);
      if (typeof b.caption === 'string') patch.caption = b.caption.slice(0, 800);
      if (typeof b.location === 'string') patch.location = b.location.slice(0, 140);
      if (typeof b.surveyType === 'string') patch.surveyType = b.surveyType.slice(0, 120);
      if (typeof b.dateOfWork === 'string') patch.dateOfWork = b.dateOfWork.slice(0, 80);
      if (typeof b.equipmentUsed === 'string') patch.equipmentUsed = b.equipmentUsed.slice(0, 160);
      if (typeof b.additionalInfo === 'string') patch.additionalInfo = b.additionalInfo.slice(0, 1000);
      if (typeof b.focalPosition === 'string') patch.focalPosition = b.focalPosition.slice(0, 40);
      if (Array.isArray(b.assignedSections)) {
        patch.assignedSections = JSON.stringify(normalizeAssignedSectionsInput(b.assignedSections));
      }
      if (typeof b.visible === 'boolean') patch.visible = b.visible;
      if (typeof b.isDemo === 'boolean') patch.isDemo = b.isDemo;
      if (b.status === 'draft' || b.status === 'published') patch.status = b.status;
      if (typeof b.sortOrder === 'number') patch.sortOrder = b.sortOrder;

      if (typeof b.isCover === 'boolean') {
        if (b.isCover) {
          const catId = typeof b.categoryId === 'number' ? b.categoryId : existing[0].categoryId;
          await db.update(galleryImages).set({ isCover: false }).where(eq(galleryImages.categoryId, catId));
        }
        patch.isCover = b.isCover;
      }

      if (typeof b.imageBase64 === 'string' && b.imageBase64.trim()) {
        const validation = validateUploadedImageBuffer(b.imageBase64, String(b.mimeType || ''));
        if (!validation.ok) {
          res.status(400).json({ error: validation.error });
          return;
        }
        patch.dataBase64 = validation.buffer.toString('base64');
        patch.mimeType = validation.mimeType;
        patch.sizeBytes = validation.buffer.length;
        if (typeof b.width === 'number') patch.width = b.width;
        if (typeof b.height === 'number') patch.height = b.height;
        patch.isDemo = false;
      }

      const updated = await db
        .update(galleryImages)
        .set(patch)
        .where(eq(galleryImages.id, id))
        .returning({
          id: galleryImages.id,
          categoryId: galleryImages.categoryId,
          projectTitle: galleryImages.projectTitle,
          projectName: galleryImages.projectName,
          caption: galleryImages.caption,
          location: galleryImages.location,
          surveyType: galleryImages.surveyType,
          dateOfWork: galleryImages.dateOfWork,
          equipmentUsed: galleryImages.equipmentUsed,
          additionalInfo: galleryImages.additionalInfo,
          focalPosition: galleryImages.focalPosition,
          assignedSections: galleryImages.assignedSections,
          mimeType: galleryImages.mimeType,
          sizeBytes: galleryImages.sizeBytes,
          width: galleryImages.width,
          height: galleryImages.height,
          imageUrl: galleryImages.imageUrl,
          hasBinary: sql<boolean>`(${galleryImages.dataBase64} IS NOT NULL AND ${galleryImages.dataBase64} <> '')`,
          isCover: galleryImages.isCover,
          isDemo: galleryImages.isDemo,
          visible: galleryImages.visible,
          status: galleryImages.status,
          sortOrder: galleryImages.sortOrder,
          createdAt: galleryImages.createdAt,
        });

      mediaBinaryCache.delete(`gal:${id}`);
      emitRealtimeEvent('cms:updated', { scope: 'gallery' });
      const row = updated[0];
      res.json({
        image: {
          ...row,
          hasBinary: undefined,
          assignedSections: parseAssignedSections(row.assignedSections),
          imageUrl: row.hasBinary ? `/api/media/gallery/${row.id}` : row.imageUrl,
        },
      });
    } catch (err) {
      console.error('Update gallery image failed:', err);
      res.status(500).json({ error: 'Could not update image.' });
    }
  });

  app.delete('/api/admin/gallery/images/:id', requireRole(ADMIN_ROLES), async (req: SessionRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Invalid image ID.' });
      return;
    }
    try {
      await db.delete(galleryImages).where(eq(galleryImages.id, id));
      mediaBinaryCache.delete(`gal:${id}`);
      emitRealtimeEvent('cms:updated', { scope: 'gallery' });
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Could not delete gallery image.' });
    }
  });

  app.post('/api/admin/gallery/images/reorder', requireRole(ADMIN_ROLES), async (req: SessionRequest, res: Response) => {
    const body = req.body as { orderedIds?: number[] };
    if (!Array.isArray(body.orderedIds)) {
      res.status(400).json({ error: 'orderedIds array is required.' });
      return;
    }
    try {
      await Promise.all(
        body.orderedIds.map((imgId, idx) =>
          db.update(galleryImages).set({ sortOrder: idx + 1 }).where(eq(galleryImages.id, Number(imgId)))
        )
      );
      emitRealtimeEvent('cms:updated', { scope: 'gallery' });
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Failed to reorder gallery items.' });
    }
  });

  // -------------------------------------------------------------------------
  // Admin 5-Step Process CRUD + Photo Upload
  // -------------------------------------------------------------------------
  app.patch('/api/admin/process-steps/:id', requireRole(ADMIN_ROLES), async (req: SessionRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Invalid step ID.' });
      return;
    }
    try {
      const b = req.body as Record<string, unknown>;
      const patch: Partial<typeof processSteps.$inferInsert> = { updatedAt: new Date() };
      if (typeof b.stepNumber === 'number') patch.stepNumber = b.stepNumber;
      if (typeof b.title === 'string' && b.title.trim()) patch.title = b.title.trim().slice(0, 120);
      if (typeof b.subtitle === 'string') patch.subtitle = b.subtitle.slice(0, 200);
      if (typeof b.caption === 'string') patch.caption = b.caption.slice(0, 400);
      if (typeof b.detail === 'string') patch.detail = b.detail.slice(0, 1500);
      if (typeof b.visible === 'boolean') patch.visible = b.visible;
      if (typeof b.sortOrder === 'number') patch.sortOrder = b.sortOrder;

      if (typeof b.imageBase64 === 'string' && b.imageBase64.trim()) {
        const validation = validateUploadedImageBuffer(b.imageBase64, String(b.mimeType || ''));
        if (!validation.ok) {
          res.status(400).json({ error: validation.error });
          return;
        }
        patch.dataBase64 = validation.buffer.toString('base64');
        patch.mimeType = validation.mimeType;
        patch.isDemo = false;
      }

      const updated = await db
        .update(processSteps)
        .set(patch)
        .where(eq(processSteps.id, id))
        .returning({
          id: processSteps.id,
          stepNumber: processSteps.stepNumber,
          title: processSteps.title,
          subtitle: processSteps.subtitle,
          caption: processSteps.caption,
          detail: processSteps.detail,
          imageUrl: processSteps.imageUrl,
          hasBinary: sql<boolean>`(${processSteps.dataBase64} IS NOT NULL AND ${processSteps.dataBase64} <> '')`,
          isDemo: processSteps.isDemo,
          visible: processSteps.visible,
          sortOrder: processSteps.sortOrder,
          updatedAt: processSteps.updatedAt,
        });

      if (!updated.length) {
        res.status(404).json({ error: 'Process step not found.' });
        return;
      }
      mediaBinaryCache.delete(`proc:${id}`);
      emitRealtimeEvent('cms:updated', { scope: 'process' });
      const row = updated[0];
      res.json({
        step: {
          ...row,
          hasBinary: undefined,
          imageUrl: row.hasBinary ? `/api/media/process/${row.id}` : row.imageUrl,
        },
      });
    } catch (err) {
      console.error('Update process step failed:', err);
      res.status(500).json({ error: 'Could not update process step.' });
    }
  });

  app.post('/api/admin/process-steps/reorder', requireRole(ADMIN_ROLES), async (req: SessionRequest, res: Response) => {
    const body = req.body as { orderedIds?: number[] };
    if (!Array.isArray(body.orderedIds)) {
      res.status(400).json({ error: 'orderedIds array is required.' });
      return;
    }
    try {
      await Promise.all(
        body.orderedIds.map((stepId, idx) =>
          db
            .update(processSteps)
            .set({ sortOrder: idx + 1, stepNumber: idx + 1, updatedAt: new Date() })
            .where(eq(processSteps.id, Number(stepId)))
        )
      );
      emitRealtimeEvent('cms:updated', { scope: 'process' });
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Failed to reorder process steps.' });
    }
  });

  // -------------------------------------------------------------------------
  // Google Maps Server-Side Geocoding Proxy (prevents browser CORS issues)
  // -------------------------------------------------------------------------
  app.get('/api/gis/geocode', checkRateLimit, async (req: Request, res: Response) => {
    const address = String(req.query.address || '').trim().slice(0, 240);
    if (!address) {
      res.status(400).json({ error: 'Search query (address) is required.' });
      return;
    }
    const apiKey = process.env.VITE_GOOGLE_MAPS_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({ error: 'Google Maps API key is not configured on the server.' });
      return;
    }

    try {
      const url = new URL('https://maps.googleapis.com/maps/api/geocode/json');
      url.searchParams.set('address', address);
      url.searchParams.set('region', 'in');
      url.searchParams.set('key', apiKey);

      const upstream = await fetch(url.toString(), { signal: AbortSignal.timeout(8_000) });
      const data = (await upstream.json()) as {
        status?: string;
        error_message?: string;
        results?: Array<{
          formatted_address: string;
          place_id: string;
          geometry?: { location?: { lat: number; lng: number } };
          types?: string[];
        }>;
      };

      if (data.status === 'OVER_QUERY_LIMIT') {
        res.status(429).json({ error: 'Google Maps quota exceeded temporarily.', status: data.status });
        return;
      }
      if (data.status === 'REQUEST_DENIED') {
        res.status(502).json({
          error: data.error_message || 'Google Geocoding API request denied.',
          status: data.status,
        });
        return;
      }

      const results = (data.results || [])
        .filter((r) => r.geometry?.location)
        .slice(0, 6)
        .map((r) => ({
          formattedAddress: r.formatted_address,
          placeId: r.place_id,
          lat: r.geometry!.location!.lat,
          lng: r.geometry!.location!.lng,
          types: r.types || [],
        }));

      res.json({ status: data.status || 'OK', results });
    } catch (err) {
      console.error('Geocode proxy error:', err);
      res.status(502).json({ error: 'Could not reach Google Geocoding service.' });
    }
  });

  app.get('/api/gis/reverse-geocode', checkRateLimit, async (req: Request, res: Response) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      res.status(400).json({ error: 'Valid lat and lng coordinates are required.' });
      return;
    }
    const apiKey = process.env.VITE_GOOGLE_MAPS_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({ error: 'Google Maps API key is not configured on the server.' });
      return;
    }

    try {
      const url = new URL('https://maps.googleapis.com/maps/api/geocode/json');
      url.searchParams.set('latlng', `${lat},${lng}`);
      url.searchParams.set('key', apiKey);

      const upstream = await fetch(url.toString(), { signal: AbortSignal.timeout(8_000) });
      const data = (await upstream.json()) as {
        status?: string;
        results?: Array<{ formatted_address: string; place_id: string }>;
      };

      res.json({
        status: data.status || 'OK',
        formattedAddress: data.results?.[0]?.formatted_address || `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
        placeId: data.results?.[0]?.place_id || null,
      });
    } catch {
      res.status(502).json({ error: 'Reverse geocoding failed.' });
    }
  });

  // -------------------------------------------------------------------------
  // SurveyGPT Dedicated Site Document / Plan Image & Multi-Page PDF Analyzer
  // -------------------------------------------------------------------------
  app.post('/api/ai/analyze-document', checkRateLimit, async (req: Request, res: Response) => {
    const b = req.body as {
      fileName?: string;
      mimeType?: string;
      fileBase64?: string;
      notes?: string;
      language?: string;
    };

    const fileName = String(b.fileName || 'uploaded-document').trim().slice(0, 140);
    if (!b.fileBase64) {
      res.status(400).json({ error: 'Please upload a JPG, PNG, or PDF document.' });
      return;
    }

    const validation = validateSurveyDocumentBuffer(b.fileBase64);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const ai = getSharedGeminiClient();
    if (!ai) {
      res.status(503).json({ error: 'AI service requires GEMINI_API_KEY on the server.' });
      return;
    }

    const caller = await resolveUserFromRequest(req as SessionRequest).catch(() => null);
    const cleanB64 = validation.buffer.toString('base64');
    const lang = b.language === 'mr' ? 'Marathi (मराठी)' : b.language === 'hi' ? 'Hindi (हिन्दी)' : 'English';

    const mediaPart =
      validation.mimeType === 'application/pdf'
        ? { type: 'document' as const, mime_type: 'application/pdf', data: cleanB64 }
        : { type: 'image' as const, mime_type: validation.mimeType, data: cleanB64 };

    const userPrompt = [
      `Analyze this uploaded land surveying / site document ("${fileName}").`,
      b.notes ? `Client context note: ${String(b.notes).slice(0, 500)}` : '',
      `Respond in clear plain ${lang} with NO raw markdown symbols (no **, no ##, no code ticks).`,
      'Examine carefully: what type of document it appears to be (e.g. 7/12 extract, village map / gut map, site layout drawing, CAD/PDF blueprint, or site photograph), visible survey numbers / parcel shapes / dimensions / road access / landmarks, missing measurements or scale/north arrow/datum notes, and practical next steps for S.R. Associates field survey.',
      'STRICT HONESTY: If text, numbers, scale, or boundary lines are blurry, cut off, or absent, state explicitly that they are not clearly visible rather than guessing.',
    ]
      .filter(Boolean)
      .join('\n');

    const disclaimer =
      'Preliminary AI observation only. Accurate legal demarcation, area certification, and site layout require physical Total Station or GNSS/RTK field surveying and authorized verification by S.R. Associates.';

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 35_000);

      const interaction = await Promise.race([
        ai.interactions.create({
          model: 'gemini-3.5-flash-lite',
          store: false,
          generation_config: { thinking_level: 'minimal' },
          system_instruction:
            'You are the Document & Site Analysis Specialist for S.R. Associates Land Surveyors (Daund, Pune). Extract only genuinely observable facts from the uploaded document/image/PDF and highlight missing engineering details. Do NOT use markdown syntax like ** or ## in field values. Never fabricate illegible numbers or claim legal boundary certainty.',
          input: [mediaPart, { type: 'text', text: userPrompt }],
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                documentOverview: { type: 'string' },
                visibleBoundaryConditions: { type: 'array', items: { type: 'string' } },
                identifiedFeatures: { type: 'array', items: { type: 'string' } },
                possibleObservations: { type: 'array', items: { type: 'string' } },
                missingInformation: { type: 'array', items: { type: 'string' } },
                recommendedNextSteps: { type: 'array', items: { type: 'string' } },
              },
              required: [
                'documentOverview',
                'visibleBoundaryConditions',
                'identifiedFeatures',
                'possibleObservations',
                'missingInformation',
                'recommendedNextSteps',
              ],
            },
          },
        }),
        new Promise<never>((_, reject) =>
          controller.signal.addEventListener('abort', () => reject(new Error('DOCUMENT_ANALYSIS_TIMEOUT')))
        ),
      ]).finally(() => clearTimeout(timeout));

      const rawText = (interaction.output_text || '{}').trim();
      const parsed = JSON.parse(rawText) as {
        documentOverview?: string;
        visibleBoundaryConditions?: string[];
        identifiedFeatures?: string[];
        possibleObservations?: string[];
        missingInformation?: string[];
        recommendedNextSteps?: string[];
      };

      const analysis = {
        fileName,
        mimeType: validation.mimeType,
        sizeBytes: validation.buffer.length,
        documentOverview: parsed.documentOverview || 'Uploaded document reviewed for preliminary survey context.',
        visibleBoundaryConditions: Array.isArray(parsed.visibleBoundaryConditions) ? parsed.visibleBoundaryConditions : [],
        identifiedFeatures: Array.isArray(parsed.identifiedFeatures) ? parsed.identifiedFeatures : [],
        possibleObservations: Array.isArray(parsed.possibleObservations) ? parsed.possibleObservations : [],
        missingInformation: Array.isArray(parsed.missingInformation) ? parsed.missingInformation : [],
        recommendedNextSteps: Array.isArray(parsed.recommendedNextSteps)
          ? parsed.recommendedNextSteps
          : ['Share physical access details and schedule an S.R. Associates Total Station or GNSS/RTK field visit.'],
        disclaimer,
      };

      const saved = await db
        .insert(surveyDocumentAnalyses)
        .values({
          userId: caller?.id ?? null,
          uploadedByUid: caller?.uid || `guest_${crypto.randomBytes(4).toString('hex')}`,
          fileName: analysis.fileName,
          mimeType: analysis.mimeType,
          sizeBytes: analysis.sizeBytes,
          overviewJson: JSON.stringify(analysis.documentOverview),
          boundaryConditionsJson: JSON.stringify(analysis.visibleBoundaryConditions),
          featuresJson: JSON.stringify(analysis.identifiedFeatures),
          observationsJson: JSON.stringify(analysis.possibleObservations),
          missingInfoJson: JSON.stringify(analysis.missingInformation),
          nextStepsJson: JSON.stringify(analysis.recommendedNextSteps),
          disclaimer,
        })
        .returning({ id: surveyDocumentAnalyses.id, createdAt: surveyDocumentAnalyses.createdAt });

      res.json({
        analysis: {
          id: saved[0]?.id,
          createdAt: saved[0]?.createdAt,
          ...analysis,
        },
      });
    } catch (err) {
      console.error('Document analysis error:', err);
      const isTimeout = err instanceof Error && err.message.includes('TIMEOUT');
      res.status(isTimeout ? 504 : 502).json({
        error: isTimeout
          ? 'Document analysis timed out. Please try a clearer or smaller PDF/image.'
          : 'Could not analyze uploaded document right now.',
      });
    }
  });

  app.get('/api/ai/document-analyses', async (req: Request, res: Response) => {
    const caller = await resolveUserFromRequest(req as SessionRequest).catch(() => null);
    if (!caller) {
      res.json({ analyses: [] });
      return;
    }
    try {
      const rows = await db
        .select()
        .from(surveyDocumentAnalyses)
        .where(eq(surveyDocumentAnalyses.uploadedByUid, caller.uid))
        .orderBy(desc(surveyDocumentAnalyses.id))
        .limit(12);

      res.json({
        analyses: rows.map((r) => ({
          id: r.id,
          fileName: r.fileName,
          mimeType: r.mimeType,
          sizeBytes: r.sizeBytes,
          documentOverview: JSON.parse(r.overviewJson) as string,
          visibleBoundaryConditions: JSON.parse(r.boundaryConditionsJson) as string[],
          identifiedFeatures: JSON.parse(r.featuresJson) as string[],
          possibleObservations: JSON.parse(r.observationsJson) as string[],
          missingInformation: JSON.parse(r.missingInfoJson) as string[],
          recommendedNextSteps: JSON.parse(r.nextStepsJson) as string[],
          disclaimer: r.disclaimer,
          createdAt: r.createdAt,
        })),
      });
    } catch {
      res.status(500).json({ error: 'Could not load document analysis history.' });
    }
  });

  // ---------------------------------------------------------------------------
  // Genuine Equipment 3D Model (.glb / .gltf) Persistent PostgreSQL Storage
  // ---------------------------------------------------------------------------
  const MAX_MODEL_BYTES = 16 * 1024 * 1024;

  function parseInstrumentParam(raw: unknown): 'sokkia' | 'leica' | 'trimble' | null {
    const val = String(raw || '').toLowerCase();
    if (val === 'sokkia' || val === 'leica' || val === 'trimble') return val;
    return null;
  }

  function sanitizeModelFilename(
    raw: string,
    instrument: 'sokkia' | 'leica' | 'trimble',
    ext: 'glb' | 'gltf'
  ): string {
    const base = raw
      .replace(/[/\\]/g, '')
      .replace(/[^a-zA-Z0-9._-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80);
    if (!base) return `${instrument}-model.${ext}`;
    const lower = base.toLowerCase();
    if (lower.endsWith(`.${ext}`)) return base;
    return `${base.replace(/\.(glb|gltf)$/i, '')}.${ext}`;
  }

  // Public metadata endpoint (never returns binary base64)
  app.get('/api/equipment/models', async (_req: Request, res: Response) => {
    try {
      const rows = await db
        .select({
          instrument: equipmentModels.instrument,
          filename: equipmentModels.filename,
          format: equipmentModels.format,
          mimeType: equipmentModels.mimeType,
          sizeBytes: equipmentModels.sizeBytes,
          updatedAt: equipmentModels.updatedAt,
        })
        .from(equipmentModels);

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        models: rows.map((row) => ({
          instrument: row.instrument,
          filename: row.filename,
          format: row.format,
          mimeType: row.mimeType,
          sizeBytes: row.sizeBytes,
          updatedAt: row.updatedAt,
          url: `/api/equipment/models/${row.instrument}?v=${new Date(row.updatedAt).getTime()}`,
        })),
      });
    } catch (err) {
      console.error('List 3D models error:', err);
      res.status(500).json({ error: 'Could not load 3D model records.' });
    }
  });

  app.post(
    '/api/admin/equipment/model/:instrument',
    requireRole(ADMIN_ROLES),
    express.raw({
      type: () => true,
      limit: '16mb',
    }),
    async (req: SessionRequest, res: Response) => {
      const instrument = parseInstrumentParam(req.params.instrument);
      if (!instrument) {
        res.status(400).json({ error: 'Invalid instrument identifier. Use sokkia, leica, or trimble.' });
        return;
      }
      const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (buf.length < 16) {
        res.status(400).json({ error: 'Uploaded file is empty or too small to be a valid 3D model.' });
        return;
      }
      if (buf.length > MAX_MODEL_BYTES) {
        res.status(400).json({ error: '3D model must be 16 MB or smaller.' });
        return;
      }

      const origHeader = String(req.headers['x-model-filename'] || '');
      let decodedHeader = origHeader;
      try {
        decodedHeader = decodeURIComponent(origHeader);
      } catch {
        decodedHeader = origHeader;
      }
      const origLower = decodedHeader.toLowerCase();
      const contentTypeHeader = String(req.headers['content-type'] || '').toLowerCase();
      const isGlbMagic = buf.subarray(0, 4).toString('ascii') === 'glTF';
      let ext: 'glb' | 'gltf' | null = null;

      if (isGlbMagic) {
        ext = 'glb';
      } else if (
        origLower.endsWith('.gltf') ||
        contentTypeHeader.includes('gltf+json') ||
        contentTypeHeader.includes('json')
      ) {
        try {
          const parsed = JSON.parse(buf.toString('utf8')) as { asset?: { version?: string } };
          if (parsed && typeof parsed === 'object' && typeof parsed.asset?.version === 'string') {
            ext = 'gltf';
          }
        } catch {
          ext = null;
        }
      }

      if (!ext) {
        res.status(400).json({
          error: 'Invalid 3D model file. Please upload a genuine binary .glb or valid JSON .gltf file.',
        });
        return;
      }

      const filename = sanitizeModelFilename(decodedHeader, instrument, ext);
      const mimeType = ext === 'glb' ? 'model/gltf-binary' : 'model/gltf+json';
      const now = new Date();
      const dataBase64 = buf.toString('base64');

      try {
        await db
          .insert(equipmentModels)
          .values({
            instrument,
            filename,
            format: ext,
            mimeType,
            sizeBytes: buf.length,
            dataBase64,
            uploadedByUid: req.sqlUser?.uid || null,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: equipmentModels.instrument,
            set: {
              filename,
              format: ext,
              mimeType,
              sizeBytes: buf.length,
              dataBase64,
              uploadedByUid: req.sqlUser?.uid || null,
              updatedAt: now,
            },
          });

        const url = `/api/equipment/models/${instrument}?v=${now.getTime()}`;

        await db.insert(adminActionLogs).values({
          adminUid: req.sqlUser!.uid,
          adminEmail: req.sqlUser!.email,
          action: 'UPLOAD_EQUIPMENT_MODEL',
          targetType: 'equipment_model',
          targetId: instrument,
          payloadSummary: `${filename} (${Math.round(buf.length / 1024)} KB, persisted in DB)`,
        });

        emitRealtimeEvent('cms:updated', { scope: 'equipment', instrument });

        res.json({
          ok: true,
          url,
          filename,
          sizeBytes: buf.length,
          format: ext,
          mimeType,
          updatedAt: now.toISOString(),
          instrument,
        });
      } catch (err) {
        console.error('Upload 3D model error:', err);
        res.status(500).json({ error: 'Could not persist uploaded 3D model to database.' });
      }
    }
  );

  app.delete(
    '/api/admin/equipment/model/:instrument',
    requireRole(ADMIN_ROLES),
    async (req: SessionRequest, res: Response) => {
      const instrument = parseInstrumentParam(req.params.instrument);
      if (!instrument) {
        res.status(400).json({ error: 'Invalid instrument identifier.' });
        return;
      }
      try {
        await db.delete(equipmentModels).where(eq(equipmentModels.instrument, instrument));
        await db.insert(adminActionLogs).values({
          adminUid: req.sqlUser!.uid,
          adminEmail: req.sqlUser!.email,
          action: 'DELETE_EQUIPMENT_MODEL',
          targetType: 'equipment_model',
          targetId: instrument,
          payloadSummary: `Deleted persisted 3D model for ${instrument}`,
        });
        emitRealtimeEvent('cms:updated', { scope: 'equipment', instrument });
        res.json({ ok: true });
      } catch (err) {
        console.error('Delete 3D model error:', err);
        res.status(500).json({ error: 'Could not remove 3D model.' });
      }
    }
  );

  app.get('/api/equipment/models/:name', async (req: Request, res: Response) => {
    const rawName = String(req.params.name || '').trim().toLowerCase();
    let instrument: 'sokkia' | 'leica' | 'trimble' | null = null;
    if (rawName === 'sokkia' || rawName.startsWith('sokkia-')) instrument = 'sokkia';
    else if (rawName === 'leica' || rawName.startsWith('leica-')) instrument = 'leica';
    else if (rawName === 'trimble' || rawName.startsWith('trimble-')) instrument = 'trimble';

    if (!instrument) {
      res.status(404).json({ error: 'Model not found.' });
      return;
    }

    try {
      const rows = await db
        .select({
          filename: equipmentModels.filename,
          mimeType: equipmentModels.mimeType,
          format: equipmentModels.format,
          dataBase64: equipmentModels.dataBase64,
          updatedAt: equipmentModels.updatedAt,
        })
        .from(equipmentModels)
        .where(eq(equipmentModels.instrument, instrument))
        .limit(1);

      const row = rows[0];
      if (!row || !row.dataBase64) {
        res.status(404).json({ error: 'No 3D model uploaded yet for this instrument.' });
        return;
      }

      const buf = Buffer.from(row.dataBase64, 'base64');
      const etag = `"model-${instrument}-${new Date(row.updatedAt).getTime()}"`;
      res.setHeader('ETag', etag);
      res.setHeader('Cache-Control', 'public, max-age=3600, must-revalidate');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader(
        'Content-Type',
        row.mimeType || (row.format === 'glb' ? 'model/gltf-binary' : 'model/gltf+json')
      );
      if (req.headers['if-none-match'] === etag) {
        res.status(304).end();
        return;
      }
      res.send(buf);
    } catch (err) {
      console.error('Serve 3D model error:', err);
      res.status(500).json({ error: 'Failed to retrieve 3D model.' });
    }
  });

  // -------------------------------------------------------------------------
  // Public & Admin Survey Projects Portfolio (independent from Gallery)
  // -------------------------------------------------------------------------
  interface PublicProjectRow {
    id: number;
    title: string;
    project_type: string;
    location: string;
    description: string;
    site_images_json: string;
    published: boolean;
    sort_order: number;
    created_at: string;
    updated_at: string;
  }

  const sanitizeProjectMediaList = (raw: unknown) => {
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((item): item is { url: string; caption?: string; storagePath?: string } =>
        Boolean(item && typeof (item as { url?: unknown }).url === 'string')
      )
      .map((item) => ({
        url: String(item.url).trim(),
        caption: typeof item.caption === 'string' ? item.caption.trim().slice(0, 240) : '',
        ...(typeof item.storagePath === 'string' && item.storagePath.trim()
          ? { storagePath: item.storagePath.trim() }
          : {}),
      }))
      .filter((item) => item.url.length > 0 && !item.url.startsWith('data:'));
  };

  const normalizeProjectStatus = (raw: unknown): 'Completed' | 'Ongoing' | 'Planned' => {
    const s = String(raw || '').trim().toLowerCase();
    if (s === 'ongoing' || s === 'in progress') return 'Ongoing';
    if (s === 'planned' || s === 'upcoming') return 'Planned';
    return 'Completed';
  };

  const parseProjectPayloadEnvelope = (rawJson: string | null | undefined) => {
    let siteImages: Array<{ url: string; caption?: string; storagePath?: string }> = [];
    let videos: Array<{ url: string; caption?: string; storagePath?: string }> = [];
    let projectDate = '';
    let status: 'Completed' | 'Ongoing' | 'Planned' = 'Completed';
    let technicalDetails = '';
    try {
      const parsed = JSON.parse(rawJson || '[]') as unknown;
      if (Array.isArray(parsed)) {
        siteImages = sanitizeProjectMediaList(parsed);
      } else if (parsed && typeof parsed === 'object') {
        const obj = parsed as Record<string, unknown>;
        siteImages = sanitizeProjectMediaList(obj.images);
        videos = sanitizeProjectMediaList(obj.videos);
        const meta = (obj.meta && typeof obj.meta === 'object' ? obj.meta : {}) as Record<string, unknown>;
        projectDate = typeof meta.projectDate === 'string' ? meta.projectDate.trim().slice(0, 60) : '';
        status = normalizeProjectStatus(meta.status);
        technicalDetails =
          typeof meta.technicalDetails === 'string' ? meta.technicalDetails.trim().slice(0, 1200) : '';
      }
    } catch {
      siteImages = [];
    }
    return { siteImages, videos, projectDate, status, technicalDetails };
  };

  const normalizeProjectRow = (row: PublicProjectRow) => {
    const env = parseProjectPayloadEnvelope(row.site_images_json);
    return {
      id: Number(row.id),
      title: String(row.title || ''),
      projectType: String(row.project_type || 'Boundary Measurement'),
      location: String(row.location || ''),
      description: String(row.description || ''),
      siteImages: env.siteImages,
      videos: env.videos,
      projectDate: env.projectDate,
      status: env.status,
      technicalDetails: env.technicalDetails,
      published: Boolean(row.published),
      sortOrder: Number(row.sort_order || 0),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  };

  const encodeProjectPayloadEnvelope = (env: {
    siteImages: Array<{ url: string; caption?: string; storagePath?: string }>;
    videos: Array<{ url: string; caption?: string; storagePath?: string }>;
    projectDate: string;
    status: 'Completed' | 'Ongoing' | 'Planned';
    technicalDetails: string;
  }) => {
    const hasMeta =
      env.videos.length > 0 ||
      Boolean(env.projectDate) ||
      env.status !== 'Completed' ||
      Boolean(env.technicalDetails);
    if (!hasMeta) {
      return JSON.stringify(env.siteImages);
    }
    return JSON.stringify({
      images: env.siteImages,
      videos: env.videos,
      meta: {
        projectDate: env.projectDate,
        status: env.status,
        technicalDetails: env.technicalDetails,
      },
    });
  };

  app.get('/api/public/survey-projects', async (_req: Request, res: Response) => {
    try {
      const { ensureOperationalSchema } = await import('../db/ensureSchema.ts');
      await ensureOperationalSchema();
      const result = await db.execute(sql`
        SELECT id, title, project_type, location, description, site_images_json, published, sort_order, created_at, updated_at
        FROM public_survey_projects
        WHERE published = true
        ORDER BY sort_order ASC, created_at DESC;
      `);
      const projects = (result.rows as unknown as PublicProjectRow[]).map(normalizeProjectRow);
      res.json({ projects });
    } catch (err) {
      console.error('Public survey projects load error:', err);
      res.json({ projects: [] });
    }
  });

  app.get('/api/admin/survey-projects', requireRole(ADMIN_ROLES), async (_req: SessionRequest, res: Response) => {
    try {
      const { ensureOperationalSchema } = await import('../db/ensureSchema.ts');
      await ensureOperationalSchema();
      const result = await db.execute(sql`
        SELECT id, title, project_type, location, description, site_images_json, published, sort_order, created_at, updated_at
        FROM public_survey_projects
        ORDER BY sort_order ASC, created_at DESC;
      `);
      const projects = (result.rows as unknown as PublicProjectRow[]).map(normalizeProjectRow);
      res.json({ projects });
    } catch (err) {
      console.error('Admin survey projects load error:', err);
      res.status(500).json({ error: 'Could not load survey projects.' });
    }
  });

  app.post('/api/admin/survey-projects', requireRole(ADMIN_ROLES), async (req: SessionRequest, res: Response) => {
    try {
      const { ensureOperationalSchema } = await import('../db/ensureSchema.ts');
      await ensureOperationalSchema();
      const b = req.body as Record<string, unknown>;
      const title = String(b.title || '').trim().slice(0, 160);
      if (!title) {
        res.status(400).json({ error: 'Project title is required.' });
        return;
      }
      const projectType = String(b.projectType || 'Boundary Measurement').trim().slice(0, 120);
      const location = String(b.location || '').trim().slice(0, 200);
      const description = String(b.description || '').trim().slice(0, 2400);
      const published = b.published === undefined ? true : Boolean(b.published);
      const cleanImgs = sanitizeProjectMediaList(b.siteImages);
      const cleanVideos = sanitizeProjectMediaList(b.videos);
      const projectDate = typeof b.projectDate === 'string' ? b.projectDate.trim().slice(0, 60) : '';
      const status = normalizeProjectStatus(b.status);
      const technicalDetails =
        typeof b.technicalDetails === 'string' ? b.technicalDetails.trim().slice(0, 1200) : '';
      const encoded = encodeProjectPayloadEnvelope({
        siteImages: cleanImgs,
        videos: cleanVideos,
        projectDate,
        status,
        technicalDetails,
      });
      const countRes = await db.execute(sql`SELECT count(*)::int AS cnt FROM public_survey_projects;`);
      const nextOrder = Number((countRes.rows?.[0] as { cnt?: unknown } | undefined)?.cnt || 0) * 10 + 10;
      const inserted = await db.execute(sql`
        INSERT INTO public_survey_projects (title, project_type, location, description, site_images_json, published, sort_order)
        VALUES (${title}, ${projectType}, ${location}, ${description}, ${encoded}, ${published}, ${nextOrder})
        RETURNING id, title, project_type, location, description, site_images_json, published, sort_order, created_at, updated_at;
      `);
      emitRealtimeEvent('cms:updated', { scope: 'survey_projects' });
      res.status(201).json({ project: normalizeProjectRow(inserted.rows[0] as unknown as PublicProjectRow) });
    } catch (err) {
      console.error('Create survey project error:', err);
      res.status(500).json({ error: 'Could not create survey project.' });
    }
  });

  app.patch('/api/admin/survey-projects/:id', requireRole(ADMIN_ROLES), async (req: SessionRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid project ID.' });
      return;
    }
    try {
      const { ensureOperationalSchema } = await import('../db/ensureSchema.ts');
      await ensureOperationalSchema();
      const existingRes = await db.execute(sql`
        SELECT id, title, project_type, location, description, site_images_json, published, sort_order, created_at, updated_at
        FROM public_survey_projects WHERE id = ${id} LIMIT 1;
      `);
      if (!existingRes.rows.length) {
        res.status(404).json({ error: 'Survey project not found.' });
        return;
      }
      const prev = existingRes.rows[0] as unknown as PublicProjectRow;
      const prevEnv = parseProjectPayloadEnvelope(prev.site_images_json);
      const b = req.body as Record<string, unknown>;
      const title = typeof b.title === 'string' && b.title.trim() ? b.title.trim().slice(0, 160) : prev.title;
      const projectType = typeof b.projectType === 'string' && b.projectType.trim() ? b.projectType.trim().slice(0, 120) : prev.project_type;
      const location = typeof b.location === 'string' ? b.location.trim().slice(0, 200) : prev.location;
      const description = typeof b.description === 'string' ? b.description.trim().slice(0, 2400) : prev.description;
      const published = typeof b.published === 'boolean' ? b.published : Boolean(prev.published);
      const sortOrder = typeof b.sortOrder === 'number' && Number.isFinite(b.sortOrder) ? b.sortOrder : Number(prev.sort_order || 0);
      const siteImages = Array.isArray(b.siteImages) ? sanitizeProjectMediaList(b.siteImages) : prevEnv.siteImages;
      const videos = Array.isArray(b.videos) ? sanitizeProjectMediaList(b.videos) : prevEnv.videos;
      const projectDate = typeof b.projectDate === 'string' ? b.projectDate.trim().slice(0, 60) : prevEnv.projectDate;
      const status = typeof b.status === 'string' ? normalizeProjectStatus(b.status) : prevEnv.status;
      const technicalDetails =
        typeof b.technicalDetails === 'string'
          ? b.technicalDetails.trim().slice(0, 1200)
          : prevEnv.technicalDetails;
      const siteImagesJson = encodeProjectPayloadEnvelope({
        siteImages,
        videos,
        projectDate,
        status,
        technicalDetails,
      });
      const updated = await db.execute(sql`
        UPDATE public_survey_projects
        SET title = ${title},
            project_type = ${projectType},
            location = ${location},
            description = ${description},
            site_images_json = ${siteImagesJson},
            published = ${published},
            sort_order = ${sortOrder},
            updated_at = now()
        WHERE id = ${id}
        RETURNING id, title, project_type, location, description, site_images_json, published, sort_order, created_at, updated_at;
      `);
      emitRealtimeEvent('cms:updated', { scope: 'survey_projects' });
      res.json({ project: normalizeProjectRow(updated.rows[0] as unknown as PublicProjectRow) });
    } catch (err) {
      console.error('Update survey project error:', err);
      res.status(500).json({ error: 'Could not update survey project.' });
    }
  });

  app.delete('/api/admin/survey-projects/:id', requireRole(ADMIN_ROLES), async (req: SessionRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid project ID.' });
      return;
    }
    try {
      const { ensureOperationalSchema } = await import('../db/ensureSchema.ts');
      await ensureOperationalSchema();
      await db.execute(sql`DELETE FROM public_survey_projects WHERE id = ${id};`);
      emitRealtimeEvent('cms:updated', { scope: 'survey_projects' });
      res.json({ ok: true });
    } catch (err) {
      console.error('Delete survey project error:', err);
      res.status(500).json({ error: 'Could not delete survey project.' });
    }
  });

  app.post('/api/admin/survey-projects/reorder', requireRole(ADMIN_ROLES), async (req: SessionRequest, res: Response) => {
    const orderedIds = Array.isArray((req.body as { orderedIds?: unknown }).orderedIds)
      ? ((req.body as { orderedIds: unknown[] }).orderedIds.map(Number).filter((n) => Number.isFinite(n) && n > 0))
      : [];
    try {
      const { ensureOperationalSchema } = await import('../db/ensureSchema.ts');
      await ensureOperationalSchema();
      for (let i = 0; i < orderedIds.length; i += 1) {
        await db.execute(sql`
          UPDATE public_survey_projects SET sort_order = ${(i + 1) * 10}, updated_at = now() WHERE id = ${orderedIds[i]};
        `);
      }
      emitRealtimeEvent('cms:updated', { scope: 'survey_projects' });
      res.json({ ok: true });
    } catch (err) {
      console.error('Reorder survey projects error:', err);
      res.status(500).json({ error: 'Could not reorder survey projects.' });
    }
  });
}
