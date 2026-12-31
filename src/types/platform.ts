import type { AreaUnit } from '../lib/units';
import type { LocaleCode } from '../content';

export type UserRole = 'client' | 'surveyor' | 'staff' | 'project_manager' | 'admin' | 'super_admin';
export type ThemePreference = 'light' | 'dark' | 'system';
export type MapStylePreference = 'street' | 'satellite' | 'topo';
export type DashboardLayoutPreference = 'standard' | 'compact' | 'focus';

export type AgentId =
  | 'orchestrator'
  | 'client_support'
  | 'quotation'
  | 'gis_analysis'
  | 'document'
  | 'project_manager';

export type RequestStatus =
  | 'new_request'
  | 'under_review'
  | 'contacted'
  | 'quotation_prepared'
  | 'quotation_sent'
  | 'pending'
  | 'reviewing'
  | 'reviewed'
  | 'quoted'
  | 'accepted'
  | 'approved'
  | 'rejected'
  | 'completed'
  | 'converted';
export type ProjectStatus =
  | 'intake'
  | 'scheduled'
  | 'field_survey'
  | 'gis_processing'
  | 'qc_review'
  | 'completed'
  | 'on_hold';
export type QuoteStatus = 'draft' | 'sent' | 'approved' | 'rejected' | 'revision_requested';
export type EquipmentCategory = 'gnss_rtk' | 'total_station' | 'auto_level' | 'accessory' | 'drone';
export type EquipmentStatus = 'available' | 'in_field' | 'calibration' | 'maintenance';
export type ScheduleStatus = 'scheduled' | 'confirmed' | 'completed' | 'rescheduled' | 'cancelled';
export type DocFolder = 'land_records' | 'drawings' | 'field_photos' | 'gis_data' | 'reports' | 'other';
export type NotificationType = 'request' | 'quotation' | 'schedule' | 'project' | 'document' | 'system';

export interface UserProfile {
  id?: number;
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
  companyOrVillage?: string;
  address?: string;
  city?: string;
  role: UserRole;
  photoURL?: string;
  hasPassword?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserSettings {
  uid: string;
  language: LocaleCode;
  theme: ThemePreference;
  accentColor: string;
  defaultAreaUnit: AreaUnit;
  notificationsEnabled: boolean;
  pushEnabled: boolean;
  soundEnabled: boolean;
  soundVolume: number;
  swipeEnabled: boolean;
  compactDashboard: boolean;
  mapStyle: MapStylePreference;
  dashboardLayout: DashboardLayoutPreference;
  updatedAt?: unknown;
}

export interface BusinessSettings {
  companyName: string;
  tagline: string;
  phone: string;
  email: string;
  address: string;
  workingHours: string;
  serviceRates: Record<string, string | number>;
  disclaimer: string;
  whatsappAdminNumber?: string;
  whatsappAutoSend?: boolean;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface SurveyRequest {
  id: string;
  referenceId: string;
  clientUid: string;
  clientName: string;
  phone: string;
  email?: string;
  surveyType: string;
  location: string;
  lat?: number;
  lng?: number;
  areaValue?: string;
  areaUnit?: string;
  preferredDate?: string;
  notes?: string;
  status: RequestStatus;
  decisionStatus?: 'pending' | 'accepted' | 'rejected';
  decisionReason?: string | null;
  decisionAt?: string | null;
  decisionByName?: string | null;
  receiptJpgUrl?: string | null;
  receiptJpgPath?: string | null;
  whatsappStatus?: 'pending' | 'not_configured' | 'sent' | 'failed' | 'skipped';
  whatsappMessageId?: string | null;
  whatsappError?: string | null;
  whatsappSentAt?: string | null;
  whatsappAttempts?: number;
  isDemo: boolean;
  projectId?: string;
  attachmentsJson?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Project {
  id: string;
  code: string;
  title: string;
  clientUid: string;
  clientName: string;
  surveyType: string;
  location: string;
  lat?: number;
  lng?: number;
  areaText?: string;
  status: ProjectStatus;
  progressPct: number;
  assignedSurveyorId?: string;
  assignedSurveyorName?: string;
  assignedEquipment?: string;
  scheduledDate?: string;
  summary?: string;
  isDemo: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProjectUpdate {
  id: string;
  authorUid: string;
  authorName: string;
  stage: string;
  note: string;
  coordinatesNote?: string;
  clientVisible: boolean;
  createdAt?: unknown;
}

export interface ProjectDocument {
  id: string;
  fileName: string;
  folder: DocFolder;
  mimeType: string;
  sizeBytes: number;
  version: number;
  uploadedByUid: string;
  uploadedByName: string;
  clientVisible: boolean;
  verified: boolean;
  summary?: string;
  contentPreview?: string;
  storageType: 'inline_preview' | 'metadata_only';
  createdAt?: unknown;
}

export interface GisLayer {
  id: string;
  projectId?: string;
  clientUid?: string;
  name: string;
  sourceFormat: 'geojson' | 'kml' | 'kmz' | 'csv' | 'xlsx' | 'manual_marker';
  verified: boolean;
  centerLat: number;
  centerLng: number;
  featureCount: number;
  geojsonData?: string;
  equipmentUsed?: string;
  uploadedByName?: string;
  createdAt?: unknown;
}

export interface Quotation {
  id: string;
  quoteNumber: string;
  clientUid: string;
  clientName: string;
  projectId?: string;
  requestId?: string;
  surveyType: string;
  location: string;
  areaText?: string;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  currency: string;
  lineItemsSummary?: string;
  notes?: string;
  status: QuoteStatus;
  humanVerified: boolean;
  verifiedBy?: string;
  aiAssisted: boolean;
  isDemo: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StaffMember {
  id: string;
  name: string;
  role: string;
  phone: string;
  email?: string;
  specialization?: string;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EquipmentItem {
  id: string;
  name: string;
  model: string;
  serialNumber?: string;
  category: EquipmentCategory;
  status: EquipmentStatus;
  lastCalibration?: string;
  assignedProjectCode?: string;
  notes?: string;
  updatedAt?: unknown;
}

export interface ScheduleItem {
  id: string;
  title: string;
  projectId?: string;
  clientUid: string;
  surveyorName?: string;
  equipmentName?: string;
  visitDate: string;
  timeSlot: string;
  location: string;
  status: ScheduleStatus;
  isDemo: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NotificationItem {
  id: string;
  recipientUid: string;
  dedupeKey?: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  read: boolean;
  createdAt?: unknown;
}

export interface AiSession {
  id: string;
  ownerUid: string;
  title: string;
  activeAgent: AgentId;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AiMessage {
  id: string;
  role: 'user' | 'assistant';
  agentId?: string;
  text: string;
  requiresHumanVerification?: boolean;
  translationHi?: string;
  translationMr?: string;
  translationEn?: string;
  createdAt?: unknown;
}

export interface AiKnowledgeDoc {
  id: string;
  title: string;
  category: 'pricing' | 'services' | 'sop' | 'equipment' | 'legal';
  content: string;
  enabled: boolean;
  updatedAt?: unknown;
}

export interface AiAgentConfig {
  id: string;
  agentId: AgentId;
  displayName: string;
  enabled: boolean;
  instructions?: string;
  requireVerification: boolean;
  updatedAt?: unknown;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId?: string;
  details?: string;
  createdAt?: unknown;
}

export const DEFAULT_BUSINESS_RATES: Record<string, string | number> = {
  'Boundary & Land Measurement (per plot/acre)': 'Configured after site extent check (ask Amir Mulani)',
  'Topographic & Contour Survey': 'Depends on contour interval (0.25m / 0.5m / 1.0m) & site area',
  'Layout Marking': 'Quoted per plot or total layout area',
  'Road & Canal Levelling': 'Quoted per km / chainage interval',
  'Subdivision Plans': 'Depends on number of shares & pegging scope',
  'Construction Stakeout': 'Quoted per visit or full building gridline package',
  'Mobilization / Travel': 'Based on distance from Daund office',
};

export const AGENT_METADATA: Record<
  AgentId,
  { label: string; shortLabel: string; description: string; color: string }
> = {
  orchestrator: {
    label: 'SurveyX AI Orchestrator',
    shortLabel: 'Auto-Route',
    description: 'Automatically routes your question to the best S.R. Associates specialist agent.',
    color: '#168BFF',
  },
  client_support: {
    label: 'Client Support Agent',
    shortLabel: 'Support',
    description: 'Services, preparation checklists, working hours & survey timelines.',
    color: '#00C8FF',
  },
  quotation: {
    label: 'Quotation Agent',
    shortLabel: 'Quotation',
    description: 'Draft fee estimates from configured company rates (human verification required).',
    color: '#168BFF',
  },
  gis_analysis: {
    label: 'GIS Analysis Agent',
    shortLabel: 'GIS',
    description: 'Reviews GeoJSON/KML/CSV layers, GPS coordinates & Trimble R12i / Leica TS16 notes.',
    color: '#00C8FF',
  },
  document: {
    label: 'Document Agent',
    shortLabel: 'Documents',
    description: 'Summarizes uploaded PDFs, photos, 7/12 extracts & drawings.',
    color: '#38BDF8',
  },
  project_manager: {
    label: 'Project Manager Agent',
    shortLabel: 'Projects',
    description: 'Project milestones, surveyor schedules & equipment allocation summaries.',
    color: '#10B981',
  },
};

export interface CmsSiteConfig {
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
  equipmentShowcase?: import('../config/equipmentShowcase').EquipmentShowcaseConfig;
}

export interface CmsSectionItem {
  id: number;
  slug: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  body: string;
  sectionType: string;
  navLabel: string;
  showInNav: boolean;
  visible: boolean;
  status: 'draft' | 'published';
  sortOrder: number;
  dataJson?: string | null;
}

export type WebsiteSectionPlacement =
  | 'homepage'
  | 'about'
  | 'projects'
  | 'team'
  | 'gallery'
  | 'working_process'
  | 'field_operations';

export interface GalleryCategoryItem {
  id: number;
  slug: string;
  title: string;
  description: string;
  visible: boolean;
  sortOrder: number;
}

export interface GalleryImageItem {
  id: number;
  categoryId: number;
  projectTitle: string;
  projectName?: string;
  caption: string;
  location: string;
  surveyType?: string;
  dateOfWork?: string;
  equipmentUsed?: string;
  additionalInfo?: string;
  focalPosition?: string;
  assignedSections?: WebsiteSectionPlacement[];
  mimeType: string;
  sizeBytes: number;
  width?: number | null;
  height?: number | null;
  imageUrl: string;
  isCover: boolean;
  isDemo: boolean;
  visible: boolean;
  status: 'draft' | 'published';
  sortOrder: number;
  createdAt?: string;
}

export interface ProcessStepItem {
  id: number;
  stepNumber: number;
  title: string;
  subtitle: string;
  caption: string;
  detail: string;
  imageUrl: string;
  isDemo: boolean;
  visible: boolean;
  sortOrder: number;
}

export interface CmsRevisionItem {
  id: number;
  actorUid: string;
  actorEmail: string;
  action: string;
  summary: string;
  createdAt: string;
}

export interface SiteDocumentAnalysisResult {
  id?: number;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  documentOverview: string;
  visibleBoundaryConditions: string[];
  identifiedFeatures: string[];
  possibleObservations: string[];
  missingInformation: string[];
  recommendedNextSteps: string[];
  disclaimer: string;
  createdAt?: string;
}

