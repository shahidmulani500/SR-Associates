import crypto from 'node:crypto';
import type { Express, NextFunction, Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  aiConversations,
  aiKnowledgeSources,
  aiMessages,
  aiUsageLogs,
  businessHours,
  companySettings,
  servicePricing,
  surveyEquipment,
  surveyProjects,
  surveyRequests,
  surveyServices,
  teamMembers,
} from '../db/schema.ts';
import { resolveUserFromRequest, type SessionRequest } from './security.ts';

export type AgentId =
  | 'orchestrator'
  | 'client_support'
  | 'quotation'
  | 'gis_analysis'
  | 'document'
  | 'project_manager';

export type SpecialistAgentId = Exclude<AgentId, 'orchestrator'>;

export const AGENT_LABELS: Record<SpecialistAgentId, string> = {
  client_support: 'Client Support Agent',
  quotation: 'Quotation Agent',
  gis_analysis: 'GIS Analysis Agent',
  document: 'Document Agent',
  project_manager: 'Project Manager Agent',
};

const ALLOWED_ATTACHMENT_MIMES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'text/plain',
  'text/csv',
  'application/json',
  'application/vnd.google-earth.kml+xml',
]);

// ---------------------------------------------------------------------------
// 1. Singleton Gemini Client (reused across all requests)
// ---------------------------------------------------------------------------
let singletonClient: GoogleGenAI | null = null;
let singletonApiKey = '';

export function getSharedGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;
  if (!singletonClient || singletonApiKey !== apiKey) {
    singletonClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    singletonApiKey = apiKey;
  }
  return singletonClient;
}

// ---------------------------------------------------------------------------
// 2. Knowledge Base, Pricing & Company Context Cache (90s TTL + Invalidation)
// ---------------------------------------------------------------------------
interface KnowledgeChunk {
  id: string;
  category: string;
  title: string;
  content: string;
  source: 'company_db' | 'service_catalogue' | 'equipment_db' | 'survey_domain';
  keywords: Set<string>;
}

interface CachedKnowledgeSnapshot {
  loadedAt: number;
  versionHash: string;
  companySummary: string;
  ratesSummary: string;
  equipmentSummary: string;
  chunks: KnowledgeChunk[];
  dbKbCount: number;
}

const KB_TTL_MS = 90_000;
let kbSnapshot: CachedKnowledgeSnapshot | null = null;
let kbLoadPromise: Promise<CachedKnowledgeSnapshot> | null = null;

export function invalidateSurveyGptCache(): void {
  kbSnapshot = null;
  faqReplyCache.clear();
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}_./-]+/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

const DOMAIN_BASELINE_CHUNKS: Array<{ category: string; title: string; content: string }> = [
  {
    category: 'services',
    title: 'Land Area Units & Maharashtra Revenue Conversions',
    content:
      '1 Guntha = 1,089 sq.ft = 101.17 sq.m. 1 Acre = 40 Guntha = 43,560 sq.ft = 4,046.86 sq.m. 1 Hectare = 2.47105 Acres = 98.842 Guntha = 10,000 sq.m. 1 Ares = 100 sq.m. Private land surveys support planning, boundary verification, subdivision calculation, and engineering design.',
  },
  {
    category: 'equipment',
    title: 'Trimble GPS R12i vs Leica Total Station 16 (TS16)',
    content:
      'Trimble GPS R12i (GNSS/RTK with ProPoint IMU tilt compensation) excels on open agricultural plots, large estates, hilly contours, and control network establishment where sky visibility is clear. Leica Total Station 16 (TS16) with prisms & tribrachs delivers millimeter-level optical angle/distance accuracy under dense tree canopy, congested urban/village gaothan plots, building column stakeouts, and road/canal levelling.',
  },
  {
    category: 'sop',
    title: 'Pre-Survey Preparation & Required Documents',
    content:
      'Helpful documents before field survey: Latest 7/12 extract (Satbara) or Property Card, Village Gut/Survey Map or approved layout drawing, Ferfar/mutation extract for subdivision, site access confirmation, and boundary witness/owner representative on site. For construction stakeout: approved GFC architectural/structural centerline drawings with benchmark coordinates.',
  },
  {
    category: 'legal',
    title: 'Private Survey vs Official TILR / Government Mojani Notice',
    content:
      'A private land survey conducted by S.R. Associates provides technical measurements, contour mapping, GIS layers, and layout stakeout for planning, design, and engineering reference. It does NOT replace an official government cadastral survey (TILR / Bhumi Abhilekh / Revenue Department Mojani).',
  },
];

async function buildKnowledgeSnapshot(): Promise<CachedKnowledgeSnapshot> {
  let companyRows: Array<typeof companySettings.$inferSelect> = [];
  let serviceRows: Array<typeof surveyServices.$inferSelect> = [];
  let pricingRows: Array<typeof servicePricing.$inferSelect> = [];
  let equipRows: Array<typeof surveyEquipment.$inferSelect> = [];
  let teamRows: Array<typeof teamMembers.$inferSelect> = [];
  let hourRows: Array<typeof businessHours.$inferSelect> = [];
  let kbRows: Array<typeof aiKnowledgeSources.$inferSelect> = [];

  try {
    [companyRows, serviceRows, pricingRows, equipRows, teamRows, hourRows, kbRows] = await Promise.all([
      db.select().from(companySettings).where(eq(companySettings.key, 'global')).limit(1),
      db.select().from(surveyServices).where(eq(surveyServices.active, true)).orderBy(surveyServices.sortOrder),
      db.select().from(servicePricing).where(eq(servicePricing.active, true)),
      db.select().from(surveyEquipment),
      db.select().from(teamMembers).where(eq(teamMembers.active, true)),
      db.select().from(businessHours).orderBy(businessHours.dayOfWeek),
      db.select().from(aiKnowledgeSources).where(eq(aiKnowledgeSources.enabled, true)),
    ]);
  } catch {
    // Graceful degradation if DB probe fails transiently
  }

  const co = companyRows[0];
  const openHoursStr = hourRows.length
    ? hourRows
        .map((h) => `${h.dayLabel.slice(0, 3)}: ${h.isClosed ? 'Closed' : `${h.openTime}-${h.closeTime}`}`)
        .join(' | ')
    : co?.workingHours || 'Monday to Sunday, 9:00 AM - 6:00 PM';

  const teamStr = teamRows.length
    ? teamRows.map((t) => `${t.name} (${t.roleTitle}${t.specialization ? ` - ${t.specialization}` : ''})`).join('; ')
    : 'Amir Mulani (Owner), Sohel Shaikh (Senior Surveyor), Anwar Shaikh (Senior Surveyor), Sahil Mulani (Survey Assistant)';

  const companySummary = [
    `Company: ${co?.companyName || 'S.R. Associates'} — ${co?.tagline || 'From Field to Drawing'}`,
    `Owner & Contact: ${co?.ownerName || 'Amir Mulani'} | Phone: ${co?.phone || '+91 99757 65600'} | Email: ${co?.email || 'srassociatesdaund@gmail.com'}`,
    `Office: ${co?.address || 'Ganesh Peth, Pune, Maharashtra, 411002'}`,
    `Service Area: ${co?.serviceArea || 'Pune, Daund, Baramati, Indapur, Shirur & Maharashtra'}`,
    `Working Hours: ${openHoursStr}`,
    `Team: ${teamStr}`,
    `Notice: ${co?.disclaimer || 'Private surveys provide technical mapping/measurement and do not replace official TILR / Bhumi Abhilekh surveys.'}`,
  ].join('\n');

  const ratesSummary = pricingRows.length
    ? pricingRows
        .map((p) => {
          const base = p.basePriceInr && p.basePriceInr > 0 ? `Base INR ${p.basePriceInr}` : 'Quoted after site check';
          const perUnit = p.ratePerUnitInr && p.ratePerUnitInr > 0 ? ` + INR ${p.ratePerUnitInr}/${p.unitLabel}` : '';
          return `- ${p.serviceName} (${p.unitLabel}): ${base}${perUnit} | Tax ${p.taxPct}%${p.notes ? ` — ${p.notes}` : ''}`;
        })
        .join('\n')
    : 'No fixed numerical base price configured in service_pricing yet. Gather plot area, unit, location/taluka, survey type, and terrain access for a verified human quote.';

  const equipmentSummary = equipRows.length
    ? equipRows
        .map((e) => `- ${e.name} (${e.model}) [${e.category}] — status: ${e.status}${e.notes ? ` (${e.notes})` : ''}`)
        .join('\n')
    : '- Trimble GPS R12i (GNSS/RTK)\n- Leica Total Station 16 (TS16)\n- Auto Level, Prisms & Tribrachs';

  const chunks: KnowledgeChunk[] = [];
  const pushChunk = (
    id: string,
    category: string,
    title: string,
    content: string,
    source: KnowledgeChunk['source']
  ) => {
    chunks.push({
      id,
      category,
      title,
      content,
      source,
      keywords: new Set(tokenize(`${category} ${title} ${content}`)),
    });
  };

  for (const s of serviceRows) {
    pushChunk(
      `svc_${s.id}`,
      'services',
      s.title,
      `${s.shortDesc}${s.deliverablesText ? ` Deliverables: ${s.deliverablesText}.` : ''}${s.whoNeedsIt ? ` For: ${s.whoNeedsIt}.` : ''}${s.defaultEquipment ? ` Equipment: ${s.defaultEquipment}.` : ''}`,
      'service_catalogue'
    );
  }

  for (const k of kbRows) {
    pushChunk(`kb_${k.id}`, k.category, k.title, k.content.slice(0, 1200), 'company_db');
  }

  for (let i = 0; i < DOMAIN_BASELINE_CHUNKS.length; i++) {
    const d = DOMAIN_BASELINE_CHUNKS[i];
    pushChunk(`dom_${i}`, d.category, d.title, d.content, 'survey_domain');
  }

  const versionHash = crypto
    .createHash('md5')
    .update(`${companySummary}|${ratesSummary}|${equipmentSummary}|${kbRows.map((k) => `${k.id}:${k.updatedAt}`).join(',')}|${serviceRows.length}`)
    .digest('hex')
    .slice(0, 12);

  return {
    loadedAt: Date.now(),
    versionHash,
    companySummary,
    ratesSummary,
    equipmentSummary,
    chunks,
    dbKbCount: kbRows.length + serviceRows.length,
  };
}

export async function getKnowledgeSnapshot(): Promise<CachedKnowledgeSnapshot> {
  if (kbSnapshot && Date.now() - kbSnapshot.loadedAt < KB_TTL_MS) {
    return kbSnapshot;
  }
  if (!kbLoadPromise) {
    kbLoadPromise = buildKnowledgeSnapshot()
      .then((snap) => {
        kbSnapshot = snap;
        return snap;
      })
      .finally(() => {
        kbLoadPromise = null;
      });
  }
  return kbLoadPromise;
}

function selectRelevantKnowledge(
  snapshot: CachedKnowledgeSnapshot,
  query: string,
  agent: SpecialistAgentId,
  clientDocs?: Array<{ title: string; category: string; content: string }>
): string {
  const queryTokens = tokenize(query);
  const allChunks = [...snapshot.chunks];

  if (Array.isArray(clientDocs)) {
    for (let i = 0; i < Math.min(8, clientDocs.length); i++) {
      const d = clientDocs[i];
      if (!d?.title || !d?.content) continue;
      allChunks.push({
        id: `cli_${i}`,
        category: String(d.category || 'general').slice(0, 30),
        title: String(d.title).slice(0, 120),
        content: String(d.content).slice(0, 800),
        source: 'company_db',
        keywords: new Set(tokenize(`${d.category} ${d.title} ${d.content}`)),
      });
    }
  }

  const agentBoostCategories: Record<SpecialistAgentId, Set<string>> = {
    client_support: new Set(['services', 'sop', 'legal']),
    quotation: new Set(['pricing', 'services', 'sop']),
    gis_analysis: new Set(['equipment', 'gis', 'services']),
    document: new Set(['sop', 'legal', 'services']),
    project_manager: new Set(['sop', 'services', 'equipment']),
  };

  const scored = allChunks.map((chunk) => {
    let score = agentBoostCategories[agent]?.has(chunk.category.toLowerCase()) ? 1.5 : 0;
    if (chunk.source === 'company_db') score += 0.8;
    for (const qt of queryTokens) {
      if (chunk.keywords.has(qt)) score += 2.2;
      else if (qt.length >= 4 && chunk.title.toLowerCase().includes(qt)) score += 1.5;
    }
    return { chunk, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, 6);
  return top
    .map(({ chunk }) => `[${chunk.category.toUpperCase()} — ${chunk.title}] ${chunk.content}`)
    .join('\n');
}

// ---------------------------------------------------------------------------
// 3. Fast Deterministic Multi-Agent Router + Parallel Coordination
// ---------------------------------------------------------------------------
const INTENT_RULES: Array<{ agent: SpecialistAgentId; patterns: RegExp[]; weight: number }> = [
  {
    agent: 'quotation',
    weight: 3,
    patterns: [
      /\b(quote|quotation|price|pricing|cost|fee|fees|rate|rates|estimate|budget|charges?|inr|rs|rupees|discount|tax|gst)\b/i,
      /how much/i,
      /(दर|किमत|खर्च|कोटेशन|अंदाजपत्रक|फी|भाव|दाम)/u,
    ],
  },
  {
    agent: 'gis_analysis',
    weight: 3,
    patterns: [
      /\b(geojson|kml|kmz|csv|xlsx|shapefile|shp|coordinates?|lat(?:itude)?|lon(?:gitude)?|lng|wgs84|utm|gis|layer|polygon|contour|elevation|rl|datum|crs|trimble|r12i|gnss|rtk|propoint|ts16|leica|total station|auto ?level|accuracy|precision|bs|is|fs)\b/i,
      /(अक्षांश|रेखांश|समोच्च|जीआयएस|ट्रिम्बल|लेइका)/u,
    ],
  },
  {
    agent: 'document',
    weight: 3,
    patterns: [
      /\b(7\/12|satbara|8a|ferfar|mutation|property card|extract|pdf|document|docs|drawing|cad|dxf|dwg|photo|image|upload|uploaded|report|gfc|checklist|required papers?)\b/i,
      /(सातबारा|फेरफार|कागदपत्र|दस्तऐवज|नकाशा|अहवाल)/u,
    ],
  },
  {
    agent: 'project_manager',
    weight: 3,
    patterns: [
      /\b(project status|my project|my request|progress|milestone|milestones|schedule|visit date|time slot|surveyor assigned|assigned|timeline|track|reference id|sr-[a-z0-9-]+|sra-[a-z0-9-]+|when will|status of)\b/i,
      /(प्रकल्प|स्थिती|वेळापत्रक|प्रगती|सर्व्हेयर)/u,
    ],
  },
  {
    agent: 'client_support',
    weight: 2,
    patterns: [
      /\b(hours?|timing|open|office|address|daund|pune|amir|mulani|phone|mobile|call|contact|book|services?|tilr|government|mojani|demarcation|subdivision|stakeout|layout|road levelling|canal|guntha|acre|hectare|what is)\b/i,
      /(वेळ|पत्ता|संपर्क|मदत|सेवा|दौंड|गुंठा|एकर)/u,
    ],
  },
];

interface RoutingDecision {
  primary: SpecialistAgentId;
  secondary: SpecialistAgentId | null;
  reason: string;
  method: 'explicit' | 'heuristic' | 'llm_tiebreak';
}

async function classifyIntent(
  message: string,
  requestedAgent: AgentId,
  hasAttachment: boolean,
  attachmentMime?: string,
  attachmentFileName?: string,
  ai?: GoogleGenAI | null
): Promise<RoutingDecision> {
  if (requestedAgent !== 'orchestrator') {
    return {
      primary: requestedAgent,
      secondary: null,
      reason: `User selected ${AGENT_LABELS[requestedAgent]}.`,
      method: 'explicit',
    };
  }

  const scores: Record<SpecialistAgentId, number> = {
    client_support: 0,
    quotation: 0,
    gis_analysis: 0,
    document: 0,
    project_manager: 0,
  };

  if (hasAttachment) {
    const ext = (attachmentFileName || '').split('.').pop()?.toLowerCase() || '';
    if (['geojson', 'kml', 'kmz', 'csv', 'xlsx', 'xls'].includes(ext)) {
      scores.gis_analysis += 5;
    } else if (attachmentMime?.startsWith('image/') || attachmentMime === 'application/pdf' || ext === 'txt') {
      scores.document += 5;
    } else {
      scores.document += 3;
    }
  }

  for (const rule of INTENT_RULES) {
    for (const pat of rule.patterns) {
      const matches = message.match(new RegExp(pat.source, pat.flags.includes('u') ? 'giu' : 'gi'));
      if (matches && matches.length > 0) {
        scores[rule.agent] += rule.weight + Math.min(2, matches.length - 1);
      }
    }
  }

  const ranked = (Object.entries(scores) as Array<[SpecialistAgentId, number]>).sort((a, b) => b[1] - a[1]);
  const [topAgent, topScore] = ranked[0];
  const [secondAgent, secondScore] = ranked[1];

  if (topScore >= 3) {
    const hasSecondary = secondScore >= 3 && secondAgent !== topAgent;
    return {
      primary: topAgent,
      secondary: hasSecondary ? secondAgent : null,
      reason: hasSecondary
        ? `Multi-agent coordination: ${AGENT_LABELS[topAgent]} + ${AGENT_LABELS[secondAgent]}`
        : `Fast intent match routed to ${AGENT_LABELS[topAgent]}.`,
      method: 'heuristic',
    };
  }

  // Ambiguous short or open-ended query: optional quick classifier with 6s cap (only when needed)
  if (ai && message.split(/\s+/).length >= 4) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 6_000);
      const routeRes = await Promise.race([
        ai.interactions.create({
          model: 'gemini-3.5-flash-lite',
          store: false,
          system_instruction:
            'Route S.R. Associates land surveying query to ONE primary agent (client_support, quotation, gis_analysis, document, project_manager). Output compact JSON.',
          input: message.slice(0, 600),
          generation_config: { thinking_level: 'minimal' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                agent: {
                  type: 'string',
                  enum: ['client_support', 'quotation', 'gis_analysis', 'document', 'project_manager'],
                },
                reason: { type: 'string' },
              },
              required: ['agent', 'reason'],
            },
          },
        }),
        new Promise<never>((_, reject) =>
          ctrl.signal.addEventListener('abort', () => reject(new Error('ROUTER_TIMEOUT')))
        ),
      ]).finally(() => clearTimeout(timer));

      const parsed = JSON.parse((routeRes.output_text || '{}').trim()) as {
        agent?: SpecialistAgentId;
        reason?: string;
      };
      if (parsed.agent && AGENT_LABELS[parsed.agent]) {
        return {
          primary: parsed.agent,
          secondary: null,
          reason: parsed.reason || `Orchestrator routed to ${AGENT_LABELS[parsed.agent]}.`,
          method: 'llm_tiebreak',
        };
      }
    } catch {
      // Fall back cleanly below
    }
  }

  return {
    primary: 'client_support',
    secondary: null,
    reason: `Default specialist routing to ${AGENT_LABELS.client_support}.`,
    method: 'heuristic',
  };
}

// ---------------------------------------------------------------------------
// 4. FAQ / Reusable General Reply Cache & In-Flight Deduplication
// ---------------------------------------------------------------------------
interface CachedReply {
  agentId: SpecialistAgentId;
  agentLabel: string;
  coordinatedAgents: SpecialistAgentId[];
  reply: string;
  routingReason: string;
  requiresHumanVerification: boolean;
  suggestedActions: string[];
  createdAt: number;
}

const MAX_FAQ_CACHE = 150;
const FAQ_TTL_MS = 10 * 60_000;
const faqReplyCache = new Map<string, CachedReply>();
const inFlightNonStream = new Map<string, Promise<CachedReply>>();

function getFaqCache(key: string): CachedReply | undefined {
  const hit = faqReplyCache.get(key);
  if (!hit) return undefined;
  if (Date.now() - hit.createdAt > FAQ_TTL_MS) {
    faqReplyCache.delete(key);
    return undefined;
  }
  faqReplyCache.delete(key);
  faqReplyCache.set(key, hit);
  return hit;
}

function setFaqCache(key: string, val: CachedReply): void {
  if (faqReplyCache.size >= MAX_FAQ_CACHE) {
    const oldest = faqReplyCache.keys().next().value;
    if (oldest) faqReplyCache.delete(oldest);
  }
  faqReplyCache.set(key, val);
}

// ---------------------------------------------------------------------------
// 5. Prompt Builder + Transient Retry Helpers
// ---------------------------------------------------------------------------
function buildAgentSystemPrompt(params: {
  primary: SpecialistAgentId;
  secondary: SpecialistAgentId | null;
  secondaryBrief?: string;
  companySummary: string;
  equipmentSummary: string;
  ratesSummary: string;
  knowledgeSnippets: string;
  authorizedProjectContext: string;
  customInstructions: string;
  userRole: string;
  language: string;
}): string {
  const roleGuides: Record<SpecialistAgentId, string> = {
    client_support:
      'ROLE: Client Support Agent for S.R. Associates. Help clients understand survey services (Boundary, Topographic/Contour, Layout Marking, Road & Canal Levelling, Subdivision Plans, Construction Stakeout), preparation checklists (7/12 extract, site access), equipment, working hours, and booking next steps. Never expose other users’ data.',
    quotation:
      'ROLE: Quotation Agent for S.R. Associates. Prepare structured, itemized DRAFT fee estimates using ONLY configured company rates below. When rates are not fixed numerically or plot specs (area/unit, village/taluka, terrain/vegetation, survey type) are missing, ask concisely for ONLY the missing items and recommend site verification. ALWAYS include: "Draft Estimate — Pending Authorized Human Verification by S.R. Associates."',
    gis_analysis:
      'ROLE: GIS Analysis Agent for S.R. Associates. Analyze geospatial files (GeoJSON, KML, KMZ, CSV, XLSX), WGS84/UTM CRS notes, contour intervals, and instrument selection (Trimble GPS R12i GNSS/RTK vs Leica Total Station 16 TS16). NEVER invent coordinates, legal boundary claims, or precision metrics not present in the provided input.',
    document:
      'ROLE: Document Agent for S.R. Associates. Summarize attached or referenced documents (7/12 extracts, property cards, PDFs, drawings, photos, spreadsheets), extract key fields, and highlight missing documents (e.g., 7/12 extract, approved layout/GFC, datum note). Mark technical readings for human review.',
    project_manager:
      'ROLE: Project Manager Agent for S.R. Associates. Summarize project progress, 9-step workflow milestones, scheduled dates, and surveyor/equipment assignments using ONLY the Authorized Project Context below. If no verified project context is loaded, guide the user cleanly to sign in OR enter their Request Reference ID + Mobile/Email in the Client Portal.',
  };

  const langDirective =
    params.language === 'mr'
      ? [
          'LANGUAGE REQUIREMENT (CRITICAL): Generate your ENTIRE response directly in natural, everyday Marathi (मराठी) suitable for clients in Maharashtra — do NOT write in English first and do NOT do literal word-for-word translation.',
          'Use short, clear sentences, plain Marathi headings ending with a colon (e.g. "सारांश:", "पुढील पायऱ्या:", "आवश्यक कागदपत्रे:"), numbered steps (1. 2. 3.), and practical land-surveying examples (like a 20 guntha farm plot or boundary demarcation in Daund/Pune).',
          'Keep standard technical terms, equipment names, codes, numbers, phone numbers, and coordinates in English/digits: Leica, Trimble, GNSS, GPS, RTK, Total Station, GIS, Auto Level, GeoJSON, KML, 7/12, TILR, CAD/DXF, TS16, R12i, +91 99757 65600.',
        ].join(' ')
      : params.language === 'hi'
      ? [
          'LANGUAGE REQUIREMENT (CRITICAL): Generate your ENTIRE response directly in natural, easy-to-understand Hindi (हिन्दी) suitable for clients in India — do NOT write in English first and do NOT do literal word-for-word translation.',
          'Use short, clear sentences, plain Hindi headings ending with a colon (e.g. "सारांश:", "अगले कदम:", "आवश्यक दस्तावेज़:"), numbered steps (1. 2. 3.), and practical land-surveying examples (like a 20 guntha plot boundary survey or layout marking).',
          'Keep standard technical terms, equipment names, codes, numbers, phone numbers, and coordinates in English/digits: Leica, Trimble, GNSS, GPS, RTK, Total Station, GIS, Auto Level, GeoJSON, KML, 7/12, TILR, CAD/DXF, TS16, R12i, +91 99757 65600.',
        ].join(' ')
      : 'LANGUAGE REQUIREMENT: Generate your response in clear, simple, concise English (friendly for Indian clients). Use short sentences, plain section headings ending with a colon, numbered steps, and practical land-surveying examples where helpful.';

  return [
    roleGuides[params.primary],
    params.secondary
      ? `MULTI-AGENT COORDINATION: Also address the ${AGENT_LABELS[params.secondary]} dimension cleanly in this unified response.${params.secondaryBrief ? `\nSpecialist Sub-Analysis (${AGENT_LABELS[params.secondary]}):\n${params.secondaryBrief}` : ''}`
      : '',
    'STRICT HONESTY RULE: Never fabricate survey measurements, coordinates, legal boundary determinations, unconfigured rupee prices, or live project statuses.',
    langDirective,
    `--- SECTION 1: COMPANY DATA ---\n${params.companySummary}\nEquipment:\n${params.equipmentSummary}`,
    `--- SECTION 2: CONFIGURED PRICING RULES ---\n${params.ratesSummary}`,
    params.knowledgeSnippets ? `--- SECTION 3: RELEVANT KNOWLEDGE ---\n${params.knowledgeSnippets}` : '',
    params.authorizedProjectContext
      ? `--- SECTION 4: AUTHORIZED PROJECT CONTEXT ---\n${params.authorizedProjectContext}`
      : '--- SECTION 4: AUTHORIZED PROJECT CONTEXT ---\nNone verified for this caller.',
    `Caller Role: ${params.userRole || 'guest'}`,
    params.customInstructions ? `Admin Agent Instructions:\n${params.customInstructions}` : '',
    'OUTPUT FORMATTING RULES (STRICT): Start directly with a concise answer or plain section heading ending with a colon (e.g. "Summary:" or "Next Steps:"). Do NOT output raw markdown symbols such as **bold**, __underline__, #, ##, ###, ``` code fences, or raw JSON. Keep bullet points short and scannable (2-5 items using "- "), use numbered lists (1. 2. 3.) for steps, and keep answers concise without fluff. Ask only essential follow-up questions.',
  ]
    .filter(Boolean)
    .join('\n\n');
}

function isTransientUpstreamError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    msg.includes('429') ||
    msg.includes('resource_exhausted') ||
    msg.includes('502') ||
    msg.includes('503') ||
    msg.includes('504') ||
    msg.includes('etimedout') ||
    msg.includes('econnreset') ||
    msg.includes('fetch failed') ||
    msg.includes('temporarily unavailable')
  );
}

async function runWithTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label}_TIMEOUT`)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function withSingleTransientRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (!isTransientUpstreamError(err)) throw err;
    await new Promise((r) => setTimeout(r, 450));
    return await fn();
  }
}

function extractDeltaText(event: unknown): string {
  if (!event || typeof event !== 'object') return '';
  const ev = event as {
    event_type?: string;
    delta?: { type?: string; text?: string };
  };
  if (ev.event_type === 'step.delta' && ev.delta && typeof ev.delta.text === 'string') {
    if (!ev.delta.type || ev.delta.type === 'text') {
      return ev.delta.text;
    }
  }
  return '';
}

function getSuggestedActions(agent: SpecialistAgentId): string[] {
  switch (agent) {
    case 'quotation':
      return ['Request Verified Quote', 'Open Area Calculator', 'Call Amir Mulani'];
    case 'gis_analysis':
      return ['Open GIS Map Explorer', 'Upload GeoJSON/KML'];
    case 'document':
      return ['Open Client Portal', 'Attach to Survey Request'];
    case 'project_manager':
      return ['Track Request in Portal', 'View Schedule'];
    default:
      return ['Request a Survey', 'View Services'];
  }
}

async function loadAuthorizedDbContext(userId: number): Promise<string> {
  try {
    const [reqs, projs] = await Promise.all([
      db
        .select({
          referenceId: surveyRequests.referenceId,
          surveyType: surveyRequests.surveyType,
          location: surveyRequests.location,
          status: surveyRequests.status,
          preferredDate: surveyRequests.preferredDate,
        })
        .from(surveyRequests)
        .where(eq(surveyRequests.userId, userId))
        .orderBy(desc(surveyRequests.createdAt))
        .limit(5),
      db
        .select({
          code: surveyProjects.code,
          title: surveyProjects.title,
          surveyType: surveyProjects.surveyType,
          location: surveyProjects.location,
          status: surveyProjects.status,
          progressPct: surveyProjects.progressPct,
          assignedSurveyorName: surveyProjects.assignedSurveyorName,
          assignedEquipment: surveyProjects.assignedEquipment,
          scheduledDate: surveyProjects.scheduledDate,
        })
        .from(surveyProjects)
        .where(eq(surveyProjects.clientUserId, userId))
        .orderBy(desc(surveyProjects.createdAt))
        .limit(5),
    ]);
    const lines: string[] = [];
    if (projs.length > 0) {
      lines.push('Active Projects:');
      projs.forEach((p) => {
        lines.push(
          `- ${p.code}: ${p.title} | Status: ${p.status} (${p.progressPct}%) | Surveyor: ${p.assignedSurveyorName || 'Pending'} | Equipment: ${p.assignedEquipment || 'TBD'} | Date: ${p.scheduledDate || 'TBD'}`
        );
      });
    }
    if (reqs.length > 0) {
      lines.push('Survey Requests:');
      reqs.forEach((r) => {
        lines.push(`- ${r.referenceId}: ${r.surveyType} (${r.location}) | Status: ${r.status}${r.preferredDate ? ` | Preferred: ${r.preferredDate}` : ''}`);
      });
    }
    return lines.join('\n');
  } catch {
    return '';
  }
}

// ---------------------------------------------------------------------------
// 6. Register SurveyGPT & Status Routes
// ---------------------------------------------------------------------------
export function registerSurveyGptRoutes(
  app: Express,
  checkRateLimit: (req: Request, res: Response, next: NextFunction) => void
): void {
  // Public AI readiness & KB status summary (no secrets exposed)
  app.get('/api/ai/status', async (_req: Request, res: Response) => {
    const snap = await getKnowledgeSnapshot().catch(() => null);
    res.json({
      configured: Boolean(getSharedGeminiClient()),
      kbCount: snap?.dbKbCount ?? 0,
      faqCacheSize: faqReplyCache.size,
      agents: Object.entries(AGENT_LABELS).map(([id, label]) => ({ id, label })),
    });
  });

  app.post('/api/ai/surveygpt', checkRateLimit, async (req: Request, res: Response) => {
    const start = Date.now();
    const ai = getSharedGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'SurveyX AI is currently unavailable because GEMINI_API_KEY is not configured in server secrets.',
      });
      return;
    }

    const wantsStream =
      req.query.stream === '1' ||
      req.headers.accept?.includes('text/event-stream') ||
      Boolean((req.body as { stream?: boolean })?.stream);

    const body = req.body as {
      message?: string;
      conversationId?: number;
      requestedAgent?: AgentId;
      history?: Array<{ role: 'user' | 'assistant'; text: string }>;
      knowledgeDocs?: Array<{ title: string; category: string; content: string }>;
      agentConfigs?: Record<string, { enabled?: boolean; instructions?: string; requireVerification?: boolean }>;
      businessRates?: Record<string, number | string>;
      projectContext?: string;
      language?: 'en' | 'mr' | 'hi';
      userRole?: string;
      attachment?: { fileName: string; mimeType: string; base64Data?: string; textExcerpt?: string };
    };

    const message = typeof body.message === 'string' ? body.message.trim() : '';
    if (!message || message.length > 4000) {
      res.status(400).json({ error: 'Please provide a message between 1 and 4,000 characters.' });
      return;
    }

    const requestedAgent: AgentId =
      body.requestedAgent &&
      ['orchestrator', 'client_support', 'quotation', 'gis_analysis', 'document', 'project_manager'].includes(
        body.requestedAgent
      )
        ? body.requestedAgent
        : 'orchestrator';

    const language = body.language === 'mr' || body.language === 'hi' ? body.language : 'en';

    // Run session check, KB cache fetch, and fast intent routing in parallel!
    const routeStart = Date.now();
    const hasAttachment = Boolean(body.attachment?.fileName || body.attachment?.base64Data);
    const [sqlUser, kbSnap, routing] = await Promise.all([
      resolveUserFromRequest(req as SessionRequest).catch(() => null),
      getKnowledgeSnapshot(),
      classifyIntent(
        message,
        requestedAgent,
        hasAttachment,
        body.attachment?.mimeType,
        body.attachment?.fileName,
        ai
      ),
    ]);
    const routingMs = Date.now() - routeStart;

    const chosenAgent = routing.primary;
    const coordinatedAgents: SpecialistAgentId[] = routing.secondary
      ? [chosenAgent, routing.secondary]
      : [chosenAgent];

    const agentCfg = body.agentConfigs?.[chosenAgent];
    if (agentCfg?.enabled === false) {
      res.status(403).json({
        error: `${AGENT_LABELS[chosenAgent]} is currently disabled by an administrator.`,
      });
      return;
    }

    // Load DB project context ONLY if authenticated or verified guest context supplied
    let authProjectCtx = typeof body.projectContext === 'string' ? body.projectContext.trim().slice(0, 2000) : '';
    if (sqlUser && !authProjectCtx) {
      authProjectCtx = await loadAuthorizedDbContext(sqlUser.id);
    }

    const requiresHumanVerification =
      agentCfg?.requireVerification ??
      (chosenAgent === 'quotation' || chosenAgent === 'gis_analysis' || chosenAgent === 'document');
    const suggestedActions = getSuggestedActions(chosenAgent);

    const isCacheEligible =
      !hasAttachment &&
      (!Array.isArray(body.history) || body.history.length === 0) &&
      !authProjectCtx &&
      chosenAgent !== 'project_manager' &&
      !body.agentConfigs?.[chosenAgent]?.instructions;

    const faqKey = isCacheEligible
      ? crypto
          .createHash('sha256')
          .update(
            `${chosenAgent}|${routing.secondary || ''}|${language}|${kbSnap.versionHash}|${message.toLowerCase().replace(/\s+/g, ' ')}`
          )
          .digest('hex')
      : '';

    const persistConversation = async (replyText: string, firstTokenMs: number, cachedHit: boolean) => {
      let savedConversationId: number | null =
        typeof body.conversationId === 'number' ? body.conversationId : null;
      let savedMessageId: number | null = null;
      try {
        if (sqlUser) {
          if (!savedConversationId) {
            const conv = await db
              .insert(aiConversations)
              .values({
                userId: sqlUser.id,
                ownerUid: sqlUser.uid,
                title: message.slice(0, 70),
                activeAgent: chosenAgent,
              })
              .returning();
            savedConversationId = conv[0].id;
          } else {
            await db
              .update(aiConversations)
              .set({ activeAgent: chosenAgent, updatedAt: new Date() })
              .where(and(eq(aiConversations.id, savedConversationId), eq(aiConversations.ownerUid, sqlUser.uid)));
          }

          await db.insert(aiMessages).values({
            conversationId: savedConversationId,
            role: 'user',
            text: body.attachment?.fileName ? `${message}\n[Attachment: ${body.attachment.fileName}]` : message,
          });
          const insertedAssistant = await db
            .insert(aiMessages)
            .values({
              conversationId: savedConversationId,
              role: 'assistant',
              agentId: chosenAgent,
              text: replyText,
              requiresHumanVerification,
            })
            .returning();
          savedMessageId = insertedAssistant[0].id;
        }

        await db.insert(aiUsageLogs).values({
          userId: sqlUser?.id ?? null,
          agentId: chosenAgent,
          endpoint: cachedHit ? '/api/ai/surveygpt#cache' : '/api/ai/surveygpt',
          language,
          latencyMs: Date.now() - start,
          success: true,
        });
      } catch {
        // Non-blocking telemetry
      }
      return {
        conversationId: savedConversationId,
        messageId: savedMessageId,
        firstTokenMs,
        totalMs: Date.now() - start,
      };
    };

    // Fast Cache Hit Path
    const cachedHit = faqKey ? getFaqCache(faqKey) : undefined;
    if (cachedHit) {
      if (wantsStream) {
        res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-transform');
        res.setHeader('Connection', 'keep-alive');
        res.setHeader('X-Accel-Buffering', 'no');
        res.flushHeaders?.();

        res.write(
          `event: meta\ndata: ${JSON.stringify({
            agentId: cachedHit.agentId,
            agentLabel: cachedHit.agentLabel,
            coordinatedAgents: cachedHit.coordinatedAgents,
            routingReason: cachedHit.routingReason,
            kbCount: kbSnap.dbKbCount,
            requiresHumanVerification: cachedHit.requiresHumanVerification,
            suggestedActions: cachedHit.suggestedActions,
            cached: true,
          })}\n\n`
        );

        // Emit cleanly in chunks so UI renders smoothly
        const parts = cachedHit.reply.match(/[\s\S]{1,80}/g) || [cachedHit.reply];
        for (const chunk of parts) {
          res.write(`event: delta\ndata: ${JSON.stringify({ text: chunk })}\n\n`);
        }

        const persisted = await persistConversation(cachedHit.reply, 2, true);
        res.write(
          `event: done\ndata: ${JSON.stringify({
            ...persisted,
            routingMs,
            cached: true,
            reply: cachedHit.reply,
          })}\n\n`
        );
        res.end();
        return;
      }

      const persisted = await persistConversation(cachedHit.reply, 2, true);
      res.json({
        agentId: cachedHit.agentId,
        agentLabel: cachedHit.agentLabel,
        coordinatedAgents: cachedHit.coordinatedAgents,
        reply: cachedHit.reply,
        routingReason: cachedHit.routingReason,
        requiresHumanVerification: cachedHit.requiresHumanVerification,
        suggestedActions: cachedHit.suggestedActions,
        kbCount: kbSnap.dbKbCount,
        cached: true,
        routingMs,
        latencyMs: persisted.totalMs,
        conversationId: persisted.conversationId,
        messageId: persisted.messageId,
      });
      return;
    }

    // Build RAG context & optional parallel secondary specialist brief
    const retrievalStart = Date.now();
    const recentHistoryText = Array.isArray(body.history)
      ? body.history.slice(-8).map((h) => `${h.role.toUpperCase()}: ${String(h.text || '').slice(0, 1200)}`).join('\n')
      : '';
    const knowledgeSnippets = selectRelevantKnowledge(
      kbSnap,
      `${message}\n${recentHistoryText}`,
      chosenAgent,
      body.knowledgeDocs
    );

    const clientRatesExtra =
      body.businessRates && typeof body.businessRates === 'object'
        ? Object.entries(body.businessRates)
            .slice(0, 15)
            .map(([k, v]) => `- ${k}: ${String(v).slice(0, 90)}`)
            .join('\n')
        : '';
    const ratesCombined =
      kbSnap.ratesSummary.includes('Base INR') ? kbSnap.ratesSummary : [kbSnap.ratesSummary, clientRatesExtra].filter(Boolean).join('\n');

    // Parallel Multi-Agent Brief when compound intent spans two domains
    let secondaryBrief = '';
    if (routing.secondary) {
      const secAgent = routing.secondary;
      try {
        const secRes = await runWithTimeout(
          ai.interactions.create({
            model: 'gemini-3.5-flash-lite',
            store: false,
            generation_config: { thinking_level: 'minimal' },
            system_instruction: `You are ${AGENT_LABELS[secAgent]} at S.R. Associates. Provide 3 concise technical bullet points covering ONLY the ${secAgent.replace('_', ' ')} angle of the client's prompt using these facts:\n${kbSnap.equipmentSummary}\n${ratesCombined}`,
            input: message.slice(0, 1000),
          }),
          5_500,
          'SECONDARY_AGENT'
        );
        secondaryBrief = (secRes.output_text || '').trim().slice(0, 900);
      } catch {
        // Primary synthesis still covers both agents cleanly via MULTI-AGENT COORDINATION directive
      }
    }
    const retrievalMs = Date.now() - retrievalStart;

    const systemInstruction = buildAgentSystemPrompt({
      primary: chosenAgent,
      secondary: routing.secondary,
      secondaryBrief,
      companySummary: kbSnap.companySummary,
      equipmentSummary: kbSnap.equipmentSummary,
      ratesSummary: ratesCombined,
      knowledgeSnippets,
      authorizedProjectContext: authProjectCtx,
      customInstructions: typeof agentCfg?.instructions === 'string' ? agentCfg.instructions.slice(0, 1200) : '',
      userRole: sqlUser?.role || (typeof body.userRole === 'string' ? body.userRole.slice(0, 30) : 'guest'),
      language,
    });

    const contentBlocks: Array<
      | { type: 'text'; text: string }
      | { type: 'image'; mime_type: string; data: string }
      | { type: 'document'; mime_type: string; data: string }
    > = [];

    if (body.attachment?.base64Data && ALLOWED_ATTACHMENT_MIMES.has(body.attachment.mimeType)) {
      const mime = body.attachment.mimeType;
      if (mime.startsWith('image/')) {
        contentBlocks.push({ type: 'image', mime_type: mime, data: body.attachment.base64Data });
      } else if (mime === 'application/pdf') {
        contentBlocks.push({ type: 'document', mime_type: mime, data: body.attachment.base64Data });
      }
    }

    const attachmentExcerpt = body.attachment?.textExcerpt
      ? `\nAttached File (${String(body.attachment.fileName).slice(0, 120)}):\n${String(body.attachment.textExcerpt).slice(0, 8000)}`
      : body.attachment?.fileName
      ? `\nAttached File: ${String(body.attachment.fileName).slice(0, 120)}`
      : '';

    const fullUserInput = recentHistoryText
      ? `Conversation History:\n${recentHistoryText}\n\nCurrent Question:\n${message}${attachmentExcerpt}`
      : `${message}${attachmentExcerpt}`;

    contentBlocks.push({ type: 'text', text: fullUserInput.trim() });
    const interactionInput =
      contentBlocks.length === 1 && contentBlocks[0].type === 'text' ? contentBlocks[0].text : contentBlocks;

    // -----------------------------------------------------------------------
    // Path A: Progressive SSE Streaming Response
    // -----------------------------------------------------------------------
    if (wantsStream) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();

      res.write(
        `event: meta\ndata: ${JSON.stringify({
          agentId: chosenAgent,
          agentLabel: AGENT_LABELS[chosenAgent],
          coordinatedAgents,
          routingReason: routing.reason,
          kbCount: kbSnap.dbKbCount,
          requiresHumanVerification,
          suggestedActions,
          routingMs,
          retrievalMs,
        })}\n\n`
      );

      let clientDisconnected = false;
      req.on('close', () => {
        clientDisconnected = true;
      });

      let fullReply = '';
      let firstTokenMs = 0;

      try {
        const stream = await withSingleTransientRetry(() =>
          runWithTimeout(
            ai.interactions.create({
              model: 'gemini-3.5-flash-lite',
              stream: true,
              store: false,
              system_instruction: systemInstruction,
              input: interactionInput,
              generation_config: { thinking_level: 'minimal' },
            }),
            26_000,
            'GEMINI_STREAM_INIT'
          )
        );

        const streamTimeout = setTimeout(() => {
          if (!res.writableEnded) {
            res.write(
              `event: error\ndata: ${JSON.stringify({
                error: 'SurveyX AI took too long to finish streaming. Please retry.',
              })}\n\n`
            );
            res.end();
          }
        }, 28_000);

        try {
          for await (const event of stream) {
            if (clientDisconnected) break;
            const delta = extractDeltaText(event);
            if (delta) {
              if (!firstTokenMs) firstTokenMs = Date.now() - start;
              fullReply += delta;
              res.write(`event: delta\ndata: ${JSON.stringify({ text: delta })}\n\n`);
            }
          }
        } finally {
          clearTimeout(streamTimeout);
        }

        const trimmed = fullReply.trim();
        if (!trimmed) {
          if (!res.writableEnded) {
            res.write(
              `event: error\ndata: ${JSON.stringify({
                error: 'SurveyX AI returned an empty response. Please rephrase and try again.',
              })}\n\n`
            );
            res.end();
          }
          return;
        }

        if (faqKey) {
          setFaqCache(faqKey, {
            agentId: chosenAgent,
            agentLabel: AGENT_LABELS[chosenAgent],
            coordinatedAgents,
            reply: trimmed,
            routingReason: routing.reason,
            requiresHumanVerification,
            suggestedActions,
            createdAt: Date.now(),
          });
        }

        const persisted = await persistConversation(trimmed, firstTokenMs || Date.now() - start, false);
        if (!res.writableEnded) {
          res.write(
            `event: done\ndata: ${JSON.stringify({
              ...persisted,
              routingMs,
              retrievalMs,
              cached: false,
              reply: trimmed,
            })}\n\n`
          );
          res.end();
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Upstream AI error';
        await db
          .insert(aiUsageLogs)
          .values({
            userId: sqlUser?.id ?? null,
            agentId: chosenAgent,
            endpoint: '/api/ai/surveygpt#stream',
            language,
            latencyMs: Date.now() - start,
            success: false,
            errorMessage: msg.slice(0, 300),
          })
          .catch(() => undefined);

        if (!res.writableEnded) {
          res.write(
            `event: error\ndata: ${JSON.stringify({
              error: `SurveyX AI error: ${msg.slice(0, 260)}`,
            })}\n\n`
          );
          res.end();
        }
      }
      return;
    }

    // -----------------------------------------------------------------------
    // Path B: Standard JSON Response (with In-Flight Deduplication)
    // -----------------------------------------------------------------------
    const callerKey = sqlUser?.uid || (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || 'anon';
    const dedupeKey = crypto
      .createHash('sha256')
      .update(`${callerKey}|${chosenAgent}|${language}|${message}|${Boolean(hasAttachment)}`)
      .digest('hex');

    try {
      let pending = inFlightNonStream.get(dedupeKey);
      if (!pending) {
        pending = (async () => {
          const interaction = await withSingleTransientRetry(() =>
            runWithTimeout(
              ai.interactions.create({
                model: 'gemini-3.5-flash-lite',
                store: false,
                system_instruction: systemInstruction,
                input: interactionInput,
                generation_config: { thinking_level: 'minimal' },
              }),
              25_000,
              'GEMINI_CREATE'
            )
          );
          const reply = (interaction.output_text || '').trim();
          if (!reply) throw new Error('SurveyX AI returned an empty response.');
          const entry: CachedReply = {
            agentId: chosenAgent,
            agentLabel: AGENT_LABELS[chosenAgent],
            coordinatedAgents,
            reply,
            routingReason: routing.reason,
            requiresHumanVerification,
            suggestedActions,
            createdAt: Date.now(),
          };
          if (faqKey) setFaqCache(faqKey, entry);
          return entry;
        })();
        inFlightNonStream.set(dedupeKey, pending);
        pending.finally(() => inFlightNonStream.delete(dedupeKey));
      }

      const result = await pending;
      const persisted = await persistConversation(result.reply, Date.now() - start, false);
      res.json({
        agentId: result.agentId,
        agentLabel: result.agentLabel,
        coordinatedAgents: result.coordinatedAgents,
        reply: result.reply,
        routingReason: result.routingReason,
        requiresHumanVerification: result.requiresHumanVerification,
        suggestedActions: result.suggestedActions,
        kbCount: kbSnap.dbKbCount,
        routingMs,
        retrievalMs,
        latencyMs: persisted.totalMs,
        conversationId: persisted.conversationId,
        messageId: persisted.messageId,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      await db
        .insert(aiUsageLogs)
        .values({
          userId: sqlUser?.id ?? null,
          agentId: chosenAgent,
          endpoint: '/api/ai/surveygpt',
          language,
          latencyMs: Date.now() - start,
          success: false,
          errorMessage: msg.slice(0, 300),
        })
        .catch(() => undefined);

      const status = msg.includes('TIMEOUT')
        ? 504
        : msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')
        ? 429
        : msg.includes('API_KEY') || msg.includes('403')
        ? 403
        : 502;
      res.status(status).json({
        error: `SurveyX AI error: ${msg.slice(0, 280)}`,
      });
    }
  });
}
