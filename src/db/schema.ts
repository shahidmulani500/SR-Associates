import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

// ===========================================================================
// 1. AUTHENTICATION, RBAC & USER MANAGEMENT
// ===========================================================================

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  phone: text('phone'),
  role: text('role').notNull().default('client'),
  passwordHash: text('password_hash'),
  passwordSalt: text('password_salt'),
  authProvider: text('auth_provider').notNull().default('google'),
  emailVerified: boolean('email_verified').notNull().default(false),
  isActive: boolean('is_active').notNull().default(true),
  resetTokenHash: text('reset_token_hash'),
  resetTokenExpiresAt: timestamp('reset_token_expires_at'),
  lastLoginAt: timestamp('last_login_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const userProfiles = pgTable('user_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  fullName: text('full_name'),
  phone: text('phone'),
  alternatePhone: text('alternate_phone'),
  companyOrVillage: text('company_or_village'),
  address: text('address'),
  city: text('city'),
  pincode: text('pincode'),
  avatarUrl: text('avatar_url'),
  bio: text('bio'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const userPreferences = pgTable('user_preferences', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  language: text('language').notNull().default('en'),
  theme: text('theme').notNull().default('light'),
  accentColor: text('accent_color').notNull().default('#8C5828'),
  defaultAreaUnit: text('default_area_unit').notNull().default('guntha'),
  notificationsEnabled: boolean('notifications_enabled').notNull().default(true),
  pushEnabled: boolean('push_enabled').notNull().default(false),
  soundEnabled: boolean('sound_enabled').notNull().default(true),
  soundVolume: integer('sound_volume').notNull().default(65),
  swipeEnabled: boolean('swipe_enabled').notNull().default(true),
  compactDashboard: boolean('compact_dashboard').notNull().default(false),
  mapStyle: text('map_style').notNull().default('street'),
  dashboardLayout: text('dashboard_layout').notNull().default('standard'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const roles = pgTable('roles', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  description: text('description'),
  isSystem: boolean('is_system').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const permissions = pgTable('permissions', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  description: text('description'),
});

export const rolePermissions = pgTable('role_permissions', {
  id: serial('id').primaryKey(),
  roleId: integer('role_id')
    .references(() => roles.id, { onDelete: 'cascade' })
    .notNull(),
  permissionId: integer('permission_id')
    .references(() => permissions.id, { onDelete: 'cascade' })
    .notNull(),
});

export const userSessions = pgTable('user_sessions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  sessionTokenHash: text('session_token_hash').notNull().unique(),
  isAdminSession: boolean('is_admin_session').notNull().default(false),
  userAgent: text('user_agent'),
  ipAddress: text('ip_address'),
  expiresAt: timestamp('expires_at').notNull(),
  revokedAt: timestamp('revoked_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ===========================================================================
// 2. BUSINESS CONFIGURATION
// ===========================================================================

export const companySettings = pgTable('company_settings', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  companyName: text('company_name').notNull(),
  tagline: text('tagline').notNull(),
  ownerName: text('owner_name').notNull(),
  phone: text('phone').notNull(),
  email: text('email').notNull(),
  directEmail: text('direct_email'),
  address: text('address').notNull(),
  serviceArea: text('service_area'),
  workingHours: text('working_hours').notNull(),
  disclaimer: text('disclaimer').notNull(),
  logoUrl: text('logo_url'),
  whatsappAdminNumber: text('whatsapp_admin_number'),
  whatsappAutoSend: boolean('whatsapp_auto_send').notNull().default(true),
  whatsappVerified: boolean('whatsapp_verified').notNull().default(false),
  whatsappLastStatus: text('whatsapp_last_status'),
  whatsappLastError: text('whatsapp_last_error'),
  whatsappLastTestedAt: timestamp('whatsapp_last_tested_at'),
  updatedByUid: text('updated_by_uid'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const businessHours = pgTable('business_hours', {
  id: serial('id').primaryKey(),
  dayOfWeek: integer('day_of_week').notNull().unique(), // 0=Sunday .. 6=Saturday
  dayLabel: text('day_label').notNull(),
  openTime: text('open_time').notNull().default('09:00'),
  closeTime: text('close_time').notNull().default('18:00'),
  isClosed: boolean('is_closed').notNull().default(false),
});

export const surveyServices = pgTable('survey_services', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  shortDesc: text('short_desc').notNull(),
  deliverablesText: text('deliverables_text'),
  whoNeedsIt: text('who_needs_it'),
  defaultEquipment: text('default_equipment'),
  active: boolean('active').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const servicePricing = pgTable('service_pricing', {
  id: serial('id').primaryKey(),
  serviceId: integer('service_id').references(() => surveyServices.id, { onDelete: 'set null' }),
  serviceName: text('service_name').notNull().unique(),
  unitLabel: text('unit_label').notNull().default('per plot / visit'),
  basePriceInr: doublePrecision('base_price_inr'),
  ratePerUnitInr: doublePrecision('rate_per_unit_inr'),
  taxPct: doublePrecision('tax_pct').notNull().default(18),
  notes: text('notes'),
  active: boolean('active').notNull().default(true),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const teamMembers = pgTable('team_members', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  name: text('name').notNull(),
  roleTitle: text('role_title').notNull(),
  phone: text('phone').notNull(),
  email: text('email'),
  specialization: text('specialization'),
  photoData: text('photo_data'),
  photoMime: text('photo_mime'),
  shortBio: text('short_bio').notNull().default(''),
  qualification: text('qualification').notNull().default(''),
  experience: text('experience').notNull().default(''),
  expertise: text('expertise').notNull().default(''),
  responsibilities: text('responsibilities').notNull().default(''),
  detailedBio: text('detailed_bio').notNull().default(''),
  sortOrder: integer('sort_order').notNull().default(0),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const surveyEquipment = pgTable('survey_equipment', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  model: text('model').notNull(),
  category: text('category').notNull(), // gnss_rtk | total_station | auto_level | accessory
  serialNumber: text('serial_number'),
  status: text('status').notNull().default('available'), // available | in_field | calibration | maintenance
  lastCalibration: text('last_calibration'),
  nextCalibration: text('next_calibration'),
  notes: text('notes'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ===========================================================================
// 3. SURVEY OPERATIONS & SCHEDULING
// ===========================================================================

export const surveyRequests = pgTable('survey_requests', {
  id: serial('id').primaryKey(),
  referenceId: text('reference_id').notNull().unique(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  clientName: text('client_name').notNull(),
  phone: text('phone').notNull(),
  email: text('email'),
  surveyType: text('survey_type').notNull(),
  location: text('location').notNull(),
  lat: doublePrecision('lat'),
  lng: doublePrecision('lng'),
  areaValue: text('area_value'),
  areaUnit: text('area_unit'),
  preferredDate: text('preferred_date'),
  urgency: text('urgency').notNull().default('normal'), // normal | priority | urgent
  propertyDesc: text('property_desc'),
  requiredWork: text('required_work'),
  attachmentsJson: text('attachments_json'),
  notes: text('notes'),
  status: text('status').notNull().default('pending'), // new_request | under_review | contacted | quotation_prepared | quotation_sent | approved | rejected | completed | converted
  statusTokenHash: text('status_token_hash'),
  decisionStatus: text('decision_status').notNull().default('pending'), // pending | accepted | rejected
  decisionReason: text('decision_reason'),
  decisionAt: timestamp('decision_at'),
  decisionByUid: text('decision_by_uid'),
  decisionByName: text('decision_by_name'),
  receiptJpgUrl: text('receipt_jpg_url'),
  receiptJpgPath: text('receipt_jpg_path'),
  whatsappStatus: text('whatsapp_status').notNull().default('pending'), // pending | not_configured | sent | failed | skipped
  whatsappMessageId: text('whatsapp_message_id'),
  whatsappError: text('whatsapp_error'),
  whatsappSentAt: timestamp('whatsapp_sent_at'),
  whatsappAttempts: integer('whatsapp_attempts').notNull().default(0),
  convertedProjectCode: text('converted_project_code'),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const surveyProjects = pgTable('survey_projects', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  title: text('title').notNull(),
  requestId: integer('request_id').references(() => surveyRequests.id, { onDelete: 'set null' }),
  clientUserId: integer('client_user_id').references(() => users.id, { onDelete: 'set null' }),
  clientName: text('client_name').notNull(),
  clientEmail: text('client_email'),
  surveyType: text('survey_type').notNull(),
  location: text('location').notNull(),
  lat: doublePrecision('lat'),
  lng: doublePrecision('lng'),
  areaText: text('area_text'),
  status: text('status').notNull().default('intake'),
  progressPct: integer('progress_pct').notNull().default(0),
  assignedSurveyorId: integer('assigned_surveyor_id').references(() => teamMembers.id, {
    onDelete: 'set null',
  }),
  assignedSurveyorName: text('assigned_surveyor_name'),
  assignedEquipment: text('assigned_equipment'),
  scheduledDate: text('scheduled_date'),
  priority: text('priority').notNull().default('normal'),
  dueDate: text('due_date'),
  summary: text('summary'),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const surveySites = pgTable('survey_sites', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id').references(() => surveyProjects.id, { onDelete: 'cascade' }),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  siteName: text('site_name').notNull(),
  village: text('village'),
  taluka: text('taluka'),
  district: text('district'),
  gatSurveyNo: text('gat_survey_no'),
  address: text('address').notNull(),
  lat: doublePrecision('lat'),
  lng: doublePrecision('lng'),
  approxAreaText: text('approx_area_text'),
  landType: text('land_type'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const surveySchedules = pgTable('survey_schedules', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id').references(() => surveyProjects.id, { onDelete: 'set null' }),
  clientUserId: integer('client_user_id').references(() => users.id, { onDelete: 'set null' }),
  surveyorMemberId: integer('surveyor_member_id').references(() => teamMembers.id, {
    onDelete: 'set null',
  }),
  surveyorName: text('surveyor_name'),
  equipmentId: integer('equipment_id').references(() => surveyEquipment.id, {
    onDelete: 'set null',
  }),
  equipmentName: text('equipment_name'),
  title: text('title').notNull(),
  visitDate: text('visit_date').notNull(),
  timeSlot: text('time_slot').notNull(),
  startHour: integer('start_hour').notNull().default(9),
  endHour: integer('end_hour').notNull().default(12),
  location: text('location').notNull(),
  status: text('status').notNull().default('scheduled'), // scheduled | confirmed | rescheduled | completed | cancelled
  notes: text('notes'),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const surveyTimeHolds = pgTable('survey_time_holds', {
  id: serial('id').primaryKey(),
  scheduleId: integer('schedule_id').references(() => surveySchedules.id, { onDelete: 'set null' }),
  surveyorName: text('surveyor_name'),
  equipmentName: text('equipment_name'),
  holdDate: text('hold_date').notNull(),
  timeSlot: text('time_slot').notNull(),
  reason: text('reason'),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const equipmentAssignments = pgTable('equipment_assignments', {
  id: serial('id').primaryKey(),
  equipmentId: integer('equipment_id')
    .references(() => surveyEquipment.id, { onDelete: 'cascade' })
    .notNull(),
  projectId: integer('project_id').references(() => surveyProjects.id, { onDelete: 'set null' }),
  scheduleId: integer('schedule_id').references(() => surveySchedules.id, { onDelete: 'set null' }),
  assignedToMemberId: integer('assigned_to_member_id').references(() => teamMembers.id, {
    onDelete: 'set null',
  }),
  assignedDate: text('assigned_date').notNull(),
  returnedDate: text('returned_date'),
  status: text('status').notNull().default('assigned'), // assigned | returned
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const projectAssignments = pgTable('project_assignments', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id')
    .references(() => surveyProjects.id, { onDelete: 'cascade' })
    .notNull(),
  memberId: integer('member_id').references(() => teamMembers.id, { onDelete: 'set null' }),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  roleInProject: text('role_in_project').notNull().default('lead_surveyor'),
  assignedAt: timestamp('assigned_at').defaultNow().notNull(),
});

export const projectMilestones = pgTable('project_milestones', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id')
    .references(() => surveyProjects.id, { onDelete: 'cascade' })
    .notNull(),
  stepOrder: integer('step_order').notNull(),
  slug: text('slug').notNull(),
  title: text('title').notNull(),
  status: text('status').notNull().default('pending'), // pending | in_progress | completed | skipped
  notes: text('notes'),
  completedAt: timestamp('completed_at'),
  updatedByUid: text('updated_by_uid'),
});

export const fieldUpdates = pgTable('field_updates', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id')
    .references(() => surveyProjects.id, { onDelete: 'cascade' })
    .notNull(),
  authorUid: text('author_uid').notNull(),
  authorName: text('author_name').notNull(),
  stage: text('stage').notNull(),
  note: text('note').notNull(),
  coordinatesNote: text('coordinates_note'),
  clientVisible: boolean('client_visible').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const surveyObservations = pgTable('survey_observations', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id')
    .references(() => surveyProjects.id, { onDelete: 'cascade' })
    .notNull(),
  stationName: text('station_name').notNull(),
  instrumentName: text('instrument_name').notNull(),
  easting: doublePrecision('easting'),
  northing: doublePrecision('northing'),
  elevationRl: doublePrecision('elevation_rl'),
  lat: doublePrecision('lat'),
  lng: doublePrecision('lng'),
  bsReading: doublePrecision('bs_reading'),
  fsReading: doublePrecision('fs_reading'),
  remarks: text('remarks'),
  recordedBy: text('recorded_by'),
  recordedAt: timestamp('recorded_at').defaultNow().notNull(),
});

export const projectStatusHistory = pgTable('project_status_history', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id')
    .references(() => surveyProjects.id, { onDelete: 'cascade' })
    .notNull(),
  fromStatus: text('from_status'),
  toStatus: text('to_status').notNull(),
  progressPct: integer('progress_pct').notNull(),
  changedByUid: text('changed_by_uid').notNull(),
  changedByName: text('changed_by_name'),
  note: text('note'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ===========================================================================
// 4. COMMERCIAL MANAGEMENT (QUOTATIONS)
// ===========================================================================

export const quotations = pgTable('quotations', {
  id: serial('id').primaryKey(),
  quoteNumber: text('quote_number').notNull().unique(),
  requestId: integer('request_id').references(() => surveyRequests.id, { onDelete: 'set null' }),
  projectId: integer('project_id').references(() => surveyProjects.id, { onDelete: 'set null' }),
  clientUserId: integer('client_user_id').references(() => users.id, { onDelete: 'set null' }),
  clientName: text('client_name').notNull(),
  projectCode: text('project_code'),
  surveyType: text('survey_type').notNull(),
  location: text('location'),
  areaText: text('area_text'),
  subtotal: doublePrecision('subtotal').notNull().default(0),
  taxAmount: doublePrecision('tax_amount').notNull().default(0),
  discountAmount: doublePrecision('discount_amount').notNull().default(0),
  totalAmount: doublePrecision('total_amount'),
  currency: text('currency').notNull().default('INR'),
  workDescription: text('work_description'),
  termsText: text('terms_text'),
  validUntil: text('valid_until'),
  status: text('status').notNull().default('draft'), // draft | sent | approved | revision_requested | rejected | archived
  humanVerified: boolean('human_verified').notNull().default(false),
  verifiedBy: text('verified_by'),
  aiAssisted: boolean('ai_assisted').notNull().default(false),
  notes: text('notes'),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const quotationItems = pgTable('quotation_items', {
  id: serial('id').primaryKey(),
  quotationId: integer('quotation_id')
    .references(() => quotations.id, { onDelete: 'cascade' })
    .notNull(),
  description: text('description').notNull(),
  quantity: doublePrecision('quantity').notNull().default(1),
  unit: text('unit').notNull().default('job'),
  unitPrice: doublePrecision('unit_price').notNull().default(0),
  lineTotal: doublePrecision('line_total').notNull().default(0),
});

export const quotationRevisions = pgTable('quotation_revisions', {
  id: serial('id').primaryKey(),
  quotationId: integer('quotation_id')
    .references(() => quotations.id, { onDelete: 'cascade' })
    .notNull(),
  versionNumber: integer('version_number').notNull(),
  previousTotal: doublePrecision('previous_total'),
  newTotal: doublePrecision('new_total'),
  reason: text('reason').notNull(),
  createdByUid: text('created_by_uid').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const quotationApprovals = pgTable('quotation_approvals', {
  id: serial('id').primaryKey(),
  quotationId: integer('quotation_id')
    .references(() => quotations.id, { onDelete: 'cascade' })
    .notNull(),
  action: text('action').notNull(), // approved | rejected | revision_requested
  actorUid: text('actor_uid').notNull(),
  actorName: text('actor_name'),
  comment: text('comment'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ===========================================================================
// 5. DOCUMENTS & GIS
// ===========================================================================

export const documents = pgTable('documents', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id').references(() => surveyProjects.id, { onDelete: 'cascade' }),
  clientUserId: integer('client_user_id').references(() => users.id, { onDelete: 'set null' }),
  uploadedByUid: text('uploaded_by_uid').notNull(),
  uploadedByName: text('uploaded_by_name').notNull(),
  title: text('title').notNull(),
  fileName: text('file_name').notNull(),
  folder: text('folder').notNull().default('land_records'),
  mimeType: text('mime_type').notNull(),
  sizeBytes: integer('size_bytes').notNull().default(0),
  version: integer('version').notNull().default(1),
  clientVisible: boolean('client_visible').notNull().default(true),
  verified: boolean('verified').notNull().default(false),
  summary: text('summary'),
  storageType: text('storage_type').notNull().default('db_inline'), // db_inline | metadata_only
  contentData: text('content_data'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const documentVersions = pgTable('document_versions', {
  id: serial('id').primaryKey(),
  documentId: integer('document_id')
    .references(() => documents.id, { onDelete: 'cascade' })
    .notNull(),
  versionNumber: integer('version_number').notNull(),
  fileName: text('file_name').notNull(),
  sizeBytes: integer('size_bytes').notNull().default(0),
  uploadedByName: text('uploaded_by_name').notNull(),
  changeNote: text('change_note'),
  contentData: text('content_data'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const surveyReports = pgTable('survey_reports', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id')
    .references(() => surveyProjects.id, { onDelete: 'cascade' })
    .notNull(),
  reportCode: text('report_code').notNull().unique(),
  title: text('title').notNull(),
  reportType: text('report_type').notNull().default('summary'),
  summary: text('summary'),
  clientVisible: boolean('client_visible').notNull().default(true),
  verified: boolean('verified').notNull().default(false),
  generatedBy: text('generated_by'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const gisLayers = pgTable('gis_layers', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id').references(() => surveyProjects.id, { onDelete: 'cascade' }),
  clientUserId: integer('client_user_id').references(() => users.id, { onDelete: 'set null' }),
  name: text('name').notNull(),
  sourceFormat: text('source_format').notNull(),
  verified: boolean('verified').notNull().default(false),
  centerLat: doublePrecision('center_lat').notNull(),
  centerLng: doublePrecision('center_lng').notNull(),
  featureCount: integer('feature_count').notNull().default(0),
  geojsonData: text('geojson_data'),
  equipmentUsed: text('equipment_used'),
  uploadedByName: text('uploaded_by_name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const gisFeatures = pgTable('gis_features', {
  id: serial('id').primaryKey(),
  layerId: integer('layer_id')
    .references(() => gisLayers.id, { onDelete: 'cascade' })
    .notNull(),
  featureType: text('feature_type').notNull(),
  label: text('label'),
  geometryJson: text('geometry_json').notNull(),
  propertiesJson: text('properties_json'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const siteCoordinates = pgTable('site_coordinates', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id').references(() => surveyProjects.id, { onDelete: 'cascade' }),
  label: text('label').notNull(),
  lat: doublePrecision('lat').notNull(),
  lng: doublePrecision('lng').notNull(),
  elevation: doublePrecision('elevation'),
  utmZone: text('utm_zone'),
  easting: doublePrecision('easting'),
  northing: doublePrecision('northing'),
  source: text('source').notNull().default('map_pin'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const mapSnapshots = pgTable('map_snapshots', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id').references(() => surveyProjects.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  centerLat: doublePrecision('center_lat').notNull(),
  centerLng: doublePrecision('center_lng').notNull(),
  zoom: integer('zoom').notNull().default(15),
  baseLayer: text('base_layer').notNull().default('street'),
  createdByUid: text('created_by_uid').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ===========================================================================
// 6. COMMUNICATION, NOTIFICATIONS & AI
// ===========================================================================

export const messages = pgTable('messages', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id').references(() => surveyProjects.id, { onDelete: 'cascade' }),
  senderUserId: integer('sender_user_id').references(() => users.id, { onDelete: 'set null' }),
  senderName: text('sender_name').notNull(),
  senderRole: text('sender_role').notNull().default('client'),
  recipientUserId: integer('recipient_user_id').references(() => users.id, { onDelete: 'set null' }),
  body: text('body').notNull(),
  translatedHi: text('translated_hi'),
  translatedMr: text('translated_mr'),
  readAt: timestamp('read_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  recipientUid: text('recipient_uid').notNull(),
  dedupeKey: text('dedupe_key').unique(),
  type: text('type').notNull().default('system'),
  title: text('title').notNull(),
  message: text('message').notNull(),
  link: text('link'),
  read: boolean('read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const pushSubscriptions = pgTable('push_subscriptions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  endpoint: text('endpoint').notNull().unique(),
  p256dh: text('p256dh').notNull(),
  authKey: text('auth_key').notNull(),
  userAgent: text('user_agent'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const aiConversations = pgTable('ai_conversations', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }),
  ownerUid: text('owner_uid').notNull(),
  title: text('title').notNull(),
  activeAgent: text('active_agent').notNull().default('orchestrator'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const aiMessages = pgTable('ai_messages', {
  id: serial('id').primaryKey(),
  conversationId: integer('conversation_id')
    .references(() => aiConversations.id, { onDelete: 'cascade' })
    .notNull(),
  role: text('role').notNull(), // user | assistant
  agentId: text('agent_id'),
  text: text('text').notNull(),
  requiresHumanVerification: boolean('requires_human_verification').notNull().default(false),
  translationHi: text('translation_hi'),
  translationMr: text('translation_mr'),
  translationEn: text('translation_en'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const aiUsageLogs = pgTable('ai_usage_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  agentId: text('agent_id').notNull(),
  endpoint: text('endpoint').notNull(),
  language: text('language').notNull().default('en'),
  latencyMs: integer('latency_ms').notNull().default(0),
  success: boolean('success').notNull().default(true),
  errorMessage: text('error_message'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const aiKnowledgeSources = pgTable('ai_knowledge_sources', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  content: text('content').notNull(),
  enabled: boolean('enabled').notNull().default(true),
  updatedByUid: text('updated_by_uid'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const aiTranslationCache = pgTable('ai_translation_cache', {
  id: serial('id').primaryKey(),
  hashKey: text('hash_key').notNull().unique(),
  targetLang: text('target_lang').notNull(),
  sourceTextPreview: text('source_text_preview'),
  translatedText: text('translated_text').notNull(),
  hitCount: integer('hit_count').notNull().default(1),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ===========================================================================
// 7. SECURITY & MONITORING
// ===========================================================================

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  actorUid: text('actor_uid').notNull(),
  actorEmail: text('actor_email'),
  action: text('action').notNull(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id'),
  details: text('details'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const appErrorLogs = pgTable('app_error_logs', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid'),
  route: text('route'),
  source: text('source').notNull().default('server'),
  message: text('message').notNull(),
  stack: text('stack'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const adminActionLogs = pgTable('admin_action_logs', {
  id: serial('id').primaryKey(),
  adminUid: text('admin_uid').notNull(),
  adminEmail: text('admin_email'),
  action: text('action').notNull(),
  targetType: text('target_type').notNull(),
  targetId: text('target_id'),
  payloadSummary: text('payload_summary'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const systemEvents = pgTable('system_events', {
  id: serial('id').primaryKey(),
  eventType: text('event_type').notNull(),
  severity: text('severity').notNull().default('info'), // info | warn | critical
  message: text('message').notNull(),
  metadataJson: text('metadata_json'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ===========================================================================
// DRIZZLE RELATIONS
// ===========================================================================

export const usersRelations = relations(users, ({ one, many }) => ({
  profile: one(userProfiles, {
    fields: [users.id],
    references: [userProfiles.userId],
  }),
  preferences: one(userPreferences, {
    fields: [users.id],
    references: [userPreferences.userId],
  }),
  sessions: many(userSessions),
  surveyRequests: many(surveyRequests),
  surveyProjects: many(surveyProjects),
  quotations: many(quotations),
}));

export const userPreferencesRelations = relations(userPreferences, ({ one }) => ({
  user: one(users, {
    fields: [userPreferences.userId],
    references: [users.id],
  }),
}));

export const surveyRequestsRelations = relations(surveyRequests, ({ one }) => ({
  user: one(users, {
    fields: [surveyRequests.userId],
    references: [users.id],
  }),
}));

export const surveyProjectsRelations = relations(surveyProjects, ({ one, many }) => ({
  client: one(users, {
    fields: [surveyProjects.clientUserId],
    references: [users.id],
  }),
  milestones: many(projectMilestones),
  fieldUpdates: many(fieldUpdates),
  documents: many(documents),
  gisLayers: many(gisLayers),
}));

export const quotationsRelations = relations(quotations, ({ one, many }) => ({
  client: one(users, {
    fields: [quotations.clientUserId],
    references: [users.id],
  }),
  items: many(quotationItems),
  revisions: many(quotationRevisions),
  approvals: many(quotationApprovals),
}));

// ===========================================================================
// 8. WEBSITE CMS, 3D WORK GALLERY, 5-STEP PROCESS & AI DOCUMENT ANALYSIS
// ===========================================================================

export const cmsSiteConfig = pgTable('cms_site_config', {
  id: serial('id').primaryKey(),
  configKey: text('config_key').notNull().unique(), // 'draft' | 'published'
  payloadJson: text('payload_json').notNull(),
  updatedByUid: text('updated_by_uid'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const cmsSections = pgTable('cms_sections', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull(),
  eyebrow: text('eyebrow').notNull().default(''),
  title: text('title').notNull(),
  subtitle: text('subtitle').notNull().default(''),
  body: text('body').notNull().default(''),
  sectionType: text('section_type').notNull().default('custom'), // hero|banner|text|cards|gallery|process|gis|ai|contact|custom
  navLabel: text('nav_label').notNull().default(''),
  showInNav: boolean('show_in_nav').notNull().default(false),
  visible: boolean('visible').notNull().default(true),
  status: text('status').notNull().default('published'), // draft | published
  sortOrder: integer('sort_order').notNull().default(0),
  dataJson: text('data_json'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const cmsRevisions = pgTable('cms_revisions', {
  id: serial('id').primaryKey(),
  actorUid: text('actor_uid').notNull(),
  actorEmail: text('actor_email'),
  action: text('action').notNull(),
  summary: text('summary').notNull(),
  snapshotJson: text('snapshot_json').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const galleryCategories = pgTable('gallery_categories', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  visible: boolean('visible').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const galleryImages = pgTable(
  'gallery_images',
  {
    id: serial('id').primaryKey(),
    categoryId: integer('category_id')
      .references(() => galleryCategories.id, { onDelete: 'cascade' })
      .notNull(),
    projectTitle: text('project_title').notNull(),
    projectName: text('project_name').notNull().default(''),
    caption: text('caption').notNull().default(''),
    location: text('location').notNull().default('Daund, Pune'),
    surveyType: text('survey_type').notNull().default(''),
    dateOfWork: text('date_of_work').notNull().default(''),
    equipmentUsed: text('equipment_used').notNull().default(''),
    additionalInfo: text('additional_info').notNull().default(''),
    focalPosition: text('focal_position').notNull().default('center'),
    assignedSections: text('assigned_sections').notNull().default('["gallery"]'),
    mimeType: text('mime_type').notNull().default('image/jpeg'),
    sizeBytes: integer('size_bytes').notNull().default(0),
    width: integer('width'),
    height: integer('height'),
    imageUrl: text('image_url'),
    dataBase64: text('data_base64'),
    isCover: boolean('is_cover').notNull().default(false),
    isDemo: boolean('is_demo').notNull().default(false),
    visible: boolean('visible').notNull().default(true),
    status: text('status').notNull().default('published'), // draft | published
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_gallery_images_cat').on(table.categoryId),
    index('idx_gallery_images_vis_status').on(table.visible, table.status),
    index('idx_gallery_images_sort').on(table.sortOrder, table.id),
  ]
);

export const processSteps = pgTable('process_steps', {
  id: serial('id').primaryKey(),
  stepNumber: integer('step_number').notNull(),
  title: text('title').notNull(),
  subtitle: text('subtitle').notNull().default(''),
  caption: text('caption').notNull().default(''),
  detail: text('detail').notNull().default(''),
  imageUrl: text('image_url'),
  dataBase64: text('data_base64'),
  mimeType: text('mime_type'),
  isDemo: boolean('is_demo').notNull().default(true),
  visible: boolean('visible').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const surveyDocumentAnalyses = pgTable('survey_document_analyses', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  uploadedByUid: text('uploaded_by_uid').notNull(),
  fileName: text('file_name').notNull(),
  mimeType: text('mime_type').notNull(),
  sizeBytes: integer('size_bytes').notNull().default(0),
  overviewJson: text('overview_json').notNull(),
  boundaryConditionsJson: text('boundary_conditions_json').notNull(),
  featuresJson: text('features_json').notNull(),
  observationsJson: text('observations_json').notNull(),
  missingInfoJson: text('missing_info_json').notNull(),
  nextStepsJson: text('next_steps_json').notNull(),
  disclaimer: text('disclaimer').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const equipmentModels = pgTable('equipment_models', {
  id: serial('id').primaryKey(),
  instrument: text('instrument').notNull().unique(), // 'leica' | 'trimble'
  filename: text('filename').notNull(),
  format: text('format').notNull(), // 'glb' | 'gltf'
  mimeType: text('mime_type').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  dataBase64: text('data_base64').notNull(),
  uploadedByUid: text('uploaded_by_uid'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const publicSurveyProjects = pgTable('public_survey_projects', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  projectType: text('project_type').notNull().default('Boundary & Land Measurement'),
  location: text('location').notNull().default(''),
  description: text('description').notNull().default(''),
  siteImagesJson: text('site_images_json').notNull().default('[]'),
  published: boolean('published').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const galleryCategoriesRelations = relations(galleryCategories, ({ many }) => ({
  images: many(galleryImages),
}));

export const galleryImagesRelations = relations(galleryImages, ({ one }) => ({
  category: one(galleryCategories, {
    fields: [galleryImages.categoryId],
    references: [galleryCategories.id],
  }),
}));


