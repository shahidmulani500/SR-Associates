import crypto from 'node:crypto';
import type { Express, Request, RequestHandler, Response } from 'express';
import { asc, desc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  adminActionLogs,
  cmsRevisions,
  cmsSections,
  cmsSiteConfig,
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
}

export const DEFAULT_CMS_SITE_CONFIG: CmsSiteConfigPayload = {
  heroEyebrow: 'DAUND · PUNE DISTRICT · PRIVATE LAND SURVEYORS',
  heroHeadline: 'Precision Land Surveying. From Field to Verified Drawing.',
  heroSubheadline:
    'Boundary demarcation, contour mapping, layout marking, road & canal levelling, and GIS deliverables executed with Trimble GPS R12i GNSS/RTK and Leica Total Station 16.',
  heroPrimaryCta: 'Get a Free Quote',
  heroSecondaryCta: 'Explore Our Work',
  heroMetaNote:
    'Amir Mulani & Team · Roshan Manzil, Patil Chowk, Lingali, Daund · Mon–Sun 9 AM – 6 PM',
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
    slug: 'boundary-survey',
    title: 'Boundary Survey',
    description: 'Perimeter corner verification, encroachment checks, and field pegging references.',
    sortOrder: 1,
  },
  {
    slug: 'topographical-survey',
    title: 'Topographical Survey',
    description: 'Natural terrain relief, existing structures, trees, utilities, and drainage mapping.',
    sortOrder: 2,
  },
  {
    slug: 'land-measurement',
    title: 'Land Measurement',
    description: 'Plot extent measurement in Guntha, Acre, Hectare, Sq.m, and Sq.ft with traverse closure.',
    sortOrder: 3,
  },
  {
    slug: 'total-station-survey',
    title: 'Total Station Survey',
    description: 'High-precision Leica TS16 angular and EDM optical traversing under tree canopy and urban plots.',
    sortOrder: 4,
  },
  {
    slug: 'gps-dgps-survey',
    title: 'GPS & DGPS Survey',
    description: 'Trimble GPS R12i multi-constellation GNSS/RTK control networks and tilt-compensated observations.',
    sortOrder: 5,
  },
  {
    slug: 'construction-site-survey',
    title: 'Construction Site Survey',
    description: 'Column centerlines, footing grids, plinth RL checks, and structural alignment verification.',
    sortOrder: 6,
  },
  {
    slug: 'contour-survey',
    title: 'Contour Survey',
    description: 'Elevation isolines, spot levels, watershed grading, and earthwork volume surface models.',
    sortOrder: 7,
  },
  {
    slug: 'gis-mapping',
    title: 'GIS Mapping',
    description: 'Spatial GeoJSON, KML, DXF, and coordinate-referenced CAD/GIS deliverable preparation.',
    sortOrder: 8,
  },
  {
    slug: 'field-team-operations',
    title: 'Field Team Operations',
    description: 'On-site deployment, prism stationing, base-rover setup, and client walkthroughs.',
    sortOrder: 9,
  },
];

const SEED_GALLERY_TEMPLATES: Array<{
  categorySlug: string;
  projectTitle: string;
  caption: string;
  location: string;
  imageUrl: string;
  isCover: boolean;
}> = [
  {
    categorySlug: 'boundary-survey',
    projectTitle: 'Agricultural & Plot Boundary Template',
    caption: 'Sample template visual — replace in Admin CMS with verified S.R. Associates field photographs.',
    location: 'Daund Taluka (Sample Template)',
    imageUrl: '/assets/aistudio/image_3_c3acd1b2.png',
    isCover: true,
  },
  {
    categorySlug: 'topographical-survey',
    projectTitle: 'Topographic Relief & Drainage Template',
    caption: 'Sample template visual — hillside spot levels and existing terrain capture.',
    location: 'Pune District (Sample Template)',
    imageUrl: '/assets/aistudio/image_5_48b77bfa.png',
    isCover: true,
  },
  {
    categorySlug: 'land-measurement',
    projectTitle: 'Plot Area & Traverse Template',
    caption: 'Sample template visual — replace with approved client-cleared field photos.',
    location: 'Maharashtra Region (Sample Template)',
    imageUrl: '/images/step-1-site-visit.jpg',
    isCover: true,
  },
  {
    categorySlug: 'total-station-survey',
    projectTitle: 'Optical Prism & Total Station Studio',
    caption: 'Sample instrument template — Leica Total Station class setup for millimeter angle & EDM readings.',
    location: 'Instrument Reference (Sample)',
    imageUrl: '/assets/aistudio/image_2_8a7318ee.png',
    isCover: true,
  },
  {
    categorySlug: 'gps-dgps-survey',
    projectTitle: 'GNSS / RTK Tilt-Compensated Rover',
    caption: 'Sample instrument template — Trimble R12i class carbon rover rod for rapid control surveys.',
    location: 'Instrument Reference (Sample)',
    imageUrl: '/assets/aistudio/image_1_93b6a7a1.png',
    isCover: true,
  },
  {
    categorySlug: 'construction-site-survey',
    projectTitle: 'Structural Grade & Deck Stakeout Template',
    caption: 'Sample engineering template — centerline prism checks on structural concrete works.',
    location: 'Infrastructure Reference (Sample)',
    imageUrl: '/assets/aistudio/image_4_ee0d7327.png',
    isCover: true,
  },
  {
    categorySlug: 'contour-survey',
    projectTitle: 'Digital Terrain Contour Mesh Template',
    caption: 'Sample elevation wireframe — continuous surface contour isolines for grading planning.',
    location: 'Terrain Model Reference (Sample)',
    imageUrl: '/assets/aistudio/image_6_57c483d3.png',
    isCover: true,
  },
  {
    categorySlug: 'gis-mapping',
    projectTitle: 'Corridor & Spatial Layer Mapping Template',
    caption: 'Sample GIS corridor template — replace with actual S.R. Associates CAD/GIS exports.',
    location: 'GIS Reference (Sample)',
    imageUrl: '/assets/aistudio/image_7_9685108b.png',
    isCover: true,
  },
  {
    categorySlug: 'field-team-operations',
    projectTitle: 'Field Crew Station & Calibration Template',
    caption: 'Sample operations template — tripod leveling, prism alignment, and field book logging.',
    location: 'Daund Field Ops (Sample)',
    imageUrl: '/images/step-2-setup.jpg',
    isCover: true,
  },
];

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
      'Field surveyors inspect site terrain, boundary witnesses, and vegetation density to select between Trimble GPS R12i GNSS/RTK base-rover control and Leica Total Station 16 traversing.',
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
    subtitle: 'SurveyGPT AI, Client Portal, GIS Map Explorer, and Human-Verified Technical Reports.',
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
    subtitle: 'Trimble GPS R12i, Leica Total Station 16, Digital Auto Level, and direct engineering consultation.',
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

        const existingCats = await db.select().from(galleryCategories);
        if (existingCats.length === 0) {
          const insertedCats = await db
            .insert(galleryCategories)
            .values(SEED_GALLERY_CATEGORIES)
            .returning();
          const catMap = new Map(insertedCats.map((c) => [c.slug, c.id]));

          const imageRows = SEED_GALLERY_TEMPLATES.map((tpl, idx) => ({
            categoryId: catMap.get(tpl.categorySlug)!,
            projectTitle: tpl.projectTitle,
            caption: tpl.caption,
            location: tpl.location,
            mimeType: tpl.imageUrl.endsWith('.png') ? 'image/png' : 'image/jpeg',
            sizeBytes: 0,
            imageUrl: tpl.imageUrl,
            isCover: tpl.isCover,
            isDemo: true,
            visible: true,
            status: 'published',
            sortOrder: idx + 1,
          })).filter((row) => Boolean(row.categoryId));

          if (imageRows.length > 0) {
            await db.insert(galleryImages).values(imageRows);
          }
        }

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

function parseConfigJson(raw?: string | null): CmsSiteConfigPayload {
  if (!raw) return DEFAULT_CMS_SITE_CONFIG;
  try {
    const parsed = JSON.parse(raw) as Partial<CmsSiteConfigPayload>;
    return {
      ...DEFAULT_CMS_SITE_CONFIG,
      ...parsed,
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
): { ok: true; buffer: Buffer; mimeType: 'image/jpeg' | 'image/png' | 'image/webp' } | { ok: false; error: string } {
  const cleanB64 = base64Input.replace(/^data:[^;]+;base64,/, '').trim();
  if (!cleanB64) {
    return { ok: false, error: 'Empty image payload.' };
  }
  let buf: Buffer;
  try {
    buf = Buffer.from(cleanB64, 'base64');
  } catch {
    return { ok: false, error: 'Invalid base64 image encoding.' };
  }
  if (buf.length < 16 || buf.length > 8 * 1024 * 1024) {
    return { ok: false, error: 'Image size must be between 16 bytes and 8 MB.' };
  }

  const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isPng =
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a;
  const isWebp =
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP';

  if (isJpeg) return { ok: true, buffer: buf, mimeType: 'image/jpeg' };
  if (isPng) return { ok: true, buffer: buf, mimeType: 'image/png' };
  if (isWebp) return { ok: true, buffer: buf, mimeType: 'image/webp' };

  return {
    ok: false,
    error: `Unsupported or unrecognized file signature (${declaredMime || 'unknown'}). Upload valid JPG, PNG, or WebP images only.`,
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
      const visibleSections = secRows.filter((s) =>
        wantDraft ? s.visible : s.visible && s.status === 'published'
      );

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
            caption: galleryImages.caption,
            location: galleryImages.location,
            mimeType: galleryImages.mimeType,
            sizeBytes: galleryImages.sizeBytes,
            width: galleryImages.width,
            height: galleryImages.height,
            imageUrl: galleryImages.imageUrl,
            hasBinary: galleryImages.dataBase64,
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
          caption: img.caption,
          location: img.location,
          mimeType: img.mimeType,
          sizeBytes: img.sizeBytes,
          width: img.width,
          height: img.height,
          imageUrl: img.hasBinary ? `/api/media/gallery/${img.id}` : img.imageUrl || '/assets/aistudio/image_3_c3acd1b2.png',
          isCover: img.isCover,
          isDemo: img.isDemo,
          visible: img.visible,
          status: img.status,
          sortOrder: img.sortOrder,
          createdAt: img.createdAt,
        }));

      res.json({ categories: cats, images: filteredImages });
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
          hasBinary: processSteps.dataBase64,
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
    try {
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
      res.setHeader('Content-Type', item.mimeType || 'image/webp');
      res.setHeader('Cache-Control', 'public, max-age=86400');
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
    try {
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
      res.setHeader('Content-Type', item.mimeType || 'image/webp');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(buf);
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
            caption: galleryImages.caption,
            location: galleryImages.location,
            mimeType: galleryImages.mimeType,
            sizeBytes: galleryImages.sizeBytes,
            width: galleryImages.width,
            height: galleryImages.height,
            imageUrl: galleryImages.imageUrl,
            hasBinary: galleryImages.dataBase64,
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
            hasBinary: processSteps.dataBase64,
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
        sections,
        categories: cats,
        images: imgs.map((img) => ({
          ...img,
          hasBinary: undefined,
          imageUrl: img.hasBinary ? `/api/media/gallery/${img.id}` : img.imageUrl || '/assets/aistudio/image_3_c3acd1b2.png',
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

  app.post('/api/admin/gallery/upload', requireRole(ADMIN_ROLES), async (req: SessionRequest, res: Response) => {
    try {
      const b = req.body as {
        categoryId?: number;
        projectTitle?: string;
        caption?: string;
        location?: string;
        imageBase64?: string;
        mimeType?: string;
        width?: number;
        height?: number;
        isCover?: boolean;
        status?: 'draft' | 'published';
      };

      const categoryId = Number(b.categoryId);
      const projectTitle = String(b.projectTitle || '').trim().slice(0, 140);
      if (!Number.isFinite(categoryId) || !projectTitle || !b.imageBase64) {
        res.status(400).json({ error: 'categoryId, projectTitle, and imageBase64 are required.' });
        return;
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

      const cleanBase64 = validation.buffer.toString('base64');
      const inserted = await db
        .insert(galleryImages)
        .values({
          categoryId,
          projectTitle,
          caption: String(b.caption || '').slice(0, 500),
          location: String(b.location || 'Daund, Pune').slice(0, 120),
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
          caption: galleryImages.caption,
          location: galleryImages.location,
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
          imageUrl: `/api/media/gallery/${inserted[0].id}`,
        },
      });
    } catch (err) {
      console.error('Gallery upload failed:', err);
      res.status(500).json({ error: 'Image upload failed.' });
    }
  });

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
      if (typeof b.caption === 'string') patch.caption = b.caption.slice(0, 500);
      if (typeof b.location === 'string') patch.location = b.location.slice(0, 120);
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
          caption: galleryImages.caption,
          location: galleryImages.location,
          mimeType: galleryImages.mimeType,
          sizeBytes: galleryImages.sizeBytes,
          imageUrl: galleryImages.imageUrl,
          dataBase64: galleryImages.dataBase64,
          isCover: galleryImages.isCover,
          isDemo: galleryImages.isDemo,
          visible: galleryImages.visible,
          status: galleryImages.status,
          sortOrder: galleryImages.sortOrder,
        });

      emitRealtimeEvent('cms:updated', { scope: 'gallery' });
      const row = updated[0];
      res.json({
        image: {
          ...row,
          dataBase64: undefined,
          imageUrl: row.dataBase64 ? `/api/media/gallery/${row.id}` : row.imageUrl,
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
        .returning();

      if (!updated.length) {
        res.status(404).json({ error: 'Process step not found.' });
        return;
      }
      emitRealtimeEvent('cms:updated', { scope: 'process' });
      const row = updated[0];
      res.json({
        step: {
          ...row,
          dataBase64: undefined,
          imageUrl: row.dataBase64 ? `/api/media/process/${row.id}` : row.imageUrl,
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
}
