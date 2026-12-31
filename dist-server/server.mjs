var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// server.ts
import "dotenv/config";
import express2 from "express";
import crypto6 from "node:crypto";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { and as and5, desc as desc5, eq as eq8, sql } from "drizzle-orm";

// src/lib/firebase-admin.ts
import { initializeApp, getApps, getApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

// firebase-applet-config.json
var firebase_applet_config_default = {
  projectId: "praxis-card-j07pf",
  appId: "1:204679802330:web:5bf6974ae71a4a200ca4e3",
  apiKey: "AIzaSyBdrJ_WP8IhU_H_sxDvSiyT72AXOtw_Rpo",
  authDomain: "praxis-card-j07pf.firebaseapp.com",
  firestoreDatabaseId: "ai-studio-srassociates-285846fa-5d6c-4a6a-bc14-5a50f90bcd22",
  storageBucket: "praxis-card-j07pf.firebasestorage.app",
  messagingSenderId: "204679802330",
  measurementId: "",
  oAuthClientId: "204679802330-m6nks75jiibp36cvunrvu95sesf1f3s0.apps.googleusercontent.com",
  recaptchaSiteKey: ""
};

// src/lib/firebase-admin.ts
var adminApp = getApps().length ? getApp() : initializeApp({
  // verifyIdToken() validates signatures against Google's public certs over HTTPS and needs zero IAM.
  projectId: firebase_applet_config_default.projectId
});
var adminAuth = getAuth(adminApp);

// src/middleware/auth.ts
var requireAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorized: Missing token" });
    return;
  }
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    res.status(401).json({ error: "Unauthorized: Empty token" });
    return;
  }
  try {
    req.user = await adminAuth.verifyIdToken(token);
    next();
  } catch (error) {
    console.error("Error verifying Firebase ID token:", error);
    res.status(401).json({ error: "Unauthorized: Invalid token" });
  }
};

// src/db/users.ts
import { desc, eq } from "drizzle-orm";

// src/db/index.ts
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

// src/db/schema.ts
var schema_exports = {};
__export(schema_exports, {
  adminActionLogs: () => adminActionLogs,
  aiConversations: () => aiConversations,
  aiKnowledgeSources: () => aiKnowledgeSources,
  aiMessages: () => aiMessages,
  aiTranslationCache: () => aiTranslationCache,
  aiUsageLogs: () => aiUsageLogs,
  appErrorLogs: () => appErrorLogs,
  auditLogs: () => auditLogs,
  businessHours: () => businessHours,
  cmsRevisions: () => cmsRevisions,
  cmsSections: () => cmsSections,
  cmsSiteConfig: () => cmsSiteConfig,
  companySettings: () => companySettings,
  documentVersions: () => documentVersions,
  documents: () => documents,
  equipmentAssignments: () => equipmentAssignments,
  equipmentModels: () => equipmentModels,
  fieldUpdates: () => fieldUpdates,
  galleryCategories: () => galleryCategories,
  galleryCategoriesRelations: () => galleryCategoriesRelations,
  galleryImages: () => galleryImages,
  galleryImagesRelations: () => galleryImagesRelations,
  gisFeatures: () => gisFeatures,
  gisLayers: () => gisLayers,
  mapSnapshots: () => mapSnapshots,
  messages: () => messages,
  notifications: () => notifications,
  permissions: () => permissions,
  processSteps: () => processSteps,
  projectAssignments: () => projectAssignments,
  projectMilestones: () => projectMilestones,
  projectStatusHistory: () => projectStatusHistory,
  pushSubscriptions: () => pushSubscriptions,
  quotationApprovals: () => quotationApprovals,
  quotationItems: () => quotationItems,
  quotationRevisions: () => quotationRevisions,
  quotations: () => quotations,
  quotationsRelations: () => quotationsRelations,
  rolePermissions: () => rolePermissions,
  roles: () => roles,
  servicePricing: () => servicePricing,
  siteCoordinates: () => siteCoordinates,
  surveyDocumentAnalyses: () => surveyDocumentAnalyses,
  surveyEquipment: () => surveyEquipment,
  surveyObservations: () => surveyObservations,
  surveyProjects: () => surveyProjects,
  surveyProjectsRelations: () => surveyProjectsRelations,
  surveyReports: () => surveyReports,
  surveyRequests: () => surveyRequests,
  surveyRequestsRelations: () => surveyRequestsRelations,
  surveySchedules: () => surveySchedules,
  surveyServices: () => surveyServices,
  surveySites: () => surveySites,
  surveyTimeHolds: () => surveyTimeHolds,
  systemEvents: () => systemEvents,
  teamMembers: () => teamMembers,
  userPreferences: () => userPreferences,
  userPreferencesRelations: () => userPreferencesRelations,
  userProfiles: () => userProfiles,
  userSessions: () => userSessions,
  users: () => users,
  usersRelations: () => usersRelations
});
import { relations } from "drizzle-orm";
import {
  boolean,
  doublePrecision,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp
} from "drizzle-orm/pg-core";
var users = pgTable("users", {
  id: serial("id").primaryKey(),
  uid: text("uid").notNull().unique(),
  email: text("email").notNull(),
  displayName: text("display_name"),
  phone: text("phone"),
  role: text("role").notNull().default("client"),
  passwordHash: text("password_hash"),
  passwordSalt: text("password_salt"),
  authProvider: text("auth_provider").notNull().default("google"),
  emailVerified: boolean("email_verified").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  resetTokenHash: text("reset_token_hash"),
  resetTokenExpiresAt: timestamp("reset_token_expires_at"),
  lastLoginAt: timestamp("last_login_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});
var userProfiles = pgTable("user_profiles", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull().unique(),
  fullName: text("full_name"),
  phone: text("phone"),
  alternatePhone: text("alternate_phone"),
  companyOrVillage: text("company_or_village"),
  address: text("address"),
  city: text("city"),
  pincode: text("pincode"),
  avatarUrl: text("avatar_url"),
  bio: text("bio"),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});
var userPreferences = pgTable("user_preferences", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull().unique(),
  language: text("language").notNull().default("en"),
  theme: text("theme").notNull().default("light"),
  accentColor: text("accent_color").notNull().default("#8C5828"),
  defaultAreaUnit: text("default_area_unit").notNull().default("guntha"),
  notificationsEnabled: boolean("notifications_enabled").notNull().default(true),
  pushEnabled: boolean("push_enabled").notNull().default(false),
  soundEnabled: boolean("sound_enabled").notNull().default(true),
  soundVolume: integer("sound_volume").notNull().default(65),
  swipeEnabled: boolean("swipe_enabled").notNull().default(true),
  compactDashboard: boolean("compact_dashboard").notNull().default(false),
  mapStyle: text("map_style").notNull().default("street"),
  dashboardLayout: text("dashboard_layout").notNull().default("standard"),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});
var roles = pgTable("roles", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  isSystem: boolean("is_system").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var permissions = pgTable("permissions", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  description: text("description")
});
var rolePermissions = pgTable("role_permissions", {
  id: serial("id").primaryKey(),
  roleId: integer("role_id").references(() => roles.id, { onDelete: "cascade" }).notNull(),
  permissionId: integer("permission_id").references(() => permissions.id, { onDelete: "cascade" }).notNull()
});
var userSessions = pgTable("user_sessions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  sessionTokenHash: text("session_token_hash").notNull().unique(),
  isAdminSession: boolean("is_admin_session").notNull().default(false),
  userAgent: text("user_agent"),
  ipAddress: text("ip_address"),
  expiresAt: timestamp("expires_at").notNull(),
  revokedAt: timestamp("revoked_at"),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var companySettings = pgTable("company_settings", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(),
  companyName: text("company_name").notNull(),
  tagline: text("tagline").notNull(),
  ownerName: text("owner_name").notNull(),
  phone: text("phone").notNull(),
  email: text("email").notNull(),
  directEmail: text("direct_email"),
  address: text("address").notNull(),
  serviceArea: text("service_area"),
  workingHours: text("working_hours").notNull(),
  disclaimer: text("disclaimer").notNull(),
  logoUrl: text("logo_url"),
  updatedByUid: text("updated_by_uid"),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});
var businessHours = pgTable("business_hours", {
  id: serial("id").primaryKey(),
  dayOfWeek: integer("day_of_week").notNull().unique(),
  // 0=Sunday .. 6=Saturday
  dayLabel: text("day_label").notNull(),
  openTime: text("open_time").notNull().default("09:00"),
  closeTime: text("close_time").notNull().default("18:00"),
  isClosed: boolean("is_closed").notNull().default(false)
});
var surveyServices = pgTable("survey_services", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  category: text("category").notNull(),
  shortDesc: text("short_desc").notNull(),
  deliverablesText: text("deliverables_text"),
  whoNeedsIt: text("who_needs_it"),
  defaultEquipment: text("default_equipment"),
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});
var servicePricing = pgTable("service_pricing", {
  id: serial("id").primaryKey(),
  serviceId: integer("service_id").references(() => surveyServices.id, { onDelete: "set null" }),
  serviceName: text("service_name").notNull().unique(),
  unitLabel: text("unit_label").notNull().default("per plot / visit"),
  basePriceInr: doublePrecision("base_price_inr"),
  ratePerUnitInr: doublePrecision("rate_per_unit_inr"),
  taxPct: doublePrecision("tax_pct").notNull().default(18),
  notes: text("notes"),
  active: boolean("active").notNull().default(true),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});
var teamMembers = pgTable("team_members", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  roleTitle: text("role_title").notNull(),
  phone: text("phone").notNull(),
  email: text("email"),
  specialization: text("specialization"),
  photoData: text("photo_data"),
  photoMime: text("photo_mime"),
  shortBio: text("short_bio").notNull().default(""),
  qualification: text("qualification").notNull().default(""),
  experience: text("experience").notNull().default(""),
  expertise: text("expertise").notNull().default(""),
  responsibilities: text("responsibilities").notNull().default(""),
  detailedBio: text("detailed_bio").notNull().default(""),
  sortOrder: integer("sort_order").notNull().default(0),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});
var surveyEquipment = pgTable("survey_equipment", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  model: text("model").notNull(),
  category: text("category").notNull(),
  // gnss_rtk | total_station | auto_level | accessory
  serialNumber: text("serial_number"),
  status: text("status").notNull().default("available"),
  // available | in_field | calibration | maintenance
  lastCalibration: text("last_calibration"),
  nextCalibration: text("next_calibration"),
  notes: text("notes"),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});
var surveyRequests = pgTable("survey_requests", {
  id: serial("id").primaryKey(),
  referenceId: text("reference_id").notNull().unique(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  clientName: text("client_name").notNull(),
  phone: text("phone").notNull(),
  email: text("email"),
  surveyType: text("survey_type").notNull(),
  location: text("location").notNull(),
  lat: doublePrecision("lat"),
  lng: doublePrecision("lng"),
  areaValue: text("area_value"),
  areaUnit: text("area_unit"),
  preferredDate: text("preferred_date"),
  urgency: text("urgency").notNull().default("normal"),
  // normal | priority | urgent
  propertyDesc: text("property_desc"),
  requiredWork: text("required_work"),
  attachmentsJson: text("attachments_json"),
  notes: text("notes"),
  status: text("status").notNull().default("pending"),
  // pending | reviewed | approved | converted | rejected
  convertedProjectCode: text("converted_project_code"),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});
var surveyProjects = pgTable("survey_projects", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  title: text("title").notNull(),
  requestId: integer("request_id").references(() => surveyRequests.id, { onDelete: "set null" }),
  clientUserId: integer("client_user_id").references(() => users.id, { onDelete: "set null" }),
  clientName: text("client_name").notNull(),
  clientEmail: text("client_email"),
  surveyType: text("survey_type").notNull(),
  location: text("location").notNull(),
  lat: doublePrecision("lat"),
  lng: doublePrecision("lng"),
  areaText: text("area_text"),
  status: text("status").notNull().default("intake"),
  progressPct: integer("progress_pct").notNull().default(0),
  assignedSurveyorId: integer("assigned_surveyor_id").references(() => teamMembers.id, {
    onDelete: "set null"
  }),
  assignedSurveyorName: text("assigned_surveyor_name"),
  assignedEquipment: text("assigned_equipment"),
  scheduledDate: text("scheduled_date"),
  priority: text("priority").notNull().default("normal"),
  dueDate: text("due_date"),
  summary: text("summary"),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});
var surveySites = pgTable("survey_sites", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").references(() => surveyProjects.id, { onDelete: "cascade" }),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  siteName: text("site_name").notNull(),
  village: text("village"),
  taluka: text("taluka"),
  district: text("district"),
  gatSurveyNo: text("gat_survey_no"),
  address: text("address").notNull(),
  lat: doublePrecision("lat"),
  lng: doublePrecision("lng"),
  approxAreaText: text("approx_area_text"),
  landType: text("land_type"),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var surveySchedules = pgTable("survey_schedules", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").references(() => surveyProjects.id, { onDelete: "set null" }),
  clientUserId: integer("client_user_id").references(() => users.id, { onDelete: "set null" }),
  surveyorMemberId: integer("surveyor_member_id").references(() => teamMembers.id, {
    onDelete: "set null"
  }),
  surveyorName: text("surveyor_name"),
  equipmentId: integer("equipment_id").references(() => surveyEquipment.id, {
    onDelete: "set null"
  }),
  equipmentName: text("equipment_name"),
  title: text("title").notNull(),
  visitDate: text("visit_date").notNull(),
  timeSlot: text("time_slot").notNull(),
  startHour: integer("start_hour").notNull().default(9),
  endHour: integer("end_hour").notNull().default(12),
  location: text("location").notNull(),
  status: text("status").notNull().default("scheduled"),
  // scheduled | confirmed | rescheduled | completed | cancelled
  notes: text("notes"),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});
var surveyTimeHolds = pgTable("survey_time_holds", {
  id: serial("id").primaryKey(),
  scheduleId: integer("schedule_id").references(() => surveySchedules.id, { onDelete: "set null" }),
  surveyorName: text("surveyor_name"),
  equipmentName: text("equipment_name"),
  holdDate: text("hold_date").notNull(),
  timeSlot: text("time_slot").notNull(),
  reason: text("reason"),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var equipmentAssignments = pgTable("equipment_assignments", {
  id: serial("id").primaryKey(),
  equipmentId: integer("equipment_id").references(() => surveyEquipment.id, { onDelete: "cascade" }).notNull(),
  projectId: integer("project_id").references(() => surveyProjects.id, { onDelete: "set null" }),
  scheduleId: integer("schedule_id").references(() => surveySchedules.id, { onDelete: "set null" }),
  assignedToMemberId: integer("assigned_to_member_id").references(() => teamMembers.id, {
    onDelete: "set null"
  }),
  assignedDate: text("assigned_date").notNull(),
  returnedDate: text("returned_date"),
  status: text("status").notNull().default("assigned"),
  // assigned | returned
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var projectAssignments = pgTable("project_assignments", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").references(() => surveyProjects.id, { onDelete: "cascade" }).notNull(),
  memberId: integer("member_id").references(() => teamMembers.id, { onDelete: "set null" }),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  roleInProject: text("role_in_project").notNull().default("lead_surveyor"),
  assignedAt: timestamp("assigned_at").defaultNow().notNull()
});
var projectMilestones = pgTable("project_milestones", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").references(() => surveyProjects.id, { onDelete: "cascade" }).notNull(),
  stepOrder: integer("step_order").notNull(),
  slug: text("slug").notNull(),
  title: text("title").notNull(),
  status: text("status").notNull().default("pending"),
  // pending | in_progress | completed | skipped
  notes: text("notes"),
  completedAt: timestamp("completed_at"),
  updatedByUid: text("updated_by_uid")
});
var fieldUpdates = pgTable("field_updates", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").references(() => surveyProjects.id, { onDelete: "cascade" }).notNull(),
  authorUid: text("author_uid").notNull(),
  authorName: text("author_name").notNull(),
  stage: text("stage").notNull(),
  note: text("note").notNull(),
  coordinatesNote: text("coordinates_note"),
  clientVisible: boolean("client_visible").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var surveyObservations = pgTable("survey_observations", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").references(() => surveyProjects.id, { onDelete: "cascade" }).notNull(),
  stationName: text("station_name").notNull(),
  instrumentName: text("instrument_name").notNull(),
  easting: doublePrecision("easting"),
  northing: doublePrecision("northing"),
  elevationRl: doublePrecision("elevation_rl"),
  lat: doublePrecision("lat"),
  lng: doublePrecision("lng"),
  bsReading: doublePrecision("bs_reading"),
  fsReading: doublePrecision("fs_reading"),
  remarks: text("remarks"),
  recordedBy: text("recorded_by"),
  recordedAt: timestamp("recorded_at").defaultNow().notNull()
});
var projectStatusHistory = pgTable("project_status_history", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").references(() => surveyProjects.id, { onDelete: "cascade" }).notNull(),
  fromStatus: text("from_status"),
  toStatus: text("to_status").notNull(),
  progressPct: integer("progress_pct").notNull(),
  changedByUid: text("changed_by_uid").notNull(),
  changedByName: text("changed_by_name"),
  note: text("note"),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var quotations = pgTable("quotations", {
  id: serial("id").primaryKey(),
  quoteNumber: text("quote_number").notNull().unique(),
  requestId: integer("request_id").references(() => surveyRequests.id, { onDelete: "set null" }),
  projectId: integer("project_id").references(() => surveyProjects.id, { onDelete: "set null" }),
  clientUserId: integer("client_user_id").references(() => users.id, { onDelete: "set null" }),
  clientName: text("client_name").notNull(),
  projectCode: text("project_code"),
  surveyType: text("survey_type").notNull(),
  location: text("location"),
  areaText: text("area_text"),
  subtotal: doublePrecision("subtotal").notNull().default(0),
  taxAmount: doublePrecision("tax_amount").notNull().default(0),
  discountAmount: doublePrecision("discount_amount").notNull().default(0),
  totalAmount: doublePrecision("total_amount"),
  currency: text("currency").notNull().default("INR"),
  workDescription: text("work_description"),
  termsText: text("terms_text"),
  validUntil: text("valid_until"),
  status: text("status").notNull().default("draft"),
  // draft | sent | approved | revision_requested | rejected | archived
  humanVerified: boolean("human_verified").notNull().default(false),
  verifiedBy: text("verified_by"),
  aiAssisted: boolean("ai_assisted").notNull().default(false),
  notes: text("notes"),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});
var quotationItems = pgTable("quotation_items", {
  id: serial("id").primaryKey(),
  quotationId: integer("quotation_id").references(() => quotations.id, { onDelete: "cascade" }).notNull(),
  description: text("description").notNull(),
  quantity: doublePrecision("quantity").notNull().default(1),
  unit: text("unit").notNull().default("job"),
  unitPrice: doublePrecision("unit_price").notNull().default(0),
  lineTotal: doublePrecision("line_total").notNull().default(0)
});
var quotationRevisions = pgTable("quotation_revisions", {
  id: serial("id").primaryKey(),
  quotationId: integer("quotation_id").references(() => quotations.id, { onDelete: "cascade" }).notNull(),
  versionNumber: integer("version_number").notNull(),
  previousTotal: doublePrecision("previous_total"),
  newTotal: doublePrecision("new_total"),
  reason: text("reason").notNull(),
  createdByUid: text("created_by_uid").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var quotationApprovals = pgTable("quotation_approvals", {
  id: serial("id").primaryKey(),
  quotationId: integer("quotation_id").references(() => quotations.id, { onDelete: "cascade" }).notNull(),
  action: text("action").notNull(),
  // approved | rejected | revision_requested
  actorUid: text("actor_uid").notNull(),
  actorName: text("actor_name"),
  comment: text("comment"),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var documents = pgTable("documents", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").references(() => surveyProjects.id, { onDelete: "cascade" }),
  clientUserId: integer("client_user_id").references(() => users.id, { onDelete: "set null" }),
  uploadedByUid: text("uploaded_by_uid").notNull(),
  uploadedByName: text("uploaded_by_name").notNull(),
  title: text("title").notNull(),
  fileName: text("file_name").notNull(),
  folder: text("folder").notNull().default("land_records"),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull().default(0),
  version: integer("version").notNull().default(1),
  clientVisible: boolean("client_visible").notNull().default(true),
  verified: boolean("verified").notNull().default(false),
  summary: text("summary"),
  storageType: text("storage_type").notNull().default("db_inline"),
  // db_inline | metadata_only
  contentData: text("content_data"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});
var documentVersions = pgTable("document_versions", {
  id: serial("id").primaryKey(),
  documentId: integer("document_id").references(() => documents.id, { onDelete: "cascade" }).notNull(),
  versionNumber: integer("version_number").notNull(),
  fileName: text("file_name").notNull(),
  sizeBytes: integer("size_bytes").notNull().default(0),
  uploadedByName: text("uploaded_by_name").notNull(),
  changeNote: text("change_note"),
  contentData: text("content_data"),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var surveyReports = pgTable("survey_reports", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").references(() => surveyProjects.id, { onDelete: "cascade" }).notNull(),
  reportCode: text("report_code").notNull().unique(),
  title: text("title").notNull(),
  reportType: text("report_type").notNull().default("summary"),
  summary: text("summary"),
  clientVisible: boolean("client_visible").notNull().default(true),
  verified: boolean("verified").notNull().default(false),
  generatedBy: text("generated_by"),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var gisLayers = pgTable("gis_layers", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").references(() => surveyProjects.id, { onDelete: "cascade" }),
  clientUserId: integer("client_user_id").references(() => users.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  sourceFormat: text("source_format").notNull(),
  verified: boolean("verified").notNull().default(false),
  centerLat: doublePrecision("center_lat").notNull(),
  centerLng: doublePrecision("center_lng").notNull(),
  featureCount: integer("feature_count").notNull().default(0),
  geojsonData: text("geojson_data"),
  equipmentUsed: text("equipment_used"),
  uploadedByName: text("uploaded_by_name"),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var gisFeatures = pgTable("gis_features", {
  id: serial("id").primaryKey(),
  layerId: integer("layer_id").references(() => gisLayers.id, { onDelete: "cascade" }).notNull(),
  featureType: text("feature_type").notNull(),
  label: text("label"),
  geometryJson: text("geometry_json").notNull(),
  propertiesJson: text("properties_json"),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var siteCoordinates = pgTable("site_coordinates", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").references(() => surveyProjects.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  lat: doublePrecision("lat").notNull(),
  lng: doublePrecision("lng").notNull(),
  elevation: doublePrecision("elevation"),
  utmZone: text("utm_zone"),
  easting: doublePrecision("easting"),
  northing: doublePrecision("northing"),
  source: text("source").notNull().default("map_pin"),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var mapSnapshots = pgTable("map_snapshots", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").references(() => surveyProjects.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  centerLat: doublePrecision("center_lat").notNull(),
  centerLng: doublePrecision("center_lng").notNull(),
  zoom: integer("zoom").notNull().default(15),
  baseLayer: text("base_layer").notNull().default("street"),
  createdByUid: text("created_by_uid").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").references(() => surveyProjects.id, { onDelete: "cascade" }),
  senderUserId: integer("sender_user_id").references(() => users.id, { onDelete: "set null" }),
  senderName: text("sender_name").notNull(),
  senderRole: text("sender_role").notNull().default("client"),
  recipientUserId: integer("recipient_user_id").references(() => users.id, { onDelete: "set null" }),
  body: text("body").notNull(),
  translatedHi: text("translated_hi"),
  translatedMr: text("translated_mr"),
  readAt: timestamp("read_at"),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  recipientUid: text("recipient_uid").notNull(),
  dedupeKey: text("dedupe_key").unique(),
  type: text("type").notNull().default("system"),
  title: text("title").notNull(),
  message: text("message").notNull(),
  link: text("link"),
  read: boolean("read").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var pushSubscriptions = pgTable("push_subscriptions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  authKey: text("auth_key").notNull(),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var aiConversations = pgTable("ai_conversations", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  ownerUid: text("owner_uid").notNull(),
  title: text("title").notNull(),
  activeAgent: text("active_agent").notNull().default("orchestrator"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});
var aiMessages = pgTable("ai_messages", {
  id: serial("id").primaryKey(),
  conversationId: integer("conversation_id").references(() => aiConversations.id, { onDelete: "cascade" }).notNull(),
  role: text("role").notNull(),
  // user | assistant
  agentId: text("agent_id"),
  text: text("text").notNull(),
  requiresHumanVerification: boolean("requires_human_verification").notNull().default(false),
  translationHi: text("translation_hi"),
  translationMr: text("translation_mr"),
  translationEn: text("translation_en"),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var aiUsageLogs = pgTable("ai_usage_logs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  agentId: text("agent_id").notNull(),
  endpoint: text("endpoint").notNull(),
  language: text("language").notNull().default("en"),
  latencyMs: integer("latency_ms").notNull().default(0),
  success: boolean("success").notNull().default(true),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var aiKnowledgeSources = pgTable("ai_knowledge_sources", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  category: text("category").notNull(),
  content: text("content").notNull(),
  enabled: boolean("enabled").notNull().default(true),
  updatedByUid: text("updated_by_uid"),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});
var aiTranslationCache = pgTable("ai_translation_cache", {
  id: serial("id").primaryKey(),
  hashKey: text("hash_key").notNull().unique(),
  targetLang: text("target_lang").notNull(),
  sourceTextPreview: text("source_text_preview"),
  translatedText: text("translated_text").notNull(),
  hitCount: integer("hit_count").notNull().default(1),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});
var auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  actorUid: text("actor_uid").notNull(),
  actorEmail: text("actor_email"),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id"),
  details: text("details"),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var appErrorLogs = pgTable("app_error_logs", {
  id: serial("id").primaryKey(),
  userUid: text("user_uid"),
  route: text("route"),
  source: text("source").notNull().default("server"),
  message: text("message").notNull(),
  stack: text("stack"),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var adminActionLogs = pgTable("admin_action_logs", {
  id: serial("id").primaryKey(),
  adminUid: text("admin_uid").notNull(),
  adminEmail: text("admin_email"),
  action: text("action").notNull(),
  targetType: text("target_type").notNull(),
  targetId: text("target_id"),
  payloadSummary: text("payload_summary"),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var systemEvents = pgTable("system_events", {
  id: serial("id").primaryKey(),
  eventType: text("event_type").notNull(),
  severity: text("severity").notNull().default("info"),
  // info | warn | critical
  message: text("message").notNull(),
  metadataJson: text("metadata_json"),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var usersRelations = relations(users, ({ one, many }) => ({
  profile: one(userProfiles, {
    fields: [users.id],
    references: [userProfiles.userId]
  }),
  preferences: one(userPreferences, {
    fields: [users.id],
    references: [userPreferences.userId]
  }),
  sessions: many(userSessions),
  surveyRequests: many(surveyRequests),
  surveyProjects: many(surveyProjects),
  quotations: many(quotations)
}));
var userPreferencesRelations = relations(userPreferences, ({ one }) => ({
  user: one(users, {
    fields: [userPreferences.userId],
    references: [users.id]
  })
}));
var surveyRequestsRelations = relations(surveyRequests, ({ one }) => ({
  user: one(users, {
    fields: [surveyRequests.userId],
    references: [users.id]
  })
}));
var surveyProjectsRelations = relations(surveyProjects, ({ one, many }) => ({
  client: one(users, {
    fields: [surveyProjects.clientUserId],
    references: [users.id]
  }),
  milestones: many(projectMilestones),
  fieldUpdates: many(fieldUpdates),
  documents: many(documents),
  gisLayers: many(gisLayers)
}));
var quotationsRelations = relations(quotations, ({ one, many }) => ({
  client: one(users, {
    fields: [quotations.clientUserId],
    references: [users.id]
  }),
  items: many(quotationItems),
  revisions: many(quotationRevisions),
  approvals: many(quotationApprovals)
}));
var cmsSiteConfig = pgTable("cms_site_config", {
  id: serial("id").primaryKey(),
  configKey: text("config_key").notNull().unique(),
  // 'draft' | 'published'
  payloadJson: text("payload_json").notNull(),
  updatedByUid: text("updated_by_uid"),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});
var cmsSections = pgTable("cms_sections", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull(),
  eyebrow: text("eyebrow").notNull().default(""),
  title: text("title").notNull(),
  subtitle: text("subtitle").notNull().default(""),
  body: text("body").notNull().default(""),
  sectionType: text("section_type").notNull().default("custom"),
  // hero|banner|text|cards|gallery|process|gis|ai|contact|custom
  navLabel: text("nav_label").notNull().default(""),
  showInNav: boolean("show_in_nav").notNull().default(false),
  visible: boolean("visible").notNull().default(true),
  status: text("status").notNull().default("published"),
  // draft | published
  sortOrder: integer("sort_order").notNull().default(0),
  dataJson: text("data_json"),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});
var cmsRevisions = pgTable("cms_revisions", {
  id: serial("id").primaryKey(),
  actorUid: text("actor_uid").notNull(),
  actorEmail: text("actor_email"),
  action: text("action").notNull(),
  summary: text("summary").notNull(),
  snapshotJson: text("snapshot_json").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var galleryCategories = pgTable("gallery_categories", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  visible: boolean("visible").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var galleryImages = pgTable(
  "gallery_images",
  {
    id: serial("id").primaryKey(),
    categoryId: integer("category_id").references(() => galleryCategories.id, { onDelete: "cascade" }).notNull(),
    projectTitle: text("project_title").notNull(),
    projectName: text("project_name").notNull().default(""),
    caption: text("caption").notNull().default(""),
    location: text("location").notNull().default("Daund, Pune"),
    surveyType: text("survey_type").notNull().default(""),
    dateOfWork: text("date_of_work").notNull().default(""),
    equipmentUsed: text("equipment_used").notNull().default(""),
    additionalInfo: text("additional_info").notNull().default(""),
    focalPosition: text("focal_position").notNull().default("center"),
    assignedSections: text("assigned_sections").notNull().default('["gallery"]'),
    mimeType: text("mime_type").notNull().default("image/jpeg"),
    sizeBytes: integer("size_bytes").notNull().default(0),
    width: integer("width"),
    height: integer("height"),
    imageUrl: text("image_url"),
    dataBase64: text("data_base64"),
    isCover: boolean("is_cover").notNull().default(false),
    isDemo: boolean("is_demo").notNull().default(false),
    visible: boolean("visible").notNull().default(true),
    status: text("status").notNull().default("published"),
    // draft | published
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at").defaultNow().notNull()
  },
  (table) => [
    index("idx_gallery_images_cat").on(table.categoryId),
    index("idx_gallery_images_vis_status").on(table.visible, table.status),
    index("idx_gallery_images_sort").on(table.sortOrder, table.id)
  ]
);
var processSteps = pgTable("process_steps", {
  id: serial("id").primaryKey(),
  stepNumber: integer("step_number").notNull(),
  title: text("title").notNull(),
  subtitle: text("subtitle").notNull().default(""),
  caption: text("caption").notNull().default(""),
  detail: text("detail").notNull().default(""),
  imageUrl: text("image_url"),
  dataBase64: text("data_base64"),
  mimeType: text("mime_type"),
  isDemo: boolean("is_demo").notNull().default(true),
  visible: boolean("visible").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});
var surveyDocumentAnalyses = pgTable("survey_document_analyses", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  uploadedByUid: text("uploaded_by_uid").notNull(),
  fileName: text("file_name").notNull(),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull().default(0),
  overviewJson: text("overview_json").notNull(),
  boundaryConditionsJson: text("boundary_conditions_json").notNull(),
  featuresJson: text("features_json").notNull(),
  observationsJson: text("observations_json").notNull(),
  missingInfoJson: text("missing_info_json").notNull(),
  nextStepsJson: text("next_steps_json").notNull(),
  disclaimer: text("disclaimer").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var equipmentModels = pgTable("equipment_models", {
  id: serial("id").primaryKey(),
  instrument: text("instrument").notNull().unique(),
  // 'leica' | 'trimble'
  filename: text("filename").notNull(),
  format: text("format").notNull(),
  // 'glb' | 'gltf'
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  dataBase64: text("data_base64").notNull(),
  uploadedByUid: text("uploaded_by_uid"),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});
var galleryCategoriesRelations = relations(galleryCategories, ({ many }) => ({
  images: many(galleryImages)
}));
var galleryImagesRelations = relations(galleryImages, ({ one }) => ({
  category: one(galleryCategories, {
    fields: [galleryImages.categoryId],
    references: [galleryCategories.id]
  })
}));

// src/db/index.ts
var createPool = () => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool({
      host: process.env["SQL_HOST"],
      user: process.env["SQL_USER"],
      password: process.env["SQL_PASSWORD"],
      database: process.env["SQL_DB_NAME"],
      max: 10,
      connectionTimeoutMillis: 15e3
    });
    global._postgresPool.on("error", (err) => {
      console.error("Unexpected error on idle SQL pool client:", err);
    });
  }
  return global._postgresPool;
};
var pool = createPool();
var db = drizzle(pool, { schema: schema_exports });

// src/db/users.ts
var BOOTSTRAP_SUPER_ADMIN_EMAIL = "shahidmulani500@gmail.com";
async function getOrCreateSqlUser(uid, email, displayName, emailVerified) {
  try {
    const isBootstrapAdmin = Boolean(emailVerified) && email.toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL.toLowerCase();
    const result = await db.insert(users).values({
      uid,
      email,
      displayName: displayName ?? null,
      role: isBootstrapAdmin ? "super_admin" : "client",
      updatedAt: /* @__PURE__ */ new Date()
    }).onConflictDoUpdate({
      target: users.uid,
      set: {
        email,
        displayName: displayName ?? null,
        updatedAt: /* @__PURE__ */ new Date(),
        ...isBootstrapAdmin ? { role: "super_admin" } : {}
      }
    }).returning();
    return result[0];
  } catch (error) {
    console.error("Database user upsert failed:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}
async function getUserPreferencesByUid(uid) {
  try {
    const rows = await db.select({
      language: userPreferences.language,
      defaultAreaUnit: userPreferences.defaultAreaUnit,
      notificationsEnabled: userPreferences.notificationsEnabled,
      pushEnabled: userPreferences.pushEnabled,
      soundEnabled: userPreferences.soundEnabled,
      swipeEnabled: userPreferences.swipeEnabled,
      compactDashboard: userPreferences.compactDashboard,
      updatedAt: userPreferences.updatedAt
    }).from(userPreferences).innerJoin(users, eq(userPreferences.userId, users.id)).where(eq(users.uid, uid)).limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error("Database preferences fetch failed:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}
async function upsertUserPreferences(userId, prefs) {
  try {
    const result = await db.insert(userPreferences).values({
      userId,
      language: prefs.language ?? "en",
      defaultAreaUnit: prefs.defaultAreaUnit ?? "guntha",
      notificationsEnabled: prefs.notificationsEnabled ?? true,
      pushEnabled: prefs.pushEnabled ?? false,
      soundEnabled: prefs.soundEnabled ?? true,
      swipeEnabled: prefs.swipeEnabled ?? true,
      compactDashboard: prefs.compactDashboard ?? false,
      updatedAt: /* @__PURE__ */ new Date()
    }).onConflictDoUpdate({
      target: userPreferences.userId,
      set: {
        ...prefs.language !== void 0 ? { language: prefs.language } : {},
        ...prefs.defaultAreaUnit !== void 0 ? { defaultAreaUnit: prefs.defaultAreaUnit } : {},
        ...prefs.notificationsEnabled !== void 0 ? { notificationsEnabled: prefs.notificationsEnabled } : {},
        ...prefs.pushEnabled !== void 0 ? { pushEnabled: prefs.pushEnabled } : {},
        ...prefs.soundEnabled !== void 0 ? { soundEnabled: prefs.soundEnabled } : {},
        ...prefs.swipeEnabled !== void 0 ? { swipeEnabled: prefs.swipeEnabled } : {},
        ...prefs.compactDashboard !== void 0 ? { compactDashboard: prefs.compactDashboard } : {},
        updatedAt: /* @__PURE__ */ new Date()
      }
    }).returning();
    return result[0];
  } catch (error) {
    console.error("Database preferences upsert failed:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}
async function getSurveyRequestsForUid(uid, isPrivileged) {
  try {
    if (isPrivileged) {
      return await db.select().from(surveyRequests).orderBy(desc(surveyRequests.createdAt)).limit(100);
    }
    return await db.select({
      id: surveyRequests.id,
      referenceId: surveyRequests.referenceId,
      clientName: surveyRequests.clientName,
      phone: surveyRequests.phone,
      email: surveyRequests.email,
      surveyType: surveyRequests.surveyType,
      location: surveyRequests.location,
      lat: surveyRequests.lat,
      lng: surveyRequests.lng,
      areaValue: surveyRequests.areaValue,
      areaUnit: surveyRequests.areaUnit,
      preferredDate: surveyRequests.preferredDate,
      notes: surveyRequests.notes,
      status: surveyRequests.status,
      isDemo: surveyRequests.isDemo,
      createdAt: surveyRequests.createdAt,
      updatedAt: surveyRequests.updatedAt
    }).from(surveyRequests).innerJoin(users, eq(surveyRequests.userId, users.id)).where(eq(users.uid, uid)).orderBy(desc(surveyRequests.createdAt)).limit(100);
  } catch (error) {
    console.error("Database survey requests query failed:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}
async function createSurveyRequestRecord(input) {
  try {
    const result = await db.insert(surveyRequests).values({
      referenceId: input.referenceId,
      userId: input.userId,
      clientName: input.clientName,
      phone: input.phone,
      email: input.email ?? null,
      surveyType: input.surveyType,
      location: input.location,
      lat: input.lat ?? null,
      lng: input.lng ?? null,
      areaValue: input.areaValue ?? null,
      areaUnit: input.areaUnit ?? null,
      preferredDate: input.preferredDate ?? null,
      notes: input.notes ?? null,
      status: "pending",
      isDemo: false
    }).returning();
    return result[0];
  } catch (error) {
    console.error("Database survey request insert failed:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}
async function getSurveyProjectsForUid(uid, isPrivileged) {
  try {
    if (isPrivileged) {
      return await db.select().from(surveyProjects).orderBy(desc(surveyProjects.createdAt)).limit(100);
    }
    return await db.select({
      id: surveyProjects.id,
      code: surveyProjects.code,
      title: surveyProjects.title,
      clientName: surveyProjects.clientName,
      surveyType: surveyProjects.surveyType,
      location: surveyProjects.location,
      lat: surveyProjects.lat,
      lng: surveyProjects.lng,
      areaText: surveyProjects.areaText,
      status: surveyProjects.status,
      progressPct: surveyProjects.progressPct,
      assignedSurveyorName: surveyProjects.assignedSurveyorName,
      assignedEquipment: surveyProjects.assignedEquipment,
      scheduledDate: surveyProjects.scheduledDate,
      summary: surveyProjects.summary,
      isDemo: surveyProjects.isDemo,
      createdAt: surveyProjects.createdAt,
      updatedAt: surveyProjects.updatedAt
    }).from(surveyProjects).innerJoin(users, eq(surveyProjects.clientUserId, users.id)).where(eq(users.uid, uid)).orderBy(desc(surveyProjects.createdAt)).limit(100);
  } catch (error) {
    console.error("Database projects query failed:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}
async function getQuotationsForUid(uid, isPrivileged) {
  try {
    if (isPrivileged) {
      return await db.select().from(quotations).orderBy(desc(quotations.createdAt)).limit(100);
    }
    return await db.select({
      id: quotations.id,
      quoteNumber: quotations.quoteNumber,
      clientName: quotations.clientName,
      projectCode: quotations.projectCode,
      surveyType: quotations.surveyType,
      areaText: quotations.areaText,
      totalAmount: quotations.totalAmount,
      currency: quotations.currency,
      status: quotations.status,
      verifiedBy: quotations.verifiedBy,
      notes: quotations.notes,
      createdAt: quotations.createdAt,
      updatedAt: quotations.updatedAt
    }).from(quotations).innerJoin(users, eq(quotations.clientUserId, users.id)).where(eq(users.uid, uid)).orderBy(desc(quotations.createdAt)).limit(100);
  } catch (error) {
    console.error("Database quotations query failed:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}
async function recordSqlAudit(input) {
  try {
    await db.insert(auditLogs).values({
      actorUid: input.actorUid,
      actorEmail: input.actorEmail ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      details: input.details ?? null
    });
  } catch (error) {
    console.error("Database audit log insert failed:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}

// src/server/security.ts
import crypto from "node:crypto";
import { and, eq as eq2, gt, isNull } from "drizzle-orm";
var BOOTSTRAP_SUPER_ADMIN_EMAIL2 = "shahidmulani500@gmail.com";
var PRIVILEGED_ROLES = /* @__PURE__ */ new Set(["super_admin", "admin", "project_manager", "staff", "surveyor"]);
var ADMIN_ROLES = /* @__PURE__ */ new Set(["super_admin", "admin"]);
var SESSION_COOKIE_NAME = "sr_session";
var ADMIN_COOKIE_NAME = "sr_admin_session";
var RUNTIME_SECRET = process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString("hex");
function hashPassword(password, existingSalt) {
  const salt = existingSalt || crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return { hash: derived, salt };
}
function verifyPassword(password, storedHash, storedSalt) {
  if (!storedHash || !storedSalt) return false;
  try {
    const derived = crypto.scryptSync(password, storedSalt, 64);
    const expected = Buffer.from(storedHash, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}
function sha256Hex(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}
function timingSafeEqualStr(a, b) {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}
function getConfiguredAdminSecret() {
  const password = (process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSCODE || process.env.SUPER_ADMIN_PASSWORD || "").trim();
  const email = (process.env.ADMIN_EMAIL || process.env.SUPER_ADMIN_EMAIL || BOOTSTRAP_SUPER_ADMIN_EMAIL2).trim().toLowerCase();
  return {
    configured: Boolean(password),
    email,
    password
  };
}
function matchesEnvAdminCredentials(emailInput, passwordInput) {
  const cfg = getConfiguredAdminSecret();
  if (!cfg.configured) {
    return { envConfigured: false, emailMatches: false, passwordMatches: false, targetEmail: cfg.email };
  }
  const cleanEmail = emailInput.trim().toLowerCase();
  const cleanPassword = passwordInput.trim();
  const emailMatches = timingSafeEqualStr(cleanEmail, cfg.email);
  const passwordMatches = timingSafeEqualStr(passwordInput, cfg.password) || timingSafeEqualStr(cleanPassword, cfg.password);
  return {
    envConfigured: true,
    emailMatches,
    passwordMatches,
    targetEmail: cfg.email
  };
}
function signHmacPayload(payloadObj, ttlMs) {
  const exp = Date.now() + ttlMs;
  const body = Buffer.from(JSON.stringify({ ...payloadObj, exp })).toString("base64url");
  const sig = crypto.createHmac("sha256", RUNTIME_SECRET).update(body).digest("base64url");
  return `${body}.${sig}`;
}
function verifyHmacPayload(token) {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expectedSig = crypto.createHmac("sha256", RUNTIME_SECRET).update(body).digest("base64url");
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (typeof parsed.exp !== "number" || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}
function parseCookies(req) {
  const raw = req.headers.cookie;
  const out = {};
  if (!raw) return out;
  for (const part of raw.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    try {
      out[k] = decodeURIComponent(v);
    } catch {
      out[k] = v;
    }
  }
  return out;
}
function buildCookieString(name, value, maxAgeSec) {
  const isHttps = process.env.NODE_ENV === "production" || Boolean(process.env.K_SERVICE) || Boolean(process.env.APP_URL?.startsWith("https"));
  const attrs = [
    `${name}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    `Max-Age=${maxAgeSec}`
  ];
  if (isHttps) {
    attrs.push("SameSite=None", "Secure", "Partitioned");
  } else {
    attrs.push("SameSite=Lax");
  }
  return attrs.join("; ");
}
function setSessionCookies(res, cookies) {
  res.setHeader("Set-Cookie", cookies);
}
function checkCsrfOrigin(req, res, next) {
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
    next();
    return;
  }
  if (req.headers.authorization?.startsWith("Bearer ")) {
    next();
    return;
  }
  const origin = req.headers.origin;
  if (!origin) {
    next();
    return;
  }
  try {
    const originHost = new URL(origin).host;
    const reqHost = req.headers["x-forwarded-host"] || req.headers.host || "";
    if (reqHost && originHost !== reqHost.split(",")[0].trim()) {
      res.status(403).json({ error: "Cross-site request blocked." });
      return;
    }
  } catch {
    res.status(403).json({ error: "Invalid request origin." });
    return;
  }
  next();
}
var authRateBuckets = /* @__PURE__ */ new Map();
function authRateLimit(req, res, next) {
  const ip = req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const windowMs = 6e4;
  const maxAttempts = 20;
  const recent = (authRateBuckets.get(ip) || []).filter((t) => now - t < windowMs);
  if (recent.length >= maxAttempts) {
    res.status(429).json({ error: "Too many authentication attempts. Please wait a minute." });
    return;
  }
  recent.push(now);
  authRateBuckets.set(ip, recent);
  next();
}
async function createDbSession(userId, isAdminSession, req) {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const sessionTokenHash = sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + 1e3 * 60 * 60 * 24 * 14);
  await db.insert(userSessions).values({
    userId,
    sessionTokenHash,
    isAdminSession,
    userAgent: String(req.headers["user-agent"] || "").slice(0, 240),
    ipAddress: String(
      req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.socket.remoteAddress || ""
    ).slice(0, 64),
    expiresAt
  });
  return { rawToken, expiresAt };
}
async function resolveUserFromRequest(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice("Bearer ".length).trim();
    if (token) {
      try {
        const decoded = await adminAuth.verifyIdToken(token);
        const email = decoded.email || "";
        const isBootstrap = Boolean(decoded.email_verified) && email.toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL2.toLowerCase();
        const inserted = await db.insert(users).values({
          uid: decoded.uid,
          email,
          displayName: typeof decoded.name === "string" ? decoded.name : null,
          role: isBootstrap ? "super_admin" : "client",
          authProvider: "google",
          emailVerified: Boolean(decoded.email_verified),
          lastLoginAt: /* @__PURE__ */ new Date(),
          updatedAt: /* @__PURE__ */ new Date()
        }).onConflictDoUpdate({
          target: users.uid,
          set: {
            email,
            ...typeof decoded.name === "string" && decoded.name ? { displayName: decoded.name } : {},
            emailVerified: Boolean(decoded.email_verified),
            lastLoginAt: /* @__PURE__ */ new Date(),
            updatedAt: /* @__PURE__ */ new Date(),
            ...isBootstrap ? { role: "super_admin" } : {}
          }
        }).returning();
        const u = inserted[0];
        req.authSource = "bearer";
        return {
          id: u.id,
          uid: u.uid,
          email: u.email,
          displayName: u.displayName,
          phone: u.phone,
          role: u.role,
          emailVerified: u.emailVerified,
          isActive: u.isActive,
          isAdminSession: PRIVILEGED_ROLES.has(u.role)
        };
      } catch {
      }
    }
  }
  const cookies = parseCookies(req);
  const rawToken = cookies[ADMIN_COOKIE_NAME] || cookies[SESSION_COOKIE_NAME];
  if (!rawToken) return null;
  const tokenHash = sha256Hex(rawToken);
  const rows = await db.select({
    user: users,
    session: userSessions
  }).from(userSessions).innerJoin(users, eq2(userSessions.userId, users.id)).where(
    and(
      eq2(userSessions.sessionTokenHash, tokenHash),
      isNull(userSessions.revokedAt),
      gt(userSessions.expiresAt, /* @__PURE__ */ new Date())
    )
  ).limit(1);
  if (rows.length === 0) return null;
  const { user, session } = rows[0];
  if (!user.isActive) return null;
  req.authSource = "cookie";
  return {
    id: user.id,
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    phone: user.phone,
    role: user.role,
    emailVerified: user.emailVerified,
    isActive: user.isActive,
    isAdminSession: session.isAdminSession
  };
}
async function requireSession(req, res, next) {
  try {
    const user = await resolveUserFromRequest(req);
    if (!user) {
      res.status(401).json({ error: "Authentication required. Please sign in." });
      return;
    }
    req.sqlUser = user;
    next();
  } catch (err) {
    console.error("Session verification error:", err);
    res.status(401).json({ error: "Authentication verification failed." });
  }
}
function requireRole(allowedRoles) {
  return async (req, res, next) => {
    await requireSession(req, res, () => {
      if (!req.sqlUser || !allowedRoles.has(req.sqlUser.role)) {
        res.status(403).json({ error: "Forbidden: insufficient permissions for this action." });
        return;
      }
      next();
    });
  };
}

// src/server/realtime.ts
import * as webpushNs from "web-push";
import { eq as eq3 } from "drizzle-orm";
var webpush = webpushNs.default ?? webpushNs;
var clients = /* @__PURE__ */ new Map();
var eventBuffer = [];
var eventSeq = 1;
var pushConfigured = false;
var vapidPublicKey = process.env.VAPID_PUBLIC_KEY?.trim() || "";
var vapidPrivateKey = process.env.VAPID_PRIVATE_KEY?.trim() || "";
var vapidSubject = process.env.VAPID_SUBJECT?.trim() || "mailto:srassociatesdaund@gmail.com";
if (vapidPublicKey && vapidPrivateKey) {
  try {
    webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);
    pushConfigured = true;
  } catch (err) {
    console.warn("Invalid VAPID keys configured, background web-push disabled:", err);
  }
}
function isWebPushConfigured() {
  return pushConfigured;
}
function getVapidPublicKey() {
  return vapidPublicKey;
}
function emitRealtimeEvent(type, payload, options) {
  const ev = {
    seq: eventSeq++,
    type,
    targetUid: options?.targetUid ?? null,
    privilegedOnly: options?.privilegedOnly ?? false,
    payload,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  eventBuffer.push(ev);
  if (eventBuffer.length > 150) {
    eventBuffer.splice(0, eventBuffer.length - 150);
  }
  const serialized = `id: ${ev.seq}
event: ${ev.type}
data: ${JSON.stringify(ev)}

`;
  for (const client of clients.values()) {
    const isPriv = ["super_admin", "admin", "project_manager", "staff", "surveyor"].includes(client.role);
    if (ev.targetUid) {
      if (client.uid !== ev.targetUid && !isPriv) continue;
    } else if (ev.privilegedOnly && !isPriv) {
      continue;
    }
    try {
      client.res.write(serialized);
    } catch {
      clients.delete(client.id);
    }
  }
  return ev;
}
async function createNotificationAndPush(input) {
  try {
    await db.insert(notifications).values({
      recipientUid: input.recipientUid,
      dedupeKey: input.dedupeKey || `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      type: input.type,
      title: input.title.slice(0, 160),
      message: input.message.slice(0, 600),
      link: (input.link || "/portal").slice(0, 200),
      read: false
    }).onConflictDoNothing({ target: notifications.dedupeKey });
    emitRealtimeEvent(
      "notification:new",
      {
        recipientUid: input.recipientUid,
        type: input.type,
        title: input.title,
        message: input.message,
        link: input.link || "/portal"
      },
      { targetUid: input.recipientUid }
    );
    if (pushConfigured) {
      const targetUser = await db.select({ id: users.id }).from(users).where(eq3(users.uid, input.recipientUid)).limit(1);
      if (targetUser.length > 0) {
        const subs = await db.select().from(pushSubscriptions).where(eq3(pushSubscriptions.userId, targetUser[0].id));
        const pushPayload = JSON.stringify({
          title: input.title,
          body: input.message,
          url: input.link || "/portal",
          tag: input.dedupeKey || "sr-notification"
        });
        for (const sub of subs) {
          try {
            await webpush.sendNotification(
              {
                endpoint: sub.endpoint,
                keys: { p256dh: sub.p256dh, auth: sub.authKey }
              },
              pushPayload
            );
          } catch (err) {
            const status = err?.statusCode;
            if (status === 404 || status === 410) {
              await db.delete(pushSubscriptions).where(eq3(pushSubscriptions.id, sub.id)).catch(() => void 0);
            }
          }
        }
      }
    }
  } catch (err) {
    console.warn("Notification dispatch error:", err);
  }
}
function registerRealtimeRoutes(app) {
  app.get("/api/realtime/ticket", requireSession, (req, res) => {
    const ticket = signHmacPayload(
      { uid: req.sqlUser.uid, role: req.sqlUser.role, purpose: "sse" },
      6e4
    );
    res.json({ ticket, expiresInSec: 60 });
  });
  app.get("/api/realtime/stream", async (req, res) => {
    let uid = "";
    let role = "client";
    const ticket = typeof req.query.ticket === "string" ? req.query.ticket : "";
    if (ticket) {
      const verified = verifyHmacPayload(ticket);
      if (verified && verified.purpose === "sse") {
        uid = verified.uid;
        role = verified.role;
      }
    }
    if (!uid) {
      await new Promise((resolve) => {
        void requireSession(req, res, () => {
          if (req.sqlUser) {
            uid = req.sqlUser.uid;
            role = req.sqlUser.role;
          }
          resolve();
        });
      });
      if (!uid) return;
    }
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();
    const clientId = `${uid}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    clients.set(clientId, { id: clientId, uid, role, res });
    res.write(
      `event: connected
data: ${JSON.stringify({ uid, seq: eventSeq - 1, serverTime: (/* @__PURE__ */ new Date()).toISOString() })}

`
    );
    const heartbeat = setInterval(() => {
      try {
        res.write(`: heartbeat ${Date.now()}

`);
      } catch {
        clearInterval(heartbeat);
        clients.delete(clientId);
      }
    }, 25e3);
    req.on("close", () => {
      clearInterval(heartbeat);
      clients.delete(clientId);
    });
  });
  app.get("/api/realtime/events", requireSession, (req, res) => {
    const sinceSeq = Number(req.query.since || 0);
    const uid = req.sqlUser.uid;
    const isPriv = ["super_admin", "admin", "project_manager", "staff", "surveyor"].includes(
      req.sqlUser.role
    );
    const events = eventBuffer.filter((ev) => {
      if (ev.seq <= sinceSeq) return false;
      if (ev.targetUid) return ev.targetUid === uid || isPriv;
      if (ev.privilegedOnly) return isPriv;
      return true;
    });
    res.json({ events, latestSeq: eventSeq - 1 });
  });
}

// src/server/routes-auth.ts
import crypto2 from "node:crypto";
import { and as and2, eq as eq4, inArray, isNotNull } from "drizzle-orm";
async function loadOrInitPreferences(userId) {
  const existing = await db.select().from(userPreferences).where(eq4(userPreferences.userId, userId)).limit(1);
  if (existing.length > 0) return existing[0];
  const inserted = await db.insert(userPreferences).values({ userId }).onConflictDoNothing({ target: userPreferences.userId }).returning();
  if (inserted.length > 0) return inserted[0];
  const fallback = await db.select().from(userPreferences).where(eq4(userPreferences.userId, userId)).limit(1);
  return fallback[0];
}
async function loadOrInitProfile(userId, fallbackName, fallbackPhone) {
  const existing = await db.select().from(userProfiles).where(eq4(userProfiles.userId, userId)).limit(1);
  if (existing.length > 0) return existing[0];
  const inserted = await db.insert(userProfiles).values({
    userId,
    fullName: fallbackName ?? null,
    phone: fallbackPhone ?? null
  }).onConflictDoNothing({ target: userProfiles.userId }).returning();
  if (inserted.length > 0) return inserted[0];
  const after = await db.select().from(userProfiles).where(eq4(userProfiles.userId, userId)).limit(1);
  return after[0] ?? null;
}
function sanitizePublicUser(u) {
  return {
    id: u.id,
    uid: u.uid,
    email: u.email,
    displayName: u.displayName,
    phone: u.phone,
    role: u.role,
    emailVerified: u.emailVerified,
    isActive: u.isActive,
    hasPassword: u.hasPassword
  };
}
async function ensureEnvAdminSqlUser(emailInput) {
  const cleanEmail = emailInput.trim().toLowerCase();
  const existing = await db.select().from(users).where(eq4(users.email, cleanEmail)).limit(1);
  if (existing.length > 0) {
    const updated = await db.update(users).set({
      role: "super_admin",
      isActive: true,
      emailVerified: true,
      lastLoginAt: /* @__PURE__ */ new Date(),
      updatedAt: /* @__PURE__ */ new Date()
    }).where(eq4(users.id, existing[0].id)).returning();
    return updated[0];
  }
  const uid = `admin_${sha256Hex(cleanEmail).slice(0, 16)}`;
  const inserted = await db.insert(users).values({
    uid,
    email: cleanEmail,
    displayName: "S.R. Associates Admin",
    role: "super_admin",
    authProvider: "env_secret",
    emailVerified: true,
    isActive: true,
    lastLoginAt: /* @__PURE__ */ new Date()
  }).onConflictDoUpdate({
    target: users.uid,
    set: {
      email: cleanEmail,
      role: "super_admin",
      isActive: true,
      emailVerified: true,
      lastLoginAt: /* @__PURE__ */ new Date(),
      updatedAt: /* @__PURE__ */ new Date()
    }
  }).returning();
  return inserted[0];
}
function registerAuthAndProfileRoutes(app) {
  app.post("/api/auth/signup", authRateLimit, async (req, res) => {
    try {
      const body = req.body;
      const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      const password = typeof body.password === "string" ? body.password : "";
      const displayName = typeof body.displayName === "string" ? body.displayName.trim().slice(0, 120) : "";
      const phone = typeof body.phone === "string" ? body.phone.trim().slice(0, 30) : "";
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: "Please provide a valid email address." });
        return;
      }
      if (password.length < 8) {
        res.status(400).json({ error: "Password must be at least 8 characters long." });
        return;
      }
      const existing = await db.select().from(users).where(eq4(users.email, email)).limit(1);
      if (existing.length > 0) {
        res.status(409).json({
          error: "An account with this email already exists. Please sign in or use Google Sign-In."
        });
        return;
      }
      const { hash, salt } = hashPassword(password);
      const uid = `loc_${crypto2.randomBytes(12).toString("hex")}`;
      const inserted = await db.insert(users).values({
        uid,
        email,
        displayName: displayName || email.split("@")[0],
        phone: phone || null,
        role: "client",
        passwordHash: hash,
        passwordSalt: salt,
        authProvider: "email",
        emailVerified: false,
        isActive: true,
        lastLoginAt: /* @__PURE__ */ new Date()
      }).returning();
      const created = inserted[0];
      const [profile, preferences, session] = await Promise.all([
        loadOrInitProfile(created.id, created.displayName, created.phone),
        loadOrInitPreferences(created.id),
        createDbSession(created.id, false, req)
      ]);
      await db.insert(auditLogs).values({
        actorUid: created.uid,
        actorEmail: created.email,
        action: "AUTH_SIGNUP",
        entityType: "users",
        entityId: created.uid,
        details: "Email/password registration"
      });
      setSessionCookies(res, [buildCookieString(SESSION_COOKIE_NAME, session.rawToken, 60 * 60 * 24 * 14)]);
      res.status(201).json({
        user: sanitizePublicUser({ ...created, hasPassword: true }),
        profile,
        preferences
      });
    } catch (err) {
      console.error("Signup error:", err);
      res.status(500).json({ error: "Could not complete signup right now." });
    }
  });
  app.post("/api/auth/login", authRateLimit, async (req, res) => {
    try {
      const body = req.body;
      const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      const password = typeof body.password === "string" ? body.password : "";
      if (!email || !password) {
        res.status(400).json({ error: "Email and password are required." });
        return;
      }
      const envMatch = matchesEnvAdminCredentials(email, password);
      let user = null;
      if (envMatch.envConfigured && envMatch.emailMatches) {
        if (!envMatch.passwordMatches) {
          res.status(401).json({ error: "Invalid email or password." });
          return;
        }
        user = await ensureEnvAdminSqlUser(envMatch.targetEmail);
      } else {
        const rows = await db.select().from(users).where(eq4(users.email, email)).limit(1);
        if (rows.length === 0 || !verifyPassword(password, rows[0].passwordHash, rows[0].passwordSalt)) {
          res.status(401).json({ error: "Invalid email or password." });
          return;
        }
        user = rows[0];
      }
      if (!user.isActive) {
        res.status(403).json({ error: "This account is inactive. Contact S.R. Associates support." });
        return;
      }
      await db.update(users).set({ lastLoginAt: /* @__PURE__ */ new Date(), updatedAt: /* @__PURE__ */ new Date() }).where(eq4(users.id, user.id));
      const isPriv = PRIVILEGED_ROLES.has(user.role);
      const [profile, preferences, session] = await Promise.all([
        loadOrInitProfile(user.id, user.displayName, user.phone),
        loadOrInitPreferences(user.id),
        createDbSession(user.id, isPriv, req)
      ]);
      await db.insert(auditLogs).values({
        actorUid: user.uid,
        actorEmail: user.email,
        action: "AUTH_LOGIN",
        entityType: "users",
        entityId: user.uid,
        details: "Email/password sign-in"
      });
      const cookies = [buildCookieString(SESSION_COOKIE_NAME, session.rawToken, 60 * 60 * 24 * 14)];
      if (isPriv) {
        cookies.push(buildCookieString(ADMIN_COOKIE_NAME, session.rawToken, 60 * 60 * 24 * 14));
      }
      setSessionCookies(res, cookies);
      res.json({
        user: sanitizePublicUser({ ...user, hasPassword: Boolean(user.passwordHash) }),
        profile,
        preferences
      });
    } catch (err) {
      console.error("Login error:", err);
      res.status(500).json({ error: "Login failed. Please try again." });
    }
  });
  app.post("/api/auth/google", authRateLimit, async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      const bodyToken = typeof req.body?.idToken === "string" ? req.body.idToken : "";
      const idToken = authHeader?.startsWith("Bearer ") ? authHeader.slice("Bearer ".length).trim() : bodyToken.trim();
      if (!idToken) {
        res.status(401).json({ error: "Google ID token is required." });
        return;
      }
      const decoded = await adminAuth.verifyIdToken(idToken);
      const email = (decoded.email || "").trim().toLowerCase();
      const isBootstrap = Boolean(decoded.email_verified) && email === BOOTSTRAP_SUPER_ADMIN_EMAIL2.toLowerCase();
      const byUid = await db.select().from(users).where(eq4(users.uid, decoded.uid)).limit(1);
      let sqlUser = byUid[0];
      if (!sqlUser && email) {
        const byEmail = await db.select().from(users).where(eq4(users.email, email)).limit(1);
        if (byEmail.length > 0) {
          const updated = await db.update(users).set({
            uid: decoded.uid,
            displayName: byEmail[0].displayName || (typeof decoded.name === "string" ? decoded.name : null),
            emailVerified: Boolean(decoded.email_verified),
            authProvider: byEmail[0].passwordHash ? "hybrid" : "google",
            lastLoginAt: /* @__PURE__ */ new Date(),
            updatedAt: /* @__PURE__ */ new Date(),
            ...isBootstrap ? { role: "super_admin" } : {}
          }).where(eq4(users.id, byEmail[0].id)).returning();
          sqlUser = updated[0];
        }
      }
      if (!sqlUser) {
        const inserted = await db.insert(users).values({
          uid: decoded.uid,
          email,
          displayName: typeof decoded.name === "string" ? decoded.name : email.split("@")[0],
          role: isBootstrap ? "super_admin" : "client",
          authProvider: "google",
          emailVerified: Boolean(decoded.email_verified),
          lastLoginAt: /* @__PURE__ */ new Date()
        }).onConflictDoUpdate({
          target: users.uid,
          set: {
            email,
            emailVerified: Boolean(decoded.email_verified),
            lastLoginAt: /* @__PURE__ */ new Date(),
            updatedAt: /* @__PURE__ */ new Date(),
            ...isBootstrap ? { role: "super_admin" } : {}
          }
        }).returning();
        sqlUser = inserted[0];
      } else {
        const updated = await db.update(users).set({
          lastLoginAt: /* @__PURE__ */ new Date(),
          updatedAt: /* @__PURE__ */ new Date(),
          ...isBootstrap ? { role: "super_admin" } : {}
        }).where(eq4(users.id, sqlUser.id)).returning();
        sqlUser = updated[0];
      }
      const isPriv = PRIVILEGED_ROLES.has(sqlUser.role);
      const [profile, preferences, session] = await Promise.all([
        loadOrInitProfile(sqlUser.id, sqlUser.displayName, sqlUser.phone),
        loadOrInitPreferences(sqlUser.id),
        createDbSession(sqlUser.id, isPriv, req)
      ]);
      const cookies = [buildCookieString(SESSION_COOKIE_NAME, session.rawToken, 60 * 60 * 24 * 14)];
      if (isPriv) {
        cookies.push(buildCookieString(ADMIN_COOKIE_NAME, session.rawToken, 60 * 60 * 24 * 14));
      }
      setSessionCookies(res, cookies);
      res.json({
        user: sanitizePublicUser({ ...sqlUser, hasPassword: Boolean(sqlUser.passwordHash) }),
        profile,
        preferences
      });
    } catch (err) {
      console.error("Google auth sync error:", err);
      res.status(401).json({ error: "Google token verification failed." });
    }
  });
  app.post("/api/auth/admin-login", authRateLimit, async (req, res) => {
    try {
      const body = req.body;
      let targetUser = null;
      let usedEnvSecret = false;
      if (body.idToken) {
        const decoded = await adminAuth.verifyIdToken(body.idToken);
        const rows = await db.select().from(users).where(eq4(users.uid, decoded.uid)).limit(1);
        if (rows.length > 0) targetUser = rows[0];
      } else {
        const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
        const password = typeof body.password === "string" ? body.password : "";
        if (!email || !password) {
          res.status(400).json({ error: "Administrator email and password are required." });
          return;
        }
        const envMatch = matchesEnvAdminCredentials(email, password);
        if (envMatch.envConfigured && envMatch.emailMatches) {
          if (!envMatch.passwordMatches) {
            res.status(401).json({ error: "Invalid administrator credentials." });
            return;
          }
          targetUser = await ensureEnvAdminSqlUser(envMatch.targetEmail);
          usedEnvSecret = true;
        } else {
          const rows = await db.select().from(users).where(eq4(users.email, email)).limit(1);
          if (rows.length === 0 || !verifyPassword(password, rows[0].passwordHash, rows[0].passwordSalt)) {
            res.status(401).json({ error: "Invalid administrator credentials." });
            return;
          }
          targetUser = rows[0];
        }
      }
      if (!targetUser || !PRIVILEGED_ROLES.has(targetUser.role)) {
        res.status(403).json({ error: "Administrator authorization required." });
        return;
      }
      if (!targetUser.isActive) {
        res.status(403).json({ error: "Administrator account is inactive." });
        return;
      }
      const [profile, preferences, session] = await Promise.all([
        loadOrInitProfile(targetUser.id, targetUser.displayName, targetUser.phone),
        loadOrInitPreferences(targetUser.id),
        createDbSession(targetUser.id, true, req)
      ]);
      await db.insert(auditLogs).values({
        actorUid: targetUser.uid,
        actorEmail: targetUser.email,
        action: "ADMIN_LOGIN",
        entityType: "user_sessions",
        entityId: targetUser.uid,
        details: `Admin session opened (${targetUser.role}${usedEnvSecret ? ", secret" : ""})`
      });
      setSessionCookies(res, [
        buildCookieString(SESSION_COOKIE_NAME, session.rawToken, 60 * 60 * 24 * 14),
        buildCookieString(ADMIN_COOKIE_NAME, session.rawToken, 60 * 60 * 24 * 14)
      ]);
      res.json({
        user: sanitizePublicUser({
          ...targetUser,
          hasPassword: Boolean(targetUser.passwordHash) || usedEnvSecret
        }),
        profile,
        preferences
      });
    } catch (err) {
      console.error("Admin login error:", err);
      res.status(401).json({ error: "Administrator authentication failed." });
    }
  });
  app.get("/api/auth/admin-status", async (_req, res) => {
    try {
      const envCfg = getConfiguredAdminSecret();
      const existingAdmins = await db.select({ id: users.id }).from(users).where(
        and2(
          inArray(users.role, Array.from(PRIVILEGED_ROLES)),
          isNotNull(users.passwordHash)
        )
      ).limit(1);
      res.json({
        envConfigured: envCfg.configured,
        claimed: envCfg.configured || existingAdmins.length > 0,
        defaultEmail: BOOTSTRAP_SUPER_ADMIN_EMAIL2
      });
    } catch {
      res.json({
        envConfigured: getConfiguredAdminSecret().configured,
        claimed: getConfiguredAdminSecret().configured,
        defaultEmail: BOOTSTRAP_SUPER_ADMIN_EMAIL2
      });
    }
  });
  app.post("/api/auth/admin-claim", authRateLimit, async (req, res) => {
    try {
      const envCfg = getConfiguredAdminSecret();
      if (envCfg.configured) {
        res.status(409).json({
          error: "Admin credentials are configured via server Secrets. Use Admin Login with your configured secret."
        });
        return;
      }
      const body = req.body;
      const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      const password = typeof body.password === "string" ? body.password : "";
      const displayName = typeof body.displayName === "string" && body.displayName.trim() ? body.displayName.trim().slice(0, 120) : "S.R. Associates Admin";
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: "Please provide a valid administrator email address." });
        return;
      }
      if (password.length < 8) {
        res.status(400).json({ error: "Administrator password must be at least 8 characters long." });
        return;
      }
      const { hash, salt } = hashPassword(password);
      const claimedUser = await db.transaction(async (tx) => {
        const existingClaimed = await tx.select({ id: users.id }).from(users).where(
          and2(
            inArray(users.role, Array.from(PRIVILEGED_ROLES)),
            isNotNull(users.passwordHash)
          )
        ).limit(1);
        if (existingClaimed.length > 0) {
          return null;
        }
        const byEmail = await tx.select().from(users).where(eq4(users.email, email)).limit(1);
        if (byEmail.length > 0) {
          const updated = await tx.update(users).set({
            displayName: byEmail[0].displayName || displayName,
            role: "super_admin",
            passwordHash: hash,
            passwordSalt: salt,
            authProvider: byEmail[0].authProvider === "google" ? "hybrid" : "email",
            emailVerified: true,
            isActive: true,
            lastLoginAt: /* @__PURE__ */ new Date(),
            updatedAt: /* @__PURE__ */ new Date()
          }).where(eq4(users.id, byEmail[0].id)).returning();
          return updated[0];
        }
        const uid = `admin_${crypto2.randomBytes(10).toString("hex")}`;
        const inserted = await tx.insert(users).values({
          uid,
          email,
          displayName,
          role: "super_admin",
          passwordHash: hash,
          passwordSalt: salt,
          authProvider: "email",
          emailVerified: true,
          isActive: true,
          lastLoginAt: /* @__PURE__ */ new Date()
        }).returning();
        return inserted[0];
      });
      if (!claimedUser) {
        res.status(409).json({
          error: "First-time administrator setup has already been completed. Please sign in normally."
        });
        return;
      }
      const [profile, preferences, session] = await Promise.all([
        loadOrInitProfile(claimedUser.id, claimedUser.displayName, claimedUser.phone),
        loadOrInitPreferences(claimedUser.id),
        createDbSession(claimedUser.id, true, req)
      ]);
      await db.insert(auditLogs).values({
        actorUid: claimedUser.uid,
        actorEmail: claimedUser.email,
        action: "ADMIN_FIRST_RUN_CLAIM",
        entityType: "users",
        entityId: claimedUser.uid,
        details: "Initial Super Admin password claimed & hashed in PostgreSQL"
      });
      setSessionCookies(res, [
        buildCookieString(SESSION_COOKIE_NAME, session.rawToken, 60 * 60 * 24 * 14),
        buildCookieString(ADMIN_COOKIE_NAME, session.rawToken, 60 * 60 * 24 * 14)
      ]);
      res.status(201).json({
        user: sanitizePublicUser({ ...claimedUser, hasPassword: true }),
        profile,
        preferences
      });
    } catch (err) {
      console.error("Admin claim error:", err);
      res.status(500).json({ error: "Could not complete administrator setup." });
    }
  });
  app.post("/api/auth/forgot-password", authRateLimit, async (req, res) => {
    try {
      const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
      if (!email) {
        res.status(400).json({ error: "Email address is required." });
        return;
      }
      const rows = await db.select().from(users).where(eq4(users.email, email)).limit(1);
      if (rows.length > 0) {
        const rawReset = crypto2.randomBytes(24).toString("hex");
        const expiresAt = new Date(Date.now() + 30 * 60 * 1e3);
        await db.update(users).set({
          resetTokenHash: sha256Hex(rawReset),
          resetTokenExpiresAt: expiresAt,
          updatedAt: /* @__PURE__ */ new Date()
        }).where(eq4(users.id, rows[0].id));
        await db.insert(auditLogs).values({
          actorUid: rows[0].uid,
          actorEmail: rows[0].email,
          action: "PASSWORD_RESET_REQUESTED",
          entityType: "users",
          entityId: rows[0].uid,
          details: "Password reset token generated (30 min TTL)"
        });
      }
      res.json({
        ok: true,
        message: 'If this email is registered, a password reset request has been logged. For Google accounts, use "Continue with Google" or contact S.R. Associates Super Admin for a one-time reset code.'
      });
    } catch (err) {
      console.error("Forgot password error:", err);
      res.status(500).json({ error: "Could not process reset request." });
    }
  });
  app.post("/api/auth/reset-password", authRateLimit, async (req, res) => {
    try {
      const body = req.body;
      const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      const token = typeof body.token === "string" ? body.token.trim() : "";
      const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
      if (!email || !token || newPassword.length < 8) {
        res.status(400).json({
          error: "Email, valid reset code, and a new password (min 8 chars) are required."
        });
        return;
      }
      const rows = await db.select().from(users).where(eq4(users.email, email)).limit(1);
      if (rows.length === 0) {
        res.status(400).json({ error: "Invalid or expired reset code." });
        return;
      }
      const u = rows[0];
      if (!u.resetTokenHash || !u.resetTokenExpiresAt || u.resetTokenExpiresAt.getTime() < Date.now() || u.resetTokenHash !== sha256Hex(token)) {
        res.status(400).json({ error: "Invalid or expired reset code." });
        return;
      }
      const { hash, salt } = hashPassword(newPassword);
      await db.update(users).set({
        passwordHash: hash,
        passwordSalt: salt,
        authProvider: u.authProvider === "google" ? "hybrid" : u.authProvider,
        resetTokenHash: null,
        resetTokenExpiresAt: null,
        updatedAt: /* @__PURE__ */ new Date()
      }).where(eq4(users.id, u.id));
      await db.update(userSessions).set({ revokedAt: /* @__PURE__ */ new Date() }).where(eq4(userSessions.userId, u.id));
      res.json({ ok: true, message: "Password updated successfully. Please sign in." });
    } catch (err) {
      console.error("Reset password error:", err);
      res.status(500).json({ error: "Password reset failed." });
    }
  });
  app.post("/api/auth/set-password", authRateLimit, requireSession, async (req, res) => {
    try {
      const body = req.body;
      const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
      if (newPassword.length < 8) {
        res.status(400).json({ error: "Password must be at least 8 characters long." });
        return;
      }
      const { hash, salt } = hashPassword(newPassword);
      await db.update(users).set({
        passwordHash: hash,
        passwordSalt: salt,
        authProvider: "hybrid",
        updatedAt: /* @__PURE__ */ new Date()
      }).where(eq4(users.id, req.sqlUser.id));
      res.json({ ok: true, hasPassword: true });
    } catch (err) {
      console.error("Set password error:", err);
      res.status(500).json({ error: "Failed to save password." });
    }
  });
  app.post("/api/auth/sync", requireSession, async (req, res) => {
    const u = req.sqlUser;
    const dbRow = await db.select().from(users).where(eq4(users.id, u.id)).limit(1);
    const [profile, preferences] = await Promise.all([
      loadOrInitProfile(u.id, u.displayName, u.phone),
      loadOrInitPreferences(u.id)
    ]);
    res.json({
      user: sanitizePublicUser({ ...u, hasPassword: Boolean(dbRow[0]?.passwordHash) }),
      profile,
      preferences
    });
  });
  app.get("/api/auth/session", async (req, res) => {
    const resolved = await resolveUserFromRequest(req);
    if (!resolved) {
      res.status(401).json({ authenticated: false, user: null });
      return;
    }
    const dbRow = await db.select().from(users).where(eq4(users.id, resolved.id)).limit(1);
    const [profile, preferences] = await Promise.all([
      loadOrInitProfile(resolved.id, resolved.displayName, resolved.phone),
      loadOrInitPreferences(resolved.id)
    ]);
    res.json({
      authenticated: true,
      user: sanitizePublicUser({ ...resolved, hasPassword: Boolean(dbRow[0]?.passwordHash) }),
      profile,
      preferences
    });
  });
  app.get("/api/auth/admin-session", async (req, res) => {
    const resolved = await resolveUserFromRequest(req);
    if (!resolved) {
      res.status(401).json({ authenticated: false });
      return;
    }
    if (!PRIVILEGED_ROLES.has(resolved.role)) {
      res.status(403).json({ authenticated: false, error: "Admin role required." });
      return;
    }
    res.json({ authenticated: true, user: sanitizePublicUser(resolved) });
  });
  const handleLogout = async (req, res) => {
    const cookies = parseCookies(req);
    const tokens = [cookies[SESSION_COOKIE_NAME], cookies[ADMIN_COOKIE_NAME]].filter(Boolean);
    for (const raw of tokens) {
      await db.update(userSessions).set({ revokedAt: /* @__PURE__ */ new Date() }).where(eq4(userSessions.sessionTokenHash, sha256Hex(raw))).catch(() => void 0);
    }
    setSessionCookies(res, [
      buildCookieString(SESSION_COOKIE_NAME, "", 0),
      buildCookieString(ADMIN_COOKIE_NAME, "", 0)
    ]);
    res.json({ ok: true });
  };
  app.post("/api/auth/logout", handleLogout);
  app.post("/api/auth/admin-logout", handleLogout);
  app.get("/api/profile/preferences", requireSession, async (req, res) => {
    try {
      const [profile, preferences] = await Promise.all([
        loadOrInitProfile(req.sqlUser.id, req.sqlUser.displayName, req.sqlUser.phone),
        loadOrInitPreferences(req.sqlUser.id)
      ]);
      res.json({ profile, preferences });
    } catch (err) {
      console.error("Get preferences error:", err);
      res.status(500).json({ error: "Could not load preferences." });
    }
  });
  app.patch("/api/profile/preferences", requireSession, async (req, res) => {
    try {
      const body = req.body;
      const allowedLang = /* @__PURE__ */ new Set(["en", "hi", "mr"]);
      const allowedThemes = /* @__PURE__ */ new Set(["light", "dark", "system"]);
      const allowedMapStyles = /* @__PURE__ */ new Set(["street", "satellite", "topo"]);
      const allowedLayouts = /* @__PURE__ */ new Set(["standard", "compact", "focus"]);
      const patch = { updatedAt: /* @__PURE__ */ new Date() };
      if (typeof body.language === "string" && allowedLang.has(body.language)) {
        patch.language = body.language;
      }
      if (typeof body.theme === "string" && allowedThemes.has(body.theme)) {
        patch.theme = body.theme;
      }
      if (typeof body.accentColor === "string" && /^#[0-9A-Fa-f]{6}$/.test(body.accentColor)) {
        patch.accentColor = body.accentColor;
      }
      if (typeof body.defaultAreaUnit === "string") {
        patch.defaultAreaUnit = body.defaultAreaUnit.slice(0, 30);
      }
      if (typeof body.notificationsEnabled === "boolean") {
        patch.notificationsEnabled = body.notificationsEnabled;
      }
      if (typeof body.pushEnabled === "boolean") {
        patch.pushEnabled = body.pushEnabled;
      }
      if (typeof body.soundEnabled === "boolean") {
        patch.soundEnabled = body.soundEnabled;
      }
      if (typeof body.soundVolume === "number" && Number.isFinite(body.soundVolume)) {
        patch.soundVolume = Math.max(0, Math.min(100, Math.round(body.soundVolume)));
      }
      if (typeof body.swipeEnabled === "boolean") {
        patch.swipeEnabled = body.swipeEnabled;
      }
      if (typeof body.compactDashboard === "boolean") {
        patch.compactDashboard = body.compactDashboard;
      }
      if (typeof body.mapStyle === "string" && allowedMapStyles.has(body.mapStyle)) {
        patch.mapStyle = body.mapStyle;
      }
      if (typeof body.dashboardLayout === "string" && allowedLayouts.has(body.dashboardLayout)) {
        patch.dashboardLayout = body.dashboardLayout;
      }
      const existing = await loadOrInitPreferences(req.sqlUser.id);
      const updated = await db.update(userPreferences).set(patch).where(eq4(userPreferences.id, existing.id)).returning();
      res.json({ ok: true, preferences: updated[0] });
    } catch (err) {
      console.error("Save preferences error:", err);
      res.status(500).json({ error: "Could not save user preferences." });
    }
  });
  app.patch("/api/profile", requireSession, async (req, res) => {
    try {
      const body = req.body;
      const fullName = typeof body.displayName === "string" ? body.displayName.trim().slice(0, 120) : typeof body.fullName === "string" ? body.fullName.trim().slice(0, 120) : void 0;
      const phone = typeof body.phone === "string" ? body.phone.trim().slice(0, 30) : void 0;
      const companyOrVillage = typeof body.companyOrVillage === "string" ? body.companyOrVillage.trim().slice(0, 160) : void 0;
      const address = typeof body.address === "string" ? body.address.trim().slice(0, 240) : void 0;
      const city = typeof body.city === "string" ? body.city.trim().slice(0, 100) : void 0;
      if (fullName !== void 0 || phone !== void 0) {
        await db.update(users).set({
          ...fullName !== void 0 ? { displayName: fullName } : {},
          ...phone !== void 0 ? { phone } : {},
          updatedAt: /* @__PURE__ */ new Date()
        }).where(eq4(users.id, req.sqlUser.id));
      }
      const profile = await loadOrInitProfile(req.sqlUser.id, fullName, phone);
      if (profile) {
        const updated = await db.update(userProfiles).set({
          ...fullName !== void 0 ? { fullName } : {},
          ...phone !== void 0 ? { phone } : {},
          ...companyOrVillage !== void 0 ? { companyOrVillage } : {},
          ...address !== void 0 ? { address } : {},
          ...city !== void 0 ? { city } : {},
          updatedAt: /* @__PURE__ */ new Date()
        }).where(eq4(userProfiles.id, profile.id)).returning();
        res.json({ ok: true, profile: updated[0] });
        return;
      }
      res.json({ ok: true, profile });
    } catch (err) {
      console.error("Update profile error:", err);
      res.status(500).json({ error: "Could not update profile." });
    }
  });
}

// src/server/routes-operations.ts
import crypto4 from "node:crypto";
import { and as and4, desc as desc3, eq as eq6, inArray as inArray2, or } from "drizzle-orm";

// src/server/surveygpt.ts
import crypto3 from "node:crypto";
import { GoogleGenAI } from "@google/genai";
import { and as and3, desc as desc2, eq as eq5 } from "drizzle-orm";
var AGENT_LABELS = {
  client_support: "Client Support Agent",
  quotation: "Quotation Agent",
  gis_analysis: "GIS Analysis Agent",
  document: "Document Agent",
  project_manager: "Project Manager Agent"
};
var ALLOWED_ATTACHMENT_MIMES = /* @__PURE__ */ new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "text/plain",
  "text/csv",
  "application/json",
  "application/vnd.google-earth.kml+xml"
]);
var singletonClient = null;
var singletonApiKey = "";
function getSharedGeminiClient() {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) return null;
  if (!singletonClient || singletonApiKey !== apiKey) {
    singletonClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } }
    });
    singletonApiKey = apiKey;
  }
  return singletonClient;
}
var KB_TTL_MS = 9e4;
var kbSnapshot = null;
var kbLoadPromise = null;
function invalidateSurveyGptCache() {
  kbSnapshot = null;
  faqReplyCache.clear();
}
function tokenize(text2) {
  return text2.toLowerCase().replace(/[^\p{L}\p{N}_./-]+/gu, " ").split(/\s+/).filter((w) => w.length >= 2);
}
var DOMAIN_BASELINE_CHUNKS = [
  {
    category: "services",
    title: "Land Area Units & Maharashtra Revenue Conversions",
    content: "1 Guntha = 1,089 sq.ft = 101.17 sq.m. 1 Acre = 40 Guntha = 43,560 sq.ft = 4,046.86 sq.m. 1 Hectare = 2.47105 Acres = 98.842 Guntha = 10,000 sq.m. 1 Ares = 100 sq.m. Private land surveys support planning, boundary verification, subdivision calculation, and engineering design."
  },
  {
    category: "equipment",
    title: "Trimble GPS R12i vs Leica Total Station 16 (TS16)",
    content: "Trimble GPS R12i (GNSS/RTK with ProPoint IMU tilt compensation) excels on open agricultural plots, large estates, hilly contours, and control network establishment where sky visibility is clear. Leica Total Station 16 (TS16) with prisms & tribrachs delivers millimeter-level optical angle/distance accuracy under dense tree canopy, congested urban/village gaothan plots, building column stakeouts, and road/canal levelling."
  },
  {
    category: "sop",
    title: "Pre-Survey Preparation & Required Documents",
    content: "Helpful documents before field survey: Latest 7/12 extract (Satbara) or Property Card, Village Gut/Survey Map or approved layout drawing, Ferfar/mutation extract for subdivision, site access confirmation, and boundary witness/owner representative on site. For construction stakeout: approved GFC architectural/structural centerline drawings with benchmark coordinates."
  },
  {
    category: "legal",
    title: "Private Survey vs Official TILR / Government Mojani Notice",
    content: "A private land survey conducted by S.R. Associates provides technical measurements, contour mapping, GIS layers, and layout stakeout for planning, design, and engineering reference. It does NOT replace an official government cadastral survey (TILR / Bhumi Abhilekh / Revenue Department Mojani)."
  }
];
async function buildKnowledgeSnapshot() {
  let companyRows = [];
  let serviceRows = [];
  let pricingRows = [];
  let equipRows = [];
  let teamRows = [];
  let hourRows = [];
  let kbRows = [];
  try {
    [companyRows, serviceRows, pricingRows, equipRows, teamRows, hourRows, kbRows] = await Promise.all([
      db.select().from(companySettings).where(eq5(companySettings.key, "global")).limit(1),
      db.select().from(surveyServices).where(eq5(surveyServices.active, true)).orderBy(surveyServices.sortOrder),
      db.select().from(servicePricing).where(eq5(servicePricing.active, true)),
      db.select().from(surveyEquipment),
      db.select().from(teamMembers).where(eq5(teamMembers.active, true)),
      db.select().from(businessHours).orderBy(businessHours.dayOfWeek),
      db.select().from(aiKnowledgeSources).where(eq5(aiKnowledgeSources.enabled, true))
    ]);
  } catch {
  }
  const co = companyRows[0];
  const openHoursStr = hourRows.length ? hourRows.map((h) => `${h.dayLabel.slice(0, 3)}: ${h.isClosed ? "Closed" : `${h.openTime}-${h.closeTime}`}`).join(" | ") : co?.workingHours || "Monday to Sunday, 9:00 AM - 6:00 PM";
  const teamStr = teamRows.length ? teamRows.map((t) => `${t.name} (${t.roleTitle}${t.specialization ? ` - ${t.specialization}` : ""})`).join("; ") : "Amir Mulani (Owner), Sohel Shaikh (Senior Surveyor), Anwar Shaikh (Senior Surveyor), Sahil Mulani (Survey Assistant)";
  const companySummary = [
    `Company: ${co?.companyName || "S.R. Associates"} \u2014 ${co?.tagline || "From Field to Drawing"}`,
    `Owner & Contact: ${co?.ownerName || "Amir Mulani"} | Phone: ${co?.phone || "+91 99757 65600"} | Email: ${co?.email || "srassociatesdaund@gmail.com"}`,
    `Office: ${co?.address || "Ganesh Peth, Pune, Maharashtra, 411002"}`,
    `Service Area: ${co?.serviceArea || "Pune, Daund, Baramati, Indapur, Shirur & Maharashtra"}`,
    `Working Hours: ${openHoursStr}`,
    `Team: ${teamStr}`,
    `Notice: ${co?.disclaimer || "Private surveys provide technical mapping/measurement and do not replace official TILR / Bhumi Abhilekh surveys."}`
  ].join("\n");
  const ratesSummary = pricingRows.length ? pricingRows.map((p) => {
    const base = p.basePriceInr && p.basePriceInr > 0 ? `Base INR ${p.basePriceInr}` : "Quoted after site check";
    const perUnit = p.ratePerUnitInr && p.ratePerUnitInr > 0 ? ` + INR ${p.ratePerUnitInr}/${p.unitLabel}` : "";
    return `- ${p.serviceName} (${p.unitLabel}): ${base}${perUnit} | Tax ${p.taxPct}%${p.notes ? ` \u2014 ${p.notes}` : ""}`;
  }).join("\n") : "No fixed numerical base price configured in service_pricing yet. Gather plot area, unit, location/taluka, survey type, and terrain access for a verified human quote.";
  const equipmentSummary = equipRows.length ? equipRows.map((e) => `- ${e.name} (${e.model}) [${e.category}] \u2014 status: ${e.status}${e.notes ? ` (${e.notes})` : ""}`).join("\n") : "- Trimble GPS R12i (GNSS/RTK)\n- Leica Total Station 16 (TS16)\n- Auto Level, Prisms & Tribrachs";
  const chunks = [];
  const pushChunk = (id, category, title, content, source) => {
    chunks.push({
      id,
      category,
      title,
      content,
      source,
      keywords: new Set(tokenize(`${category} ${title} ${content}`))
    });
  };
  for (const s of serviceRows) {
    pushChunk(
      `svc_${s.id}`,
      "services",
      s.title,
      `${s.shortDesc}${s.deliverablesText ? ` Deliverables: ${s.deliverablesText}.` : ""}${s.whoNeedsIt ? ` For: ${s.whoNeedsIt}.` : ""}${s.defaultEquipment ? ` Equipment: ${s.defaultEquipment}.` : ""}`,
      "service_catalogue"
    );
  }
  for (const k of kbRows) {
    pushChunk(`kb_${k.id}`, k.category, k.title, k.content.slice(0, 1200), "company_db");
  }
  for (let i = 0; i < DOMAIN_BASELINE_CHUNKS.length; i++) {
    const d = DOMAIN_BASELINE_CHUNKS[i];
    pushChunk(`dom_${i}`, d.category, d.title, d.content, "survey_domain");
  }
  const versionHash = crypto3.createHash("md5").update(`${companySummary}|${ratesSummary}|${equipmentSummary}|${kbRows.map((k) => `${k.id}:${k.updatedAt}`).join(",")}|${serviceRows.length}`).digest("hex").slice(0, 12);
  return {
    loadedAt: Date.now(),
    versionHash,
    companySummary,
    ratesSummary,
    equipmentSummary,
    chunks,
    dbKbCount: kbRows.length + serviceRows.length
  };
}
async function getKnowledgeSnapshot() {
  if (kbSnapshot && Date.now() - kbSnapshot.loadedAt < KB_TTL_MS) {
    return kbSnapshot;
  }
  if (!kbLoadPromise) {
    kbLoadPromise = buildKnowledgeSnapshot().then((snap) => {
      kbSnapshot = snap;
      return snap;
    }).finally(() => {
      kbLoadPromise = null;
    });
  }
  return kbLoadPromise;
}
function selectRelevantKnowledge(snapshot, query, agent, clientDocs) {
  const queryTokens = tokenize(query);
  const allChunks = [...snapshot.chunks];
  if (Array.isArray(clientDocs)) {
    for (let i = 0; i < Math.min(8, clientDocs.length); i++) {
      const d = clientDocs[i];
      if (!d?.title || !d?.content) continue;
      allChunks.push({
        id: `cli_${i}`,
        category: String(d.category || "general").slice(0, 30),
        title: String(d.title).slice(0, 120),
        content: String(d.content).slice(0, 800),
        source: "company_db",
        keywords: new Set(tokenize(`${d.category} ${d.title} ${d.content}`))
      });
    }
  }
  const agentBoostCategories = {
    client_support: /* @__PURE__ */ new Set(["services", "sop", "legal"]),
    quotation: /* @__PURE__ */ new Set(["pricing", "services", "sop"]),
    gis_analysis: /* @__PURE__ */ new Set(["equipment", "gis", "services"]),
    document: /* @__PURE__ */ new Set(["sop", "legal", "services"]),
    project_manager: /* @__PURE__ */ new Set(["sop", "services", "equipment"])
  };
  const scored = allChunks.map((chunk) => {
    let score = agentBoostCategories[agent]?.has(chunk.category.toLowerCase()) ? 1.5 : 0;
    if (chunk.source === "company_db") score += 0.8;
    for (const qt of queryTokens) {
      if (chunk.keywords.has(qt)) score += 2.2;
      else if (qt.length >= 4 && chunk.title.toLowerCase().includes(qt)) score += 1.5;
    }
    return { chunk, score };
  });
  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, 6);
  return top.map(({ chunk }) => `[${chunk.category.toUpperCase()} \u2014 ${chunk.title}] ${chunk.content}`).join("\n");
}
var INTENT_RULES = [
  {
    agent: "quotation",
    weight: 3,
    patterns: [
      /\b(quote|quotation|price|pricing|cost|fee|fees|rate|rates|estimate|budget|charges?|inr|rs|rupees|discount|tax|gst)\b/i,
      /how much/i,
      /(दर|किमत|खर्च|कोटेशन|अंदाजपत्रक|फी|भाव|दाम)/u
    ]
  },
  {
    agent: "gis_analysis",
    weight: 3,
    patterns: [
      /\b(geojson|kml|kmz|csv|xlsx|shapefile|shp|coordinates?|lat(?:itude)?|lon(?:gitude)?|lng|wgs84|utm|gis|layer|polygon|contour|elevation|rl|datum|crs|trimble|r12i|gnss|rtk|propoint|ts16|leica|total station|auto ?level|accuracy|precision|bs|is|fs)\b/i,
      /(अक्षांश|रेखांश|समोच्च|जीआयएस|ट्रिम्बल|लेइका)/u
    ]
  },
  {
    agent: "document",
    weight: 3,
    patterns: [
      /\b(7\/12|satbara|8a|ferfar|mutation|property card|extract|pdf|document|docs|drawing|cad|dxf|dwg|photo|image|upload|uploaded|report|gfc|checklist|required papers?)\b/i,
      /(सातबारा|फेरफार|कागदपत्र|दस्तऐवज|नकाशा|अहवाल)/u
    ]
  },
  {
    agent: "project_manager",
    weight: 3,
    patterns: [
      /\b(project status|my project|my request|progress|milestone|milestones|schedule|visit date|time slot|surveyor assigned|assigned|timeline|track|reference id|sr-[a-z0-9-]+|sra-[a-z0-9-]+|when will|status of)\b/i,
      /(प्रकल्प|स्थिती|वेळापत्रक|प्रगती|सर्व्हेयर)/u
    ]
  },
  {
    agent: "client_support",
    weight: 2,
    patterns: [
      /\b(hours?|timing|open|office|address|daund|pune|amir|mulani|phone|mobile|call|contact|book|services?|tilr|government|mojani|demarcation|subdivision|stakeout|layout|road levelling|canal|guntha|acre|hectare|what is)\b/i,
      /(वेळ|पत्ता|संपर्क|मदत|सेवा|दौंड|गुंठा|एकर)/u
    ]
  }
];
async function classifyIntent(message, requestedAgent, hasAttachment, attachmentMime, attachmentFileName, ai) {
  if (requestedAgent !== "orchestrator") {
    return {
      primary: requestedAgent,
      secondary: null,
      reason: `User selected ${AGENT_LABELS[requestedAgent]}.`,
      method: "explicit"
    };
  }
  const scores = {
    client_support: 0,
    quotation: 0,
    gis_analysis: 0,
    document: 0,
    project_manager: 0
  };
  if (hasAttachment) {
    const ext = (attachmentFileName || "").split(".").pop()?.toLowerCase() || "";
    if (["geojson", "kml", "kmz", "csv", "xlsx", "xls"].includes(ext)) {
      scores.gis_analysis += 5;
    } else if (attachmentMime?.startsWith("image/") || attachmentMime === "application/pdf" || ext === "txt") {
      scores.document += 5;
    } else {
      scores.document += 3;
    }
  }
  for (const rule of INTENT_RULES) {
    for (const pat of rule.patterns) {
      const matches = message.match(new RegExp(pat.source, pat.flags.includes("u") ? "giu" : "gi"));
      if (matches && matches.length > 0) {
        scores[rule.agent] += rule.weight + Math.min(2, matches.length - 1);
      }
    }
  }
  const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const [topAgent, topScore] = ranked[0];
  const [secondAgent, secondScore] = ranked[1];
  if (topScore >= 3) {
    const hasSecondary = secondScore >= 3 && secondAgent !== topAgent;
    return {
      primary: topAgent,
      secondary: hasSecondary ? secondAgent : null,
      reason: hasSecondary ? `Multi-agent coordination: ${AGENT_LABELS[topAgent]} + ${AGENT_LABELS[secondAgent]}` : `Fast intent match routed to ${AGENT_LABELS[topAgent]}.`,
      method: "heuristic"
    };
  }
  if (ai && message.split(/\s+/).length >= 4) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 6e3);
      const routeRes = await Promise.race([
        ai.interactions.create({
          model: "gemini-3.5-flash-lite",
          store: false,
          system_instruction: "Route S.R. Associates land surveying query to ONE primary agent (client_support, quotation, gis_analysis, document, project_manager). Output compact JSON.",
          input: message.slice(0, 600),
          generation_config: { thinking_level: "minimal" },
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                agent: {
                  type: "string",
                  enum: ["client_support", "quotation", "gis_analysis", "document", "project_manager"]
                },
                reason: { type: "string" }
              },
              required: ["agent", "reason"]
            }
          }
        }),
        new Promise(
          (_, reject) => ctrl.signal.addEventListener("abort", () => reject(new Error("ROUTER_TIMEOUT")))
        )
      ]).finally(() => clearTimeout(timer));
      const parsed = JSON.parse((routeRes.output_text || "{}").trim());
      if (parsed.agent && AGENT_LABELS[parsed.agent]) {
        return {
          primary: parsed.agent,
          secondary: null,
          reason: parsed.reason || `Orchestrator routed to ${AGENT_LABELS[parsed.agent]}.`,
          method: "llm_tiebreak"
        };
      }
    } catch {
    }
  }
  return {
    primary: "client_support",
    secondary: null,
    reason: `Default specialist routing to ${AGENT_LABELS.client_support}.`,
    method: "heuristic"
  };
}
var MAX_FAQ_CACHE = 150;
var FAQ_TTL_MS = 10 * 6e4;
var faqReplyCache = /* @__PURE__ */ new Map();
var inFlightNonStream = /* @__PURE__ */ new Map();
function getFaqCache(key) {
  const hit = faqReplyCache.get(key);
  if (!hit) return void 0;
  if (Date.now() - hit.createdAt > FAQ_TTL_MS) {
    faqReplyCache.delete(key);
    return void 0;
  }
  faqReplyCache.delete(key);
  faqReplyCache.set(key, hit);
  return hit;
}
function setFaqCache(key, val) {
  if (faqReplyCache.size >= MAX_FAQ_CACHE) {
    const oldest = faqReplyCache.keys().next().value;
    if (oldest) faqReplyCache.delete(oldest);
  }
  faqReplyCache.set(key, val);
}
function buildAgentSystemPrompt(params) {
  const roleGuides = {
    client_support: "ROLE: Client Support Agent for S.R. Associates. Help clients understand survey services (Boundary, Topographic/Contour, Layout Marking, Road & Canal Levelling, Subdivision Plans, Construction Stakeout), preparation checklists (7/12 extract, site access), equipment, working hours, and booking next steps. Never expose other users\u2019 data.",
    quotation: 'ROLE: Quotation Agent for S.R. Associates. Prepare structured, itemized DRAFT fee estimates using ONLY configured company rates below. When rates are not fixed numerically or plot specs (area/unit, village/taluka, terrain/vegetation, survey type) are missing, ask concisely for ONLY the missing items and recommend site verification. ALWAYS include: "Draft Estimate \u2014 Pending Authorized Human Verification by S.R. Associates."',
    gis_analysis: "ROLE: GIS Analysis Agent for S.R. Associates. Analyze geospatial files (GeoJSON, KML, KMZ, CSV, XLSX), WGS84/UTM CRS notes, contour intervals, and instrument selection (Trimble GPS R12i GNSS/RTK vs Leica Total Station 16 TS16). NEVER invent coordinates, legal boundary claims, or precision metrics not present in the provided input.",
    document: "ROLE: Document Agent for S.R. Associates. Summarize attached or referenced documents (7/12 extracts, property cards, PDFs, drawings, photos, spreadsheets), extract key fields, and highlight missing documents (e.g., 7/12 extract, approved layout/GFC, datum note). Mark technical readings for human review.",
    project_manager: "ROLE: Project Manager Agent for S.R. Associates. Summarize project progress, 9-step workflow milestones, scheduled dates, and surveyor/equipment assignments using ONLY the Authorized Project Context below. If no verified project context is loaded, guide the user cleanly to sign in OR enter their Request Reference ID + Mobile/Email in the Client Portal."
  };
  const langDirective = params.language === "mr" ? [
    "LANGUAGE REQUIREMENT (CRITICAL): Generate your ENTIRE response directly in natural, everyday Marathi (\u092E\u0930\u093E\u0920\u0940) suitable for clients in Maharashtra \u2014 do NOT write in English first and do NOT do literal word-for-word translation.",
    'Use short, clear sentences, plain Marathi headings ending with a colon (e.g. "\u0938\u093E\u0930\u093E\u0902\u0936:", "\u092A\u0941\u0922\u0940\u0932 \u092A\u093E\u092F\u0931\u094D\u092F\u093E:", "\u0906\u0935\u0936\u094D\u092F\u0915 \u0915\u093E\u0917\u0926\u092A\u0924\u094D\u0930\u0947:"), numbered steps (1. 2. 3.), and practical land-surveying examples (like a 20 guntha farm plot or boundary demarcation in Daund/Pune).',
    "Keep standard technical terms, equipment names, codes, numbers, phone numbers, and coordinates in English/digits: Leica, Trimble, GNSS, GPS, RTK, Total Station, GIS, Auto Level, GeoJSON, KML, 7/12, TILR, CAD/DXF, TS16, R12i, +91 99757 65600."
  ].join(" ") : params.language === "hi" ? [
    "LANGUAGE REQUIREMENT (CRITICAL): Generate your ENTIRE response directly in natural, easy-to-understand Hindi (\u0939\u093F\u0928\u094D\u0926\u0940) suitable for clients in India \u2014 do NOT write in English first and do NOT do literal word-for-word translation.",
    'Use short, clear sentences, plain Hindi headings ending with a colon (e.g. "\u0938\u093E\u0930\u093E\u0902\u0936:", "\u0905\u0917\u0932\u0947 \u0915\u0926\u092E:", "\u0906\u0935\u0936\u094D\u092F\u0915 \u0926\u0938\u094D\u0924\u093E\u0935\u0947\u091C\u093C:"), numbered steps (1. 2. 3.), and practical land-surveying examples (like a 20 guntha plot boundary survey or layout marking).',
    "Keep standard technical terms, equipment names, codes, numbers, phone numbers, and coordinates in English/digits: Leica, Trimble, GNSS, GPS, RTK, Total Station, GIS, Auto Level, GeoJSON, KML, 7/12, TILR, CAD/DXF, TS16, R12i, +91 99757 65600."
  ].join(" ") : "LANGUAGE REQUIREMENT: Generate your response in clear, simple, concise English (friendly for Indian clients). Use short sentences, plain section headings ending with a colon, numbered steps, and practical land-surveying examples where helpful.";
  return [
    roleGuides[params.primary],
    params.secondary ? `MULTI-AGENT COORDINATION: Also address the ${AGENT_LABELS[params.secondary]} dimension cleanly in this unified response.${params.secondaryBrief ? `
Specialist Sub-Analysis (${AGENT_LABELS[params.secondary]}):
${params.secondaryBrief}` : ""}` : "",
    "STRICT HONESTY RULE: Never fabricate survey measurements, coordinates, legal boundary determinations, unconfigured rupee prices, or live project statuses.",
    langDirective,
    `--- SECTION 1: COMPANY DATA ---
${params.companySummary}
Equipment:
${params.equipmentSummary}`,
    `--- SECTION 2: CONFIGURED PRICING RULES ---
${params.ratesSummary}`,
    params.knowledgeSnippets ? `--- SECTION 3: RELEVANT KNOWLEDGE ---
${params.knowledgeSnippets}` : "",
    params.authorizedProjectContext ? `--- SECTION 4: AUTHORIZED PROJECT CONTEXT ---
${params.authorizedProjectContext}` : "--- SECTION 4: AUTHORIZED PROJECT CONTEXT ---\nNone verified for this caller.",
    `Caller Role: ${params.userRole || "guest"}`,
    params.customInstructions ? `Admin Agent Instructions:
${params.customInstructions}` : "",
    'OUTPUT FORMATTING RULES (STRICT): Start directly with a concise answer or plain section heading ending with a colon (e.g. "Summary:" or "Next Steps:"). Do NOT output raw markdown symbols such as **bold**, __underline__, #, ##, ###, ``` code fences, or raw JSON. Keep bullet points short and scannable (2-5 items using "- "), use numbered lists (1. 2. 3.) for steps, and keep answers concise without fluff. Ask only essential follow-up questions.'
  ].filter(Boolean).join("\n\n");
}
function isTransientUpstreamError(err) {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return msg.includes("429") || msg.includes("resource_exhausted") || msg.includes("502") || msg.includes("503") || msg.includes("504") || msg.includes("etimedout") || msg.includes("econnreset") || msg.includes("fetch failed") || msg.includes("temporarily unavailable");
}
async function runWithTimeout(promise, timeoutMs, label) {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label}_TIMEOUT`)), timeoutMs);
      })
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
async function withSingleTransientRetry(fn) {
  try {
    return await fn();
  } catch (err) {
    if (!isTransientUpstreamError(err)) throw err;
    await new Promise((r) => setTimeout(r, 450));
    return await fn();
  }
}
function extractDeltaText(event) {
  if (!event || typeof event !== "object") return "";
  const ev = event;
  if (ev.event_type === "step.delta" && ev.delta && typeof ev.delta.text === "string") {
    if (!ev.delta.type || ev.delta.type === "text") {
      return ev.delta.text;
    }
  }
  return "";
}
function getSuggestedActions(agent) {
  switch (agent) {
    case "quotation":
      return ["Request Verified Quote", "Open Area Calculator", "Call Amir Mulani"];
    case "gis_analysis":
      return ["Open GIS Map Explorer", "Upload GeoJSON/KML"];
    case "document":
      return ["Open Client Portal", "Attach to Survey Request"];
    case "project_manager":
      return ["Track Request in Portal", "View Schedule"];
    default:
      return ["Request a Survey", "View Services"];
  }
}
async function loadAuthorizedDbContext(userId) {
  try {
    const [reqs, projs] = await Promise.all([
      db.select({
        referenceId: surveyRequests.referenceId,
        surveyType: surveyRequests.surveyType,
        location: surveyRequests.location,
        status: surveyRequests.status,
        preferredDate: surveyRequests.preferredDate
      }).from(surveyRequests).where(eq5(surveyRequests.userId, userId)).orderBy(desc2(surveyRequests.createdAt)).limit(5),
      db.select({
        code: surveyProjects.code,
        title: surveyProjects.title,
        surveyType: surveyProjects.surveyType,
        location: surveyProjects.location,
        status: surveyProjects.status,
        progressPct: surveyProjects.progressPct,
        assignedSurveyorName: surveyProjects.assignedSurveyorName,
        assignedEquipment: surveyProjects.assignedEquipment,
        scheduledDate: surveyProjects.scheduledDate
      }).from(surveyProjects).where(eq5(surveyProjects.clientUserId, userId)).orderBy(desc2(surveyProjects.createdAt)).limit(5)
    ]);
    const lines = [];
    if (projs.length > 0) {
      lines.push("Active Projects:");
      projs.forEach((p) => {
        lines.push(
          `- ${p.code}: ${p.title} | Status: ${p.status} (${p.progressPct}%) | Surveyor: ${p.assignedSurveyorName || "Pending"} | Equipment: ${p.assignedEquipment || "TBD"} | Date: ${p.scheduledDate || "TBD"}`
        );
      });
    }
    if (reqs.length > 0) {
      lines.push("Survey Requests:");
      reqs.forEach((r) => {
        lines.push(`- ${r.referenceId}: ${r.surveyType} (${r.location}) | Status: ${r.status}${r.preferredDate ? ` | Preferred: ${r.preferredDate}` : ""}`);
      });
    }
    return lines.join("\n");
  } catch {
    return "";
  }
}
function registerSurveyGptRoutes(app, checkRateLimit2) {
  app.get("/api/ai/status", async (_req, res) => {
    const snap = await getKnowledgeSnapshot().catch(() => null);
    res.json({
      configured: Boolean(getSharedGeminiClient()),
      kbCount: snap?.dbKbCount ?? 0,
      faqCacheSize: faqReplyCache.size,
      agents: Object.entries(AGENT_LABELS).map(([id, label]) => ({ id, label }))
    });
  });
  app.post("/api/ai/surveygpt", checkRateLimit2, async (req, res) => {
    const start = Date.now();
    const ai = getSharedGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: "SurveyX AI is currently unavailable because GEMINI_API_KEY is not configured in server secrets."
      });
      return;
    }
    const wantsStream = req.query.stream === "1" || req.headers.accept?.includes("text/event-stream") || Boolean(req.body?.stream);
    const body = req.body;
    const message = typeof body.message === "string" ? body.message.trim() : "";
    if (!message || message.length > 4e3) {
      res.status(400).json({ error: "Please provide a message between 1 and 4,000 characters." });
      return;
    }
    const requestedAgent = body.requestedAgent && ["orchestrator", "client_support", "quotation", "gis_analysis", "document", "project_manager"].includes(
      body.requestedAgent
    ) ? body.requestedAgent : "orchestrator";
    const language = body.language === "mr" || body.language === "hi" ? body.language : "en";
    const routeStart = Date.now();
    const hasAttachment = Boolean(body.attachment?.fileName || body.attachment?.base64Data);
    const [sqlUser, kbSnap, routing] = await Promise.all([
      resolveUserFromRequest(req).catch(() => null),
      getKnowledgeSnapshot(),
      classifyIntent(
        message,
        requestedAgent,
        hasAttachment,
        body.attachment?.mimeType,
        body.attachment?.fileName,
        ai
      )
    ]);
    const routingMs = Date.now() - routeStart;
    const chosenAgent = routing.primary;
    const coordinatedAgents = routing.secondary ? [chosenAgent, routing.secondary] : [chosenAgent];
    const agentCfg = body.agentConfigs?.[chosenAgent];
    if (agentCfg?.enabled === false) {
      res.status(403).json({
        error: `${AGENT_LABELS[chosenAgent]} is currently disabled by an administrator.`
      });
      return;
    }
    let authProjectCtx = typeof body.projectContext === "string" ? body.projectContext.trim().slice(0, 2e3) : "";
    if (sqlUser && !authProjectCtx) {
      authProjectCtx = await loadAuthorizedDbContext(sqlUser.id);
    }
    const requiresHumanVerification = agentCfg?.requireVerification ?? (chosenAgent === "quotation" || chosenAgent === "gis_analysis" || chosenAgent === "document");
    const suggestedActions = getSuggestedActions(chosenAgent);
    const isCacheEligible = !hasAttachment && (!Array.isArray(body.history) || body.history.length === 0) && !authProjectCtx && chosenAgent !== "project_manager" && !body.agentConfigs?.[chosenAgent]?.instructions;
    const faqKey = isCacheEligible ? crypto3.createHash("sha256").update(
      `${chosenAgent}|${routing.secondary || ""}|${language}|${kbSnap.versionHash}|${message.toLowerCase().replace(/\s+/g, " ")}`
    ).digest("hex") : "";
    const persistConversation = async (replyText, firstTokenMs, cachedHit2) => {
      let savedConversationId = typeof body.conversationId === "number" ? body.conversationId : null;
      let savedMessageId = null;
      try {
        if (sqlUser) {
          if (!savedConversationId) {
            const conv = await db.insert(aiConversations).values({
              userId: sqlUser.id,
              ownerUid: sqlUser.uid,
              title: message.slice(0, 70),
              activeAgent: chosenAgent
            }).returning();
            savedConversationId = conv[0].id;
          } else {
            await db.update(aiConversations).set({ activeAgent: chosenAgent, updatedAt: /* @__PURE__ */ new Date() }).where(and3(eq5(aiConversations.id, savedConversationId), eq5(aiConversations.ownerUid, sqlUser.uid)));
          }
          await db.insert(aiMessages).values({
            conversationId: savedConversationId,
            role: "user",
            text: body.attachment?.fileName ? `${message}
[Attachment: ${body.attachment.fileName}]` : message
          });
          const insertedAssistant = await db.insert(aiMessages).values({
            conversationId: savedConversationId,
            role: "assistant",
            agentId: chosenAgent,
            text: replyText,
            requiresHumanVerification
          }).returning();
          savedMessageId = insertedAssistant[0].id;
        }
        await db.insert(aiUsageLogs).values({
          userId: sqlUser?.id ?? null,
          agentId: chosenAgent,
          endpoint: cachedHit2 ? "/api/ai/surveygpt#cache" : "/api/ai/surveygpt",
          language,
          latencyMs: Date.now() - start,
          success: true
        });
      } catch {
      }
      return {
        conversationId: savedConversationId,
        messageId: savedMessageId,
        firstTokenMs,
        totalMs: Date.now() - start
      };
    };
    const cachedHit = faqKey ? getFaqCache(faqKey) : void 0;
    if (cachedHit) {
      if (wantsStream) {
        res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
        res.setHeader("Cache-Control", "no-cache, no-transform");
        res.setHeader("Connection", "keep-alive");
        res.setHeader("X-Accel-Buffering", "no");
        res.flushHeaders?.();
        res.write(
          `event: meta
data: ${JSON.stringify({
            agentId: cachedHit.agentId,
            agentLabel: cachedHit.agentLabel,
            coordinatedAgents: cachedHit.coordinatedAgents,
            routingReason: cachedHit.routingReason,
            kbCount: kbSnap.dbKbCount,
            requiresHumanVerification: cachedHit.requiresHumanVerification,
            suggestedActions: cachedHit.suggestedActions,
            cached: true
          })}

`
        );
        const parts = cachedHit.reply.match(/[\s\S]{1,80}/g) || [cachedHit.reply];
        for (const chunk of parts) {
          res.write(`event: delta
data: ${JSON.stringify({ text: chunk })}

`);
        }
        const persisted2 = await persistConversation(cachedHit.reply, 2, true);
        res.write(
          `event: done
data: ${JSON.stringify({
            ...persisted2,
            routingMs,
            cached: true,
            reply: cachedHit.reply
          })}

`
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
        messageId: persisted.messageId
      });
      return;
    }
    const retrievalStart = Date.now();
    const recentHistoryText = Array.isArray(body.history) ? body.history.slice(-8).map((h) => `${h.role.toUpperCase()}: ${String(h.text || "").slice(0, 1200)}`).join("\n") : "";
    const knowledgeSnippets = selectRelevantKnowledge(
      kbSnap,
      `${message}
${recentHistoryText}`,
      chosenAgent,
      body.knowledgeDocs
    );
    const clientRatesExtra = body.businessRates && typeof body.businessRates === "object" ? Object.entries(body.businessRates).slice(0, 15).map(([k, v]) => `- ${k}: ${String(v).slice(0, 90)}`).join("\n") : "";
    const ratesCombined = kbSnap.ratesSummary.includes("Base INR") ? kbSnap.ratesSummary : [kbSnap.ratesSummary, clientRatesExtra].filter(Boolean).join("\n");
    let secondaryBrief = "";
    if (routing.secondary) {
      const secAgent = routing.secondary;
      try {
        const secRes = await runWithTimeout(
          ai.interactions.create({
            model: "gemini-3.5-flash-lite",
            store: false,
            generation_config: { thinking_level: "minimal" },
            system_instruction: `You are ${AGENT_LABELS[secAgent]} at S.R. Associates. Provide 3 concise technical bullet points covering ONLY the ${secAgent.replace("_", " ")} angle of the client's prompt using these facts:
${kbSnap.equipmentSummary}
${ratesCombined}`,
            input: message.slice(0, 1e3)
          }),
          5500,
          "SECONDARY_AGENT"
        );
        secondaryBrief = (secRes.output_text || "").trim().slice(0, 900);
      } catch {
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
      customInstructions: typeof agentCfg?.instructions === "string" ? agentCfg.instructions.slice(0, 1200) : "",
      userRole: sqlUser?.role || (typeof body.userRole === "string" ? body.userRole.slice(0, 30) : "guest"),
      language
    });
    const contentBlocks = [];
    if (body.attachment?.base64Data && ALLOWED_ATTACHMENT_MIMES.has(body.attachment.mimeType)) {
      const mime = body.attachment.mimeType;
      if (mime.startsWith("image/")) {
        contentBlocks.push({ type: "image", mime_type: mime, data: body.attachment.base64Data });
      } else if (mime === "application/pdf") {
        contentBlocks.push({ type: "document", mime_type: mime, data: body.attachment.base64Data });
      }
    }
    const attachmentExcerpt = body.attachment?.textExcerpt ? `
Attached File (${String(body.attachment.fileName).slice(0, 120)}):
${String(body.attachment.textExcerpt).slice(0, 8e3)}` : body.attachment?.fileName ? `
Attached File: ${String(body.attachment.fileName).slice(0, 120)}` : "";
    const fullUserInput = recentHistoryText ? `Conversation History:
${recentHistoryText}

Current Question:
${message}${attachmentExcerpt}` : `${message}${attachmentExcerpt}`;
    contentBlocks.push({ type: "text", text: fullUserInput.trim() });
    const interactionInput = contentBlocks.length === 1 && contentBlocks[0].type === "text" ? contentBlocks[0].text : contentBlocks;
    if (wantsStream) {
      res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("Connection", "keep-alive");
      res.setHeader("X-Accel-Buffering", "no");
      res.flushHeaders?.();
      res.write(
        `event: meta
data: ${JSON.stringify({
          agentId: chosenAgent,
          agentLabel: AGENT_LABELS[chosenAgent],
          coordinatedAgents,
          routingReason: routing.reason,
          kbCount: kbSnap.dbKbCount,
          requiresHumanVerification,
          suggestedActions,
          routingMs,
          retrievalMs
        })}

`
      );
      let clientDisconnected = false;
      req.on("close", () => {
        clientDisconnected = true;
      });
      let fullReply = "";
      let firstTokenMs = 0;
      try {
        const stream = await withSingleTransientRetry(
          () => runWithTimeout(
            ai.interactions.create({
              model: "gemini-3.5-flash-lite",
              stream: true,
              store: false,
              system_instruction: systemInstruction,
              input: interactionInput,
              generation_config: { thinking_level: "minimal" }
            }),
            26e3,
            "GEMINI_STREAM_INIT"
          )
        );
        const streamTimeout = setTimeout(() => {
          if (!res.writableEnded) {
            res.write(
              `event: error
data: ${JSON.stringify({
                error: "SurveyX AI took too long to finish streaming. Please retry."
              })}

`
            );
            res.end();
          }
        }, 28e3);
        try {
          for await (const event of stream) {
            if (clientDisconnected) break;
            const delta = extractDeltaText(event);
            if (delta) {
              if (!firstTokenMs) firstTokenMs = Date.now() - start;
              fullReply += delta;
              res.write(`event: delta
data: ${JSON.stringify({ text: delta })}

`);
            }
          }
        } finally {
          clearTimeout(streamTimeout);
        }
        const trimmed = fullReply.trim();
        if (!trimmed) {
          if (!res.writableEnded) {
            res.write(
              `event: error
data: ${JSON.stringify({
                error: "SurveyX AI returned an empty response. Please rephrase and try again."
              })}

`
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
            createdAt: Date.now()
          });
        }
        const persisted = await persistConversation(trimmed, firstTokenMs || Date.now() - start, false);
        if (!res.writableEnded) {
          res.write(
            `event: done
data: ${JSON.stringify({
              ...persisted,
              routingMs,
              retrievalMs,
              cached: false,
              reply: trimmed
            })}

`
          );
          res.end();
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Upstream AI error";
        await db.insert(aiUsageLogs).values({
          userId: sqlUser?.id ?? null,
          agentId: chosenAgent,
          endpoint: "/api/ai/surveygpt#stream",
          language,
          latencyMs: Date.now() - start,
          success: false,
          errorMessage: msg.slice(0, 300)
        }).catch(() => void 0);
        if (!res.writableEnded) {
          res.write(
            `event: error
data: ${JSON.stringify({
              error: `SurveyX AI error: ${msg.slice(0, 260)}`
            })}

`
          );
          res.end();
        }
      }
      return;
    }
    const callerKey = sqlUser?.uid || req.headers["x-forwarded-for"] || req.socket.remoteAddress || "anon";
    const dedupeKey = crypto3.createHash("sha256").update(`${callerKey}|${chosenAgent}|${language}|${message}|${Boolean(hasAttachment)}`).digest("hex");
    try {
      let pending = inFlightNonStream.get(dedupeKey);
      if (!pending) {
        pending = (async () => {
          const interaction = await withSingleTransientRetry(
            () => runWithTimeout(
              ai.interactions.create({
                model: "gemini-3.5-flash-lite",
                store: false,
                system_instruction: systemInstruction,
                input: interactionInput,
                generation_config: { thinking_level: "minimal" }
              }),
              25e3,
              "GEMINI_CREATE"
            )
          );
          const reply = (interaction.output_text || "").trim();
          if (!reply) throw new Error("SurveyX AI returned an empty response.");
          const entry = {
            agentId: chosenAgent,
            agentLabel: AGENT_LABELS[chosenAgent],
            coordinatedAgents,
            reply,
            routingReason: routing.reason,
            requiresHumanVerification,
            suggestedActions,
            createdAt: Date.now()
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
        messageId: persisted.messageId
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      await db.insert(aiUsageLogs).values({
        userId: sqlUser?.id ?? null,
        agentId: chosenAgent,
        endpoint: "/api/ai/surveygpt",
        language,
        latencyMs: Date.now() - start,
        success: false,
        errorMessage: msg.slice(0, 300)
      }).catch(() => void 0);
      const status = msg.includes("TIMEOUT") ? 504 : msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED") ? 429 : msg.includes("API_KEY") || msg.includes("403") ? 403 : 502;
      res.status(status).json({
        error: `SurveyX AI error: ${msg.slice(0, 280)}`
      });
    }
  });
}

// src/server/routes-operations.ts
function normalizeDigits(v) {
  return String(v || "").replace(/\D/g, "");
}
function matchesGuestContact(storedPhone, storedEmail, providedContact) {
  const c = providedContact.trim();
  if (!c) return false;
  if (c.includes("@")) {
    return Boolean(storedEmail && storedEmail.trim().toLowerCase() === c.toLowerCase());
  }
  const cDigits = normalizeDigits(c);
  const sDigits = normalizeDigits(storedPhone || "");
  if (cDigits.length < 6 || sDigits.length < 6) return false;
  return sDigits === cDigits || sDigits.slice(-10) === cDigits.slice(-10) || sDigits.endsWith(cDigits);
}
var guestLookupBuckets = /* @__PURE__ */ new Map();
function isGuestLookupRateLimited(req) {
  const ip = req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const list = (guestLookupBuckets.get(ip) || []).filter((t) => now - t < 6e4);
  if (list.length >= 25) return true;
  list.push(now);
  guestLookupBuckets.set(ip, list);
  return false;
}
var WORKFLOW_MILESTONES = [
  { stepOrder: 1, slug: "request_received", title: "1. Request Received & Logged" },
  { stepOrder: 2, slug: "admin_reviewed", title: "2. Admin Review & Site Check" },
  { stepOrder: 3, slug: "quotation_approved", title: "3. Quotation Issued & Approved" },
  { stepOrder: 4, slug: "visit_scheduled", title: "4. Site Visit Scheduled" },
  { stepOrder: 5, slug: "team_assigned", title: "5. Surveyor & Equipment Assigned" },
  { stepOrder: 6, slug: "field_survey", title: "6. Field Survey & Observations" },
  { stepOrder: 7, slug: "gis_processing", title: "7. CAD & GIS Processing" },
  { stepOrder: 8, slug: "qc_review", title: "8. Quality Check & Verification" },
  { stepOrder: 9, slug: "completed", title: "9. Final Delivery & Handover" }
];
function registerOperationsRoutes(app) {
  app.get("/api/public/services", async (_req, res) => {
    try {
      const [services, pricing, company, hours, team, equipment] = await Promise.all([
        db.select().from(surveyServices).where(eq6(surveyServices.active, true)).orderBy(surveyServices.sortOrder),
        db.select().from(servicePricing).where(eq6(servicePricing.active, true)),
        db.select().from(companySettings).where(eq6(companySettings.key, "global")).limit(1),
        db.select().from(businessHours).orderBy(businessHours.dayOfWeek),
        db.select({
          id: teamMembers.id,
          name: teamMembers.name,
          roleTitle: teamMembers.roleTitle,
          phone: teamMembers.phone,
          email: teamMembers.email,
          specialization: teamMembers.specialization,
          photoData: teamMembers.photoData,
          photoMime: teamMembers.photoMime,
          shortBio: teamMembers.shortBio,
          qualification: teamMembers.qualification,
          experience: teamMembers.experience,
          expertise: teamMembers.expertise,
          responsibilities: teamMembers.responsibilities,
          detailedBio: teamMembers.detailedBio,
          sortOrder: teamMembers.sortOrder
        }).from(teamMembers).where(eq6(teamMembers.active, true)).orderBy(teamMembers.sortOrder, teamMembers.id),
        db.select({ id: surveyEquipment.id, code: surveyEquipment.code, name: surveyEquipment.name, model: surveyEquipment.model, category: surveyEquipment.category, status: surveyEquipment.status, notes: surveyEquipment.notes }).from(surveyEquipment)
      ]);
      res.json({
        services,
        pricing,
        company: company[0] ?? null,
        businessHours: hours,
        team,
        equipment
      });
    } catch (err) {
      console.error("Public services error:", err);
      res.status(500).json({ error: "Could not load public services." });
    }
  });
  app.get("/api/public/team", async (_req, res) => {
    try {
      const rows = await db.select({
        id: teamMembers.id,
        name: teamMembers.name,
        roleTitle: teamMembers.roleTitle,
        phone: teamMembers.phone,
        email: teamMembers.email,
        specialization: teamMembers.specialization,
        photoData: teamMembers.photoData,
        photoMime: teamMembers.photoMime,
        shortBio: teamMembers.shortBio,
        qualification: teamMembers.qualification,
        experience: teamMembers.experience,
        expertise: teamMembers.expertise,
        responsibilities: teamMembers.responsibilities,
        detailedBio: teamMembers.detailedBio,
        sortOrder: teamMembers.sortOrder,
        updatedAt: teamMembers.updatedAt
      }).from(teamMembers).where(eq6(teamMembers.active, true)).orderBy(teamMembers.sortOrder, teamMembers.id);
      res.json({ team: rows });
    } catch (err) {
      console.error("Public team error:", err);
      res.status(500).json({ error: "Could not load team profiles." });
    }
  });
  app.get("/api/public/team/:id", async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isFinite(id) || id <= 0) {
        res.status(400).json({ error: "Invalid team member ID." });
        return;
      }
      const rows = await db.select({
        id: teamMembers.id,
        name: teamMembers.name,
        roleTitle: teamMembers.roleTitle,
        phone: teamMembers.phone,
        email: teamMembers.email,
        specialization: teamMembers.specialization,
        photoData: teamMembers.photoData,
        photoMime: teamMembers.photoMime,
        shortBio: teamMembers.shortBio,
        qualification: teamMembers.qualification,
        experience: teamMembers.experience,
        expertise: teamMembers.expertise,
        responsibilities: teamMembers.responsibilities,
        detailedBio: teamMembers.detailedBio,
        sortOrder: teamMembers.sortOrder,
        updatedAt: teamMembers.updatedAt
      }).from(teamMembers).where(and4(eq6(teamMembers.id, id), eq6(teamMembers.active, true))).limit(1);
      if (rows.length === 0) {
        res.status(404).json({ error: "Team member not found." });
        return;
      }
      res.json({ member: rows[0] });
    } catch (err) {
      console.error("Public team member error:", err);
      res.status(500).json({ error: "Could not load team member profile." });
    }
  });
  app.post("/api/public/lookup", async (req, res) => {
    if (isGuestLookupRateLimited(req)) {
      res.status(429).json({ error: "Too many lookup attempts. Please wait a minute and try again." });
      return;
    }
    try {
      const b = req.body;
      const ref = String(b.referenceId || "").trim().toUpperCase();
      const contact = String(b.contact || "").trim();
      if (!ref || !contact || ref.length < 4 || contact.length < 6) {
        res.status(400).json({ error: "Both Reference ID and registered mobile number or email are required." });
        return;
      }
      const reqRows = await db.select().from(surveyRequests).where(eq6(surveyRequests.referenceId, ref)).limit(1);
      let matchedRequest = reqRows[0] || null;
      let matchedProject = null;
      if (!matchedRequest) {
        const projRows = await db.select().from(surveyProjects).where(eq6(surveyProjects.code, ref)).limit(1);
        if (projRows.length > 0) {
          matchedProject = projRows[0];
          if (matchedProject.requestId) {
            const linked = await db.select().from(surveyRequests).where(eq6(surveyRequests.id, matchedProject.requestId)).limit(1);
            matchedRequest = linked[0] || null;
          }
        }
      }
      const contactOk = matchedRequest ? matchesGuestContact(matchedRequest.phone, matchedRequest.email, contact) : matchedProject ? matchesGuestContact(null, matchedProject.clientEmail, contact) : false;
      if (!contactOk) {
        res.status(404).json({
          error: "No matching survey record found for that Reference ID and contact details."
        });
        return;
      }
      if (!matchedProject && matchedRequest) {
        const projs = await db.select().from(surveyProjects).where(
          matchedRequest.convertedProjectCode ? or(
            eq6(surveyProjects.requestId, matchedRequest.id),
            eq6(surveyProjects.code, matchedRequest.convertedProjectCode)
          ) : eq6(surveyProjects.requestId, matchedRequest.id)
        ).limit(1);
        matchedProject = projs[0] || null;
      }
      let milestones = [];
      let updates = [];
      let layers = [];
      let docs = [];
      let scheds = [];
      if (matchedProject) {
        const docFilter = matchedRequest ? and4(
          or(
            eq6(documents.projectId, matchedProject.id),
            eq6(documents.uploadedByUid, `guest:${matchedRequest.referenceId}`)
          ),
          eq6(documents.clientVisible, true)
        ) : and4(eq6(documents.projectId, matchedProject.id), eq6(documents.clientVisible, true));
        const [ms, upd, lyr, docRows, sch] = await Promise.all([
          db.select().from(projectMilestones).where(eq6(projectMilestones.projectId, matchedProject.id)).orderBy(projectMilestones.stepOrder),
          db.select().from(fieldUpdates).where(and4(eq6(fieldUpdates.projectId, matchedProject.id), eq6(fieldUpdates.clientVisible, true))).orderBy(desc3(fieldUpdates.createdAt)),
          db.select().from(gisLayers).where(and4(eq6(gisLayers.projectId, matchedProject.id), eq6(gisLayers.verified, true))).orderBy(desc3(gisLayers.createdAt)),
          db.select({
            id: documents.id,
            fileName: documents.fileName,
            folder: documents.folder,
            mimeType: documents.mimeType,
            sizeBytes: documents.sizeBytes,
            version: documents.version,
            verified: documents.verified,
            summary: documents.summary,
            createdAt: documents.createdAt
          }).from(documents).where(docFilter).orderBy(desc3(documents.createdAt)),
          db.select().from(surveySchedules).where(eq6(surveySchedules.projectId, matchedProject.id)).orderBy(desc3(surveySchedules.visitDate))
        ]);
        milestones = ms;
        updates = upd;
        layers = lyr;
        docs = docRows;
        scheds = sch;
      } else if (matchedRequest) {
        docs = await db.select({
          id: documents.id,
          fileName: documents.fileName,
          folder: documents.folder,
          mimeType: documents.mimeType,
          sizeBytes: documents.sizeBytes,
          version: documents.version,
          verified: documents.verified,
          summary: documents.summary,
          createdAt: documents.createdAt
        }).from(documents).where(
          and4(
            eq6(documents.uploadedByUid, `guest:${matchedRequest.referenceId}`),
            eq6(documents.clientVisible, true)
          )
        ).orderBy(desc3(documents.createdAt));
      }
      const quoteConds = [
        matchedRequest ? eq6(quotations.requestId, matchedRequest.id) : null,
        matchedProject ? eq6(quotations.projectId, matchedProject.id) : null
      ].filter((c) => Boolean(c));
      const rawQuotes = quoteConds.length > 0 ? await db.select().from(quotations).where(quoteConds.length === 1 ? quoteConds[0] : or(...quoteConds)).orderBy(desc3(quotations.createdAt)) : [];
      const visibleQuotes = rawQuotes.filter((q) => q.status !== "draft");
      res.json({
        verified: true,
        request: matchedRequest ? {
          id: matchedRequest.id,
          referenceId: matchedRequest.referenceId,
          clientName: matchedRequest.clientName,
          surveyType: matchedRequest.surveyType,
          location: matchedRequest.location,
          lat: matchedRequest.lat,
          lng: matchedRequest.lng,
          areaValue: matchedRequest.areaValue,
          areaUnit: matchedRequest.areaUnit,
          preferredDate: matchedRequest.preferredDate,
          urgency: matchedRequest.urgency,
          status: matchedRequest.status,
          convertedProjectCode: matchedRequest.convertedProjectCode,
          createdAt: matchedRequest.createdAt
        } : null,
        project: matchedProject ? {
          id: matchedProject.id,
          code: matchedProject.code,
          title: matchedProject.title,
          surveyType: matchedProject.surveyType,
          location: matchedProject.location,
          lat: matchedProject.lat,
          lng: matchedProject.lng,
          areaText: matchedProject.areaText,
          status: matchedProject.status,
          progressPct: matchedProject.progressPct,
          assignedSurveyorName: matchedProject.assignedSurveyorName,
          assignedEquipment: matchedProject.assignedEquipment,
          scheduledDate: matchedProject.scheduledDate,
          summary: matchedProject.summary
        } : null,
        milestones,
        updates,
        gisLayers: layers,
        documents: docs,
        schedules: scheds,
        quotations: visibleQuotes
      });
    } catch (err) {
      console.error("Public guest lookup error:", err);
      res.status(500).json({ error: "Could not look up request status." });
    }
  });
  app.post("/api/public/quotations/:quoteNumber/respond", async (req, res) => {
    if (isGuestLookupRateLimited(req)) {
      res.status(429).json({ error: "Too many requests. Please wait a minute." });
      return;
    }
    try {
      const quoteNumber = String(req.params.quoteNumber || "").trim();
      const b = req.body;
      const contact = String(b.contact || "").trim();
      const action = b.action && ["approved", "rejected", "revision_requested"].includes(b.action) ? b.action : null;
      if (!quoteNumber || !contact || !action) {
        res.status(400).json({ error: "Quotation number, registered contact, and valid action are required." });
        return;
      }
      const rows = await db.select().from(quotations).where(eq6(quotations.quoteNumber, quoteNumber)).limit(1);
      if (rows.length === 0) {
        res.status(404).json({ error: "Quotation not found." });
        return;
      }
      const q = rows[0];
      let verifiedOwner = false;
      if (q.requestId) {
        const reqRows = await db.select().from(surveyRequests).where(eq6(surveyRequests.id, q.requestId)).limit(1);
        if (reqRows[0]) verifiedOwner = matchesGuestContact(reqRows[0].phone, reqRows[0].email, contact);
      }
      if (!verifiedOwner && q.clientUserId) {
        const uRows = await db.select().from(users).where(eq6(users.id, q.clientUserId)).limit(1);
        if (uRows[0]) verifiedOwner = matchesGuestContact(uRows[0].phone, uRows[0].email, contact);
      }
      if (!verifiedOwner) {
        res.status(403).json({ error: "Contact verification failed for this quotation." });
        return;
      }
      if (!q.humanVerified && action === "approved") {
        res.status(400).json({ error: "Quotation must be verified by S.R. Associates before approval." });
        return;
      }
      await db.transaction(async (tx) => {
        await tx.update(quotations).set({ status: action, updatedAt: /* @__PURE__ */ new Date() }).where(eq6(quotations.id, q.id));
        if (action === "revision_requested") {
          const prevRevs = await tx.select().from(quotationRevisions).where(eq6(quotationRevisions.quotationId, q.id));
          await tx.insert(quotationRevisions).values({
            quotationId: q.id,
            versionNumber: prevRevs.length + 1,
            previousTotal: q.totalAmount,
            newTotal: q.totalAmount,
            reason: (b.comment || "Guest client requested revision").slice(0, 600),
            createdByUid: `guest:${contact.slice(0, 40)}`
          });
        } else {
          await tx.insert(quotationApprovals).values({
            quotationId: q.id,
            action,
            actorUid: `guest:${contact.slice(0, 40)}`,
            actorName: q.clientName,
            comment: (b.comment || "").slice(0, 600) || null
          });
        }
      });
      emitRealtimeEvent("quotation:updated", { id: q.id, status: action });
      res.json({ ok: true, status: action });
    } catch (err) {
      console.error("Guest quote response error:", err);
      res.status(500).json({ error: "Could not update quotation response." });
    }
  });
  app.post("/api/public/documents/upload", async (req, res) => {
    if (isGuestLookupRateLimited(req)) {
      res.status(429).json({ error: "Too many uploads. Please wait a minute." });
      return;
    }
    try {
      const b = req.body;
      const ref = String(b.referenceId || "").trim().toUpperCase();
      const contact = String(b.contact || "").trim();
      const fileName = String(b.fileName || "").trim().slice(0, 180);
      const mimeType = String(b.mimeType || "application/octet-stream").trim().slice(0, 120);
      if (!ref || !contact || !fileName) {
        res.status(400).json({ error: "Reference ID, registered contact, and fileName are required." });
        return;
      }
      const reqRows = await db.select().from(surveyRequests).where(eq6(surveyRequests.referenceId, ref)).limit(1);
      const sr = reqRows[0];
      if (!sr || !matchesGuestContact(sr.phone, sr.email, contact)) {
        res.status(403).json({ error: "Reference ID and contact verification failed." });
        return;
      }
      const projRows = await db.select().from(surveyProjects).where(eq6(surveyProjects.requestId, sr.id)).limit(1);
      const contentData = typeof b.contentData === "string" && b.contentData.length <= 18e5 ? b.contentData : null;
      const inserted = await db.transaction(async (tx) => {
        const rows = await tx.insert(documents).values({
          projectId: projRows[0]?.id ?? null,
          clientUserId: sr.userId,
          uploadedByUid: `guest:${sr.referenceId}`,
          uploadedByName: sr.clientName,
          title: fileName,
          fileName,
          folder: (b.folder || "land_records").slice(0, 40),
          mimeType,
          sizeBytes: Number(b.sizeBytes) || (contentData ? contentData.length : 0),
          version: 1,
          clientVisible: true,
          verified: false,
          summary: `Uploaded by guest for request ${sr.referenceId}`,
          storageType: contentData ? "db_inline" : "metadata_only",
          contentData
        }).returning();
        await tx.insert(documentVersions).values({
          documentId: rows[0].id,
          versionNumber: 1,
          fileName,
          sizeBytes: rows[0].sizeBytes,
          uploadedByName: sr.clientName,
          contentData
        });
        return rows[0];
      });
      emitRealtimeEvent("document:uploaded", { id: inserted.id, fileName: inserted.fileName });
      res.status(201).json({
        document: {
          id: inserted.id,
          fileName: inserted.fileName,
          folder: inserted.folder,
          mimeType: inserted.mimeType,
          sizeBytes: inserted.sizeBytes,
          version: inserted.version,
          verified: inserted.verified
        }
      });
    } catch (err) {
      console.error("Guest doc upload error:", err);
      res.status(500).json({ error: "Could not attach document." });
    }
  });
  app.get("/api/survey-requests", requireSession, async (req, res) => {
    try {
      const isPriv = PRIVILEGED_ROLES.has(req.sqlUser.role);
      const rows = isPriv ? await db.select().from(surveyRequests).orderBy(desc3(surveyRequests.createdAt)).limit(120) : await db.select().from(surveyRequests).where(eq6(surveyRequests.userId, req.sqlUser.id)).orderBy(desc3(surveyRequests.createdAt)).limit(80);
      res.json({ requests: rows });
    } catch (err) {
      console.error("List survey requests error:", err);
      res.status(500).json({ error: "Could not load survey requests." });
    }
  });
  app.get("/api/survey-requests/:id", requireSession, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid request ID." });
      return;
    }
    const rows = await db.select().from(surveyRequests).where(eq6(surveyRequests.id, id)).limit(1);
    if (rows.length === 0) {
      res.status(404).json({ error: "Survey request not found." });
      return;
    }
    if (rows[0].userId !== req.sqlUser.id && !PRIVILEGED_ROLES.has(req.sqlUser.role)) {
      res.status(403).json({ error: "Forbidden." });
      return;
    }
    res.json({ request: rows[0] });
  });
  app.post("/api/survey-requests", requireSession, async (req, res) => {
    try {
      const b = req.body;
      const clientName = String(b.clientName || req.sqlUser.displayName || "Client").trim().slice(0, 120);
      const phone = String(b.phone || req.sqlUser.phone || "").trim().slice(0, 30);
      const surveyType = String(b.surveyType || "").trim().slice(0, 120);
      const location = String(b.location || "").trim().slice(0, 240);
      if (!clientName || !phone || !surveyType || !location) {
        res.status(400).json({ error: "Client name, mobile number, survey type, and site location are required." });
        return;
      }
      const referenceId = typeof b.referenceId === "string" && b.referenceId.trim() ? b.referenceId.trim().slice(0, 40) : `SR-REQ-${Date.now().toString().slice(-6)}-${crypto4.randomBytes(1).toString("hex").toUpperCase()}`;
      const inserted = await db.insert(surveyRequests).values({
        referenceId,
        userId: req.sqlUser.id,
        clientName,
        phone,
        email: typeof b.email === "string" ? b.email.trim().slice(0, 160) : req.sqlUser.email,
        surveyType,
        location,
        lat: typeof b.lat === "number" && Number.isFinite(b.lat) ? b.lat : null,
        lng: typeof b.lng === "number" && Number.isFinite(b.lng) ? b.lng : null,
        areaValue: typeof b.areaValue === "string" ? b.areaValue.trim().slice(0, 40) : null,
        areaUnit: typeof b.areaUnit === "string" ? b.areaUnit.trim().slice(0, 30) : null,
        preferredDate: typeof b.preferredDate === "string" ? b.preferredDate.trim().slice(0, 40) : null,
        urgency: ["normal", "priority", "urgent"].includes(String(b.urgency)) ? String(b.urgency) : "normal",
        propertyDesc: typeof b.propertyDesc === "string" ? b.propertyDesc.trim().slice(0, 800) : null,
        requiredWork: typeof b.requiredWork === "string" ? b.requiredWork.trim().slice(0, 800) : null,
        notes: typeof b.notes === "string" ? b.notes.trim().slice(0, 2e3) : null,
        status: "pending",
        isDemo: Boolean(b.isDemo)
      }).returning();
      const created = inserted[0];
      await createNotificationAndPush({
        recipientUid: req.sqlUser.uid,
        dedupeKey: `req_created_${created.id}`,
        type: "request",
        title: "Survey Request Received",
        message: `Reference ${referenceId} (${surveyType} \u2014 ${location}) is logged.`,
        link: "/portal"
      });
      emitRealtimeEvent(
        "request:created",
        { id: created.id, referenceId, surveyType, location, clientName },
        { privilegedOnly: true }
      );
      await db.insert(auditLogs).values({
        actorUid: req.sqlUser.uid,
        actorEmail: req.sqlUser.email,
        action: "CREATE_SURVEY_REQUEST",
        entityType: "survey_requests",
        entityId: referenceId,
        details: `${surveyType} at ${location}`
      });
      res.status(201).json({ request: created });
    } catch (err) {
      console.error("Create request error:", err);
      res.status(500).json({ error: "Could not save survey request." });
    }
  });
  app.patch("/api/survey-requests/:id", requireRole(PRIVILEGED_ROLES), async (req, res) => {
    const id = Number(req.params.id);
    const b = req.body;
    const allowed = /* @__PURE__ */ new Set(["pending", "reviewed", "approved", "converted", "rejected"]);
    if (!Number.isFinite(id) || !b.status || !allowed.has(b.status)) {
      res.status(400).json({ error: "Valid request ID and status are required." });
      return;
    }
    const updated = await db.update(surveyRequests).set({
      status: b.status,
      ...b.notes ? { notes: b.notes.slice(0, 2e3) } : {},
      updatedAt: /* @__PURE__ */ new Date()
    }).where(eq6(surveyRequests.id, id)).returning();
    if (updated.length === 0) {
      res.status(404).json({ error: "Survey request not found." });
      return;
    }
    const owner = await db.select().from(users).where(eq6(users.id, updated[0].userId)).limit(1);
    if (owner.length > 0) {
      await createNotificationAndPush({
        recipientUid: owner[0].uid,
        dedupeKey: `req_status_${id}_${b.status}_${Date.now()}`,
        type: "request",
        title: `Survey Request ${b.status.toUpperCase()}`,
        message: `Your request ${updated[0].referenceId} is now "${b.status}".`,
        link: "/portal"
      });
    }
    await db.insert(adminActionLogs).values({
      adminUid: req.sqlUser.uid,
      adminEmail: req.sqlUser.email,
      action: "UPDATE_REQUEST_STATUS",
      targetType: "survey_requests",
      targetId: String(id),
      payloadSummary: `status=${b.status}`
    });
    emitRealtimeEvent("request:updated", { id, status: b.status });
    res.json({ request: updated[0] });
  });
  app.post("/api/survey-requests/:id/convert", requireRole(PRIVILEGED_ROLES), async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid request ID." });
      return;
    }
    try {
      const result = await db.transaction(async (tx) => {
        const rows = await tx.select().from(surveyRequests).where(eq6(surveyRequests.id, id)).limit(1);
        if (rows.length === 0) throw new Error("NOT_FOUND");
        const r = rows[0];
        const code = `SRA-${Date.now().toString().slice(-4)}-${crypto4.randomBytes(1).toString("hex").toUpperCase()}`;
        const insertedProj = await tx.insert(surveyProjects).values({
          code,
          title: `${r.surveyType} \u2014 ${r.location}`.slice(0, 160),
          requestId: r.id,
          clientUserId: r.userId,
          clientName: r.clientName,
          clientEmail: r.email,
          surveyType: r.surveyType,
          location: r.location,
          lat: r.lat,
          lng: r.lng,
          areaText: r.areaValue ? `${r.areaValue} ${r.areaUnit || ""}`.trim() : null,
          status: "intake",
          progressPct: 12,
          assignedEquipment: "Trimble GPS R12i / Leica Total Station 16",
          scheduledDate: r.preferredDate,
          summary: r.notes || r.requiredWork || null,
          isDemo: r.isDemo
        }).returning();
        const proj = insertedProj[0];
        await tx.update(surveyRequests).set({ status: "converted", convertedProjectCode: code, updatedAt: /* @__PURE__ */ new Date() }).where(eq6(surveyRequests.id, r.id));
        await tx.insert(projectMilestones).values(
          WORKFLOW_MILESTONES.map((m, idx) => ({
            projectId: proj.id,
            stepOrder: m.stepOrder,
            slug: m.slug,
            title: m.title,
            status: idx === 0 ? "completed" : idx === 1 ? "in_progress" : "pending",
            completedAt: idx === 0 ? /* @__PURE__ */ new Date() : null,
            updatedByUid: req.sqlUser.uid
          }))
        );
        await tx.insert(projectStatusHistory).values({
          projectId: proj.id,
          fromStatus: null,
          toStatus: "intake",
          progressPct: 12,
          changedByUid: req.sqlUser.uid,
          changedByName: req.sqlUser.displayName || req.sqlUser.email,
          note: `Converted from ${r.referenceId}`
        });
        return { proj, userId: r.userId };
      });
      const owner = await db.select().from(users).where(eq6(users.id, result.userId)).limit(1);
      if (owner.length > 0) {
        await createNotificationAndPush({
          recipientUid: owner[0].uid,
          dedupeKey: `proj_created_${result.proj.id}`,
          type: "project",
          title: `Project Created: ${result.proj.code}`,
          message: `Your survey request has been converted into an active project (${result.proj.title}).`,
          link: "/portal"
        });
      }
      emitRealtimeEvent("project:created", { id: result.proj.id, code: result.proj.code });
      res.status(201).json({ project: result.proj });
    } catch (err) {
      if (err instanceof Error && err.message === "NOT_FOUND") {
        res.status(404).json({ error: "Survey request not found." });
        return;
      }
      console.error("Convert request error:", err);
      res.status(500).json({ error: "Could not convert survey request." });
    }
  });
  app.get("/api/quotations", requireSession, async (req, res) => {
    const isPriv = PRIVILEGED_ROLES.has(req.sqlUser.role);
    const list = isPriv ? await db.select().from(quotations).orderBy(desc3(quotations.createdAt)).limit(120) : await db.select().from(quotations).where(eq6(quotations.clientUserId, req.sqlUser.id)).orderBy(desc3(quotations.createdAt)).limit(80);
    res.json({ quotations: list });
  });
  app.get("/api/quotations/:id", requireSession, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid quotation ID." });
      return;
    }
    const rows = await db.select().from(quotations).where(eq6(quotations.id, id)).limit(1);
    if (rows.length === 0) {
      res.status(404).json({ error: "Quotation not found." });
      return;
    }
    if (rows[0].clientUserId !== req.sqlUser.id && !PRIVILEGED_ROLES.has(req.sqlUser.role)) {
      res.status(403).json({ error: "Forbidden." });
      return;
    }
    const [items, revisions, approvals] = await Promise.all([
      db.select().from(quotationItems).where(eq6(quotationItems.quotationId, id)),
      db.select().from(quotationRevisions).where(eq6(quotationRevisions.quotationId, id)).orderBy(desc3(quotationRevisions.createdAt)),
      db.select().from(quotationApprovals).where(eq6(quotationApprovals.quotationId, id)).orderBy(desc3(quotationApprovals.createdAt))
    ]);
    res.json({ quotation: rows[0], items, revisions, approvals });
  });
  app.post("/api/quotations", requireRole(PRIVILEGED_ROLES), async (req, res) => {
    try {
      const b = req.body;
      if (!b.clientUserId || !b.surveyType) {
        res.status(400).json({ error: "clientUserId and surveyType are required." });
        return;
      }
      const items = Array.isArray(b.items) ? b.items : [];
      const computedSub = items.length > 0 ? items.reduce((s, it) => s + (Number(it.quantity) || 1) * (Number(it.unitPrice) || 0), 0) : Number(b.subtotal) || 0;
      const tax = Number(b.taxAmount) || 0;
      const discount = Number(b.discountAmount) || 0;
      const total = Math.max(0, computedSub + tax - discount);
      const quoteNumber = `SR-Q-${Date.now().toString().slice(-5)}-${crypto4.randomBytes(1).toString("hex").toUpperCase()}`;
      const created = await db.transaction(async (tx) => {
        const inserted = await tx.insert(quotations).values({
          quoteNumber,
          clientUserId: b.clientUserId,
          clientName: (b.clientName || "Client").slice(0, 120),
          projectId: b.projectId ?? null,
          requestId: b.requestId ?? null,
          projectCode: b.projectCode ?? null,
          surveyType: b.surveyType.slice(0, 120),
          location: (b.location || "").slice(0, 240) || null,
          areaText: (b.areaText || "").slice(0, 80) || null,
          subtotal: computedSub,
          taxAmount: tax,
          discountAmount: discount,
          totalAmount: total,
          currency: "INR",
          workDescription: (b.workDescription || "").slice(0, 2e3) || null,
          termsText: (b.termsText || "50% advance before field visit, 50% on CAD/PDF drawing delivery.").slice(0, 1200),
          validUntil: b.validUntil || null,
          status: b.status || "draft",
          humanVerified: Boolean(b.humanVerified),
          verifiedBy: b.humanVerified ? req.sqlUser.displayName || req.sqlUser.email : null,
          notes: (b.notes || "").slice(0, 1200) || null
        }).returning();
        const q = inserted[0];
        if (items.length > 0) {
          await tx.insert(quotationItems).values(
            items.map((it) => ({
              quotationId: q.id,
              description: String(it.description || "").slice(0, 200),
              quantity: Number(it.quantity) || 1,
              unit: String(it.unit || "job").slice(0, 30),
              unitPrice: Number(it.unitPrice) || 0,
              lineTotal: (Number(it.quantity) || 1) * (Number(it.unitPrice) || 0)
            }))
          );
        }
        return q;
      });
      if (created.status === "sent" && created.humanVerified && created.clientUserId) {
        const owner = await db.select().from(users).where(eq6(users.id, created.clientUserId)).limit(1);
        if (owner.length > 0) {
          await createNotificationAndPush({
            recipientUid: owner[0].uid,
            dedupeKey: `quo_sent_${created.id}`,
            type: "quotation",
            title: `Verified Quotation Ready (${created.quoteNumber})`,
            message: `INR ${Number(created.totalAmount || 0).toLocaleString("en-IN")} \u2014 ready for review & approval.`,
            link: "/portal"
          });
        }
      }
      emitRealtimeEvent("quotation:created", { id: created.id, quoteNumber: created.quoteNumber });
      res.status(201).json({ quotation: created });
    } catch (err) {
      console.error("Create quotation error:", err);
      res.status(500).json({ error: "Could not create quotation." });
    }
  });
  app.patch("/api/quotations/:id", requireRole(PRIVILEGED_ROLES), async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid quotation ID." });
      return;
    }
    const b = req.body;
    const existing = await db.select().from(quotations).where(eq6(quotations.id, id)).limit(1);
    if (existing.length === 0) {
      res.status(404).json({ error: "Quotation not found." });
      return;
    }
    const subtotal = typeof b.subtotal === "number" ? b.subtotal : existing[0].subtotal;
    const taxAmount = typeof b.taxAmount === "number" ? b.taxAmount : existing[0].taxAmount;
    const discountAmount = typeof b.discountAmount === "number" ? b.discountAmount : existing[0].discountAmount;
    const totalAmount = Math.max(0, subtotal + taxAmount - discountAmount);
    const updated = await db.update(quotations).set({
      ...typeof b.status === "string" ? { status: b.status } : {},
      ...typeof b.humanVerified === "boolean" ? {
        humanVerified: b.humanVerified,
        verifiedBy: b.humanVerified ? req.sqlUser.displayName || req.sqlUser.email : null
      } : {},
      ...typeof b.workDescription === "string" ? { workDescription: b.workDescription.slice(0, 2e3) } : {},
      ...typeof b.notes === "string" ? { notes: b.notes.slice(0, 1200) } : {},
      subtotal,
      taxAmount,
      discountAmount,
      totalAmount,
      updatedAt: /* @__PURE__ */ new Date()
    }).where(eq6(quotations.id, id)).returning();
    if (b.status === "sent" && updated[0].clientUserId) {
      const owner = await db.select().from(users).where(eq6(users.id, updated[0].clientUserId)).limit(1);
      if (owner.length > 0) {
        await createNotificationAndPush({
          recipientUid: owner[0].uid,
          dedupeKey: `quo_sent_${id}_${Date.now()}`,
          type: "quotation",
          title: `Quotation ${updated[0].quoteNumber} Sent`,
          message: `Verified quotation of INR ${Number(totalAmount).toLocaleString("en-IN")} is ready in your portal.`,
          link: "/portal"
        });
      }
    }
    emitRealtimeEvent("quotation:updated", { id, status: updated[0].status });
    res.json({ quotation: updated[0] });
  });
  app.post("/api/quotations/:id/approve", requireSession, async (req, res) => {
    const id = Number(req.params.id);
    const b = req.body;
    const action = b.action && ["approved", "rejected", "revision_requested"].includes(b.action) ? b.action : "approved";
    const rows = await db.select().from(quotations).where(eq6(quotations.id, id)).limit(1);
    if (rows.length === 0) {
      res.status(404).json({ error: "Quotation not found." });
      return;
    }
    const q = rows[0];
    if (q.clientUserId !== req.sqlUser.id && !PRIVILEGED_ROLES.has(req.sqlUser.role)) {
      res.status(403).json({ error: "Forbidden." });
      return;
    }
    if (!q.humanVerified && action === "approved") {
      res.status(400).json({ error: "Quotation must be human-verified by S.R. Associates before final client approval." });
      return;
    }
    await db.transaction(async (tx) => {
      await tx.update(quotations).set({ status: action, updatedAt: /* @__PURE__ */ new Date() }).where(eq6(quotations.id, id));
      await tx.insert(quotationApprovals).values({
        quotationId: id,
        action,
        actorUid: req.sqlUser.uid,
        actorName: req.sqlUser.displayName || req.sqlUser.email,
        comment: (b.comment || "").slice(0, 600) || null
      });
    });
    emitRealtimeEvent("quotation:updated", { id, status: action });
    res.json({ ok: true, status: action });
  });
  app.post("/api/quotations/:id/revision", requireSession, async (req, res) => {
    const id = Number(req.params.id);
    const b = req.body;
    const rows = await db.select().from(quotations).where(eq6(quotations.id, id)).limit(1);
    if (rows.length === 0) {
      res.status(404).json({ error: "Quotation not found." });
      return;
    }
    if (rows[0].clientUserId !== req.sqlUser.id && !PRIVILEGED_ROLES.has(req.sqlUser.role)) {
      res.status(403).json({ error: "Forbidden." });
      return;
    }
    const reason = (b.reason || "Revision requested").slice(0, 600);
    const prevRevs = await db.select().from(quotationRevisions).where(eq6(quotationRevisions.quotationId, id));
    const revNum = prevRevs.length + 1;
    await db.transaction(async (tx) => {
      await tx.insert(quotationRevisions).values({
        quotationId: id,
        versionNumber: revNum,
        previousTotal: rows[0].totalAmount,
        newTotal: typeof b.newTotal === "number" ? b.newTotal : rows[0].totalAmount,
        reason,
        createdByUid: req.sqlUser.uid
      });
      await tx.update(quotations).set({
        status: PRIVILEGED_ROLES.has(req.sqlUser.role) ? "sent" : "revision_requested",
        ...typeof b.newTotal === "number" ? { totalAmount: b.newTotal } : {},
        updatedAt: /* @__PURE__ */ new Date()
      }).where(eq6(quotations.id, id));
    });
    emitRealtimeEvent("quotation:updated", { id, revision: revNum });
    res.json({ ok: true, versionNumber: revNum });
  });
  app.get("/api/projects", requireSession, async (req, res) => {
    const isPriv = PRIVILEGED_ROLES.has(req.sqlUser.role);
    const rows = isPriv ? await db.select().from(surveyProjects).orderBy(desc3(surveyProjects.createdAt)).limit(120) : await db.select().from(surveyProjects).where(eq6(surveyProjects.clientUserId, req.sqlUser.id)).orderBy(desc3(surveyProjects.createdAt)).limit(80);
    res.json({ projects: rows });
  });
  app.get("/api/projects/:id", requireSession, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid project ID." });
      return;
    }
    const rows = await db.select().from(surveyProjects).where(eq6(surveyProjects.id, id)).limit(1);
    if (rows.length === 0) {
      res.status(404).json({ error: "Project not found." });
      return;
    }
    const isPriv = PRIVILEGED_ROLES.has(req.sqlUser.role);
    if (rows[0].clientUserId !== req.sqlUser.id && !isPriv) {
      res.status(403).json({ error: "Forbidden." });
      return;
    }
    const [milestones, updates, docs, layers, reports, observations, history] = await Promise.all([
      db.select().from(projectMilestones).where(eq6(projectMilestones.projectId, id)).orderBy(projectMilestones.stepOrder),
      isPriv ? db.select().from(fieldUpdates).where(eq6(fieldUpdates.projectId, id)).orderBy(desc3(fieldUpdates.createdAt)) : db.select().from(fieldUpdates).where(and4(eq6(fieldUpdates.projectId, id), eq6(fieldUpdates.clientVisible, true))).orderBy(desc3(fieldUpdates.createdAt)),
      isPriv ? db.select().from(documents).where(eq6(documents.projectId, id)).orderBy(desc3(documents.createdAt)) : db.select().from(documents).where(and4(eq6(documents.projectId, id), eq6(documents.clientVisible, true))).orderBy(desc3(documents.createdAt)),
      db.select().from(gisLayers).where(eq6(gisLayers.projectId, id)).orderBy(desc3(gisLayers.createdAt)),
      db.select().from(surveyReports).where(eq6(surveyReports.projectId, id)).orderBy(desc3(surveyReports.createdAt)),
      db.select().from(surveyObservations).where(eq6(surveyObservations.projectId, id)).orderBy(desc3(surveyObservations.recordedAt)),
      db.select().from(projectStatusHistory).where(eq6(projectStatusHistory.projectId, id)).orderBy(desc3(projectStatusHistory.createdAt))
    ]);
    res.json({
      project: rows[0],
      milestones,
      updates,
      documents: docs.map((d) => ({ ...d, contentData: d.contentData ? "[PRESENT]" : null })),
      gisLayers,
      reports,
      observations,
      history
    });
  });
  app.post("/api/projects", requireRole(PRIVILEGED_ROLES), async (req, res) => {
    const b = req.body;
    const title = String(b.title || "").trim().slice(0, 160);
    const location = String(b.location || "").trim().slice(0, 240);
    const surveyType = String(b.surveyType || "Boundary & Land Measurement").trim().slice(0, 120);
    if (!title || !location) {
      res.status(400).json({ error: "Project title and location are required." });
      return;
    }
    const code = `SRA-${Date.now().toString().slice(-4)}-${crypto4.randomBytes(1).toString("hex").toUpperCase()}`;
    const created = await db.transaction(async (tx) => {
      const inserted = await tx.insert(surveyProjects).values({
        code,
        title,
        clientUserId: typeof b.clientUserId === "number" ? b.clientUserId : null,
        clientName: String(b.clientName || "Client").slice(0, 120),
        surveyType,
        location,
        lat: typeof b.lat === "number" ? b.lat : null,
        lng: typeof b.lng === "number" ? b.lng : null,
        areaText: typeof b.areaText === "string" ? b.areaText.slice(0, 80) : null,
        status: "intake",
        progressPct: 12,
        assignedSurveyorName: typeof b.assignedSurveyorName === "string" ? b.assignedSurveyorName : null,
        assignedEquipment: typeof b.assignedEquipment === "string" ? b.assignedEquipment : "Trimble GPS R12i",
        scheduledDate: typeof b.scheduledDate === "string" ? b.scheduledDate : null,
        summary: typeof b.summary === "string" ? b.summary.slice(0, 1500) : null
      }).returning();
      await tx.insert(projectMilestones).values(
        WORKFLOW_MILESTONES.map((m, i) => ({
          projectId: inserted[0].id,
          stepOrder: m.stepOrder,
          slug: m.slug,
          title: m.title,
          status: i === 0 ? "completed" : "pending",
          updatedByUid: req.sqlUser.uid
        }))
      );
      return inserted[0];
    });
    emitRealtimeEvent("project:created", { id: created.id, code: created.code });
    res.status(201).json({ project: created });
  });
  app.patch("/api/projects/:id", requireRole(PRIVILEGED_ROLES), async (req, res) => {
    const id = Number(req.params.id);
    const b = req.body;
    const existing = await db.select().from(surveyProjects).where(eq6(surveyProjects.id, id)).limit(1);
    if (existing.length === 0) {
      res.status(404).json({ error: "Project not found." });
      return;
    }
    const updated = await db.update(surveyProjects).set({
      ...typeof b.status === "string" ? { status: b.status } : {},
      ...typeof b.progressPct === "number" ? { progressPct: Math.max(0, Math.min(100, b.progressPct)) } : {},
      ...typeof b.assignedSurveyorName === "string" ? { assignedSurveyorName: b.assignedSurveyorName } : {},
      ...typeof b.assignedEquipment === "string" ? { assignedEquipment: b.assignedEquipment } : {},
      ...typeof b.scheduledDate === "string" ? { scheduledDate: b.scheduledDate } : {},
      ...typeof b.summary === "string" ? { summary: b.summary.slice(0, 1500) } : {},
      updatedAt: /* @__PURE__ */ new Date()
    }).where(eq6(surveyProjects.id, id)).returning();
    if (typeof b.status === "string" && b.status !== existing[0].status) {
      await db.insert(projectStatusHistory).values({
        projectId: id,
        fromStatus: existing[0].status,
        toStatus: b.status,
        progressPct: updated[0].progressPct,
        changedByUid: req.sqlUser.uid,
        changedByName: req.sqlUser.displayName || req.sqlUser.email,
        note: typeof b.note === "string" ? b.note.slice(0, 400) : null
      });
      if (updated[0].clientUserId) {
        const owner = await db.select().from(users).where(eq6(users.id, updated[0].clientUserId)).limit(1);
        if (owner.length > 0) {
          await createNotificationAndPush({
            recipientUid: owner[0].uid,
            dedupeKey: `proj_st_${id}_${b.status}_${Date.now()}`,
            type: "project",
            title: `Project ${updated[0].code}: ${b.status.replace("_", " ")}`,
            message: `Progress updated to ${updated[0].progressPct}%.`,
            link: "/portal"
          });
        }
      }
    }
    emitRealtimeEvent("project:updated", { id, status: updated[0].status, progressPct: updated[0].progressPct });
    res.json({ project: updated[0] });
  });
  app.post("/api/projects/:id/assign", requireRole(PRIVILEGED_ROLES), async (req, res) => {
    const id = Number(req.params.id);
    const b = req.body;
    const updated = await db.update(surveyProjects).set({
      ...b.surveyorName ? { assignedSurveyorName: b.surveyorName.slice(0, 120) } : {},
      ...b.equipmentName ? { assignedEquipment: b.equipmentName.slice(0, 180) } : {},
      ...b.scheduledDate ? { scheduledDate: b.scheduledDate.slice(0, 40) } : {},
      updatedAt: /* @__PURE__ */ new Date()
    }).where(eq6(surveyProjects.id, id)).returning();
    if (updated.length === 0) {
      res.status(404).json({ error: "Project not found." });
      return;
    }
    emitRealtimeEvent("project:updated", { id, assignedSurveyorName: updated[0].assignedSurveyorName });
    res.json({ project: updated[0] });
  });
  app.patch("/api/projects/:id/milestones", requireRole(PRIVILEGED_ROLES), async (req, res) => {
    const id = Number(req.params.id);
    const b = req.body;
    if (!b.milestoneId || !["pending", "in_progress", "completed", "skipped"].includes(String(b.status))) {
      res.status(400).json({ error: "milestoneId and valid status are required." });
      return;
    }
    await db.update(projectMilestones).set({
      status: b.status,
      ...b.notes !== void 0 ? { notes: b.notes.slice(0, 500) } : {},
      completedAt: b.status === "completed" ? /* @__PURE__ */ new Date() : null,
      updatedByUid: req.sqlUser.uid
    }).where(and4(eq6(projectMilestones.id, b.milestoneId), eq6(projectMilestones.projectId, id)));
    const allMs = await db.select().from(projectMilestones).where(eq6(projectMilestones.projectId, id)).orderBy(projectMilestones.stepOrder);
    const completedCount = allMs.filter((m) => m.status === "completed").length;
    const progressPct = allMs.length > 0 ? Math.round(completedCount / allMs.length * 100) : 0;
    await db.update(surveyProjects).set({ progressPct, updatedAt: /* @__PURE__ */ new Date() }).where(eq6(surveyProjects.id, id));
    emitRealtimeEvent("project:milestone", { projectId: id, progressPct });
    res.json({ milestones: allMs, progressPct });
  });
  app.post("/api/projects/:id/updates", requireRole(PRIVILEGED_ROLES), async (req, res) => {
    const id = Number(req.params.id);
    const b = req.body;
    if (!b.note?.trim()) {
      res.status(400).json({ error: "Update note is required." });
      return;
    }
    const inserted = await db.insert(fieldUpdates).values({
      projectId: id,
      authorUid: req.sqlUser.uid,
      authorName: req.sqlUser.displayName || req.sqlUser.email,
      stage: (b.stage || "FIELD UPDATE").slice(0, 60),
      note: b.note.trim().slice(0, 1500),
      coordinatesNote: b.coordinatesNote ? b.coordinatesNote.slice(0, 240) : null,
      clientVisible: b.clientVisible !== false
    }).returning();
    const proj = await db.select().from(surveyProjects).where(eq6(surveyProjects.id, id)).limit(1);
    if (b.clientVisible !== false && proj[0]?.clientUserId) {
      const owner = await db.select().from(users).where(eq6(users.id, proj[0].clientUserId)).limit(1);
      if (owner.length > 0) {
        await createNotificationAndPush({
          recipientUid: owner[0].uid,
          dedupeKey: `proj_upd_${inserted[0].id}`,
          type: "project",
          title: `Field Update: ${proj[0].code}`,
          message: b.note.trim().slice(0, 200),
          link: "/portal"
        });
      }
    }
    emitRealtimeEvent("project:update", { projectId: id, update: inserted[0] });
    res.status(201).json({ update: inserted[0] });
  });
  app.post("/api/projects/:id/observations", requireRole(PRIVILEGED_ROLES), async (req, res) => {
    const id = Number(req.params.id);
    const b = req.body;
    if (!b.stationName || !b.instrumentName) {
      res.status(400).json({ error: "stationName and instrumentName are required." });
      return;
    }
    const inserted = await db.insert(surveyObservations).values({
      projectId: id,
      stationName: String(b.stationName).slice(0, 60),
      instrumentName: String(b.instrumentName).slice(0, 100),
      easting: typeof b.easting === "number" ? b.easting : null,
      northing: typeof b.northing === "number" ? b.northing : null,
      elevationRl: typeof b.elevationRl === "number" ? b.elevationRl : null,
      lat: typeof b.lat === "number" ? b.lat : null,
      lng: typeof b.lng === "number" ? b.lng : null,
      bsReading: typeof b.bsReading === "number" ? b.bsReading : null,
      fsReading: typeof b.fsReading === "number" ? b.fsReading : null,
      remarks: typeof b.remarks === "string" ? b.remarks.slice(0, 400) : null,
      recordedBy: req.sqlUser.displayName || req.sqlUser.email
    }).returning();
    res.status(201).json({ observation: inserted[0] });
  });
  app.get("/api/schedules", requireSession, async (req, res) => {
    const isPriv = PRIVILEGED_ROLES.has(req.sqlUser.role);
    const list = isPriv ? await db.select().from(surveySchedules).orderBy(desc3(surveySchedules.visitDate)).limit(120) : await db.select().from(surveySchedules).where(eq6(surveySchedules.clientUserId, req.sqlUser.id)).orderBy(desc3(surveySchedules.visitDate)).limit(60);
    res.json({ schedules: list });
  });
  app.get("/api/admin/schedules", requireRole(PRIVILEGED_ROLES), async (_req, res) => {
    const list = await db.select().from(surveySchedules).orderBy(desc3(surveySchedules.visitDate)).limit(150);
    res.json({ schedules: list });
  });
  app.post("/api/admin/schedules/check", requireRole(PRIVILEGED_ROLES), async (req, res) => {
    const b = req.body;
    if (!b.visitDate || !b.timeSlot) {
      res.status(400).json({ error: "visitDate and timeSlot are required." });
      return;
    }
    const sameDay = await db.select().from(surveySchedules).where(and4(eq6(surveySchedules.visitDate, b.visitDate), inArray2(surveySchedules.status, ["scheduled", "confirmed", "rescheduled"])));
    const conflicts = sameDay.filter((s) => {
      if (b.excludeId && s.id === b.excludeId) return false;
      if (s.timeSlot !== b.timeSlot) return false;
      const surveyorConflict = b.surveyorName && s.surveyorName && s.surveyorName.toLowerCase() === b.surveyorName.toLowerCase();
      const equipConflict = b.equipmentName && s.equipmentName && s.equipmentName.toLowerCase() === b.equipmentName.toLowerCase();
      return Boolean(surveyorConflict || equipConflict);
    });
    res.json({ available: conflicts.length === 0, conflicts });
  });
  app.post("/api/admin/schedules", requireRole(PRIVILEGED_ROLES), async (req, res) => {
    const b = req.body;
    if (!b.title || !b.visitDate || !b.timeSlot) {
      res.status(400).json({ error: "title, visitDate, and timeSlot are required." });
      return;
    }
    if (!b.allowConflict) {
      const sameDay = await db.select().from(surveySchedules).where(and4(eq6(surveySchedules.visitDate, b.visitDate), inArray2(surveySchedules.status, ["scheduled", "confirmed"])));
      const clash = sameDay.find(
        (s) => s.timeSlot === b.timeSlot && (b.surveyorName && s.surveyorName?.toLowerCase() === b.surveyorName.toLowerCase() || b.equipmentName && s.equipmentName?.toLowerCase() === b.equipmentName.toLowerCase())
      );
      if (clash) {
        res.status(409).json({
          error: `Scheduling conflict detected with "${clash.title}" (${clash.surveyorName || ""} / ${clash.equipmentName || ""}).`,
          conflict: clash
        });
        return;
      }
    }
    const inserted = await db.insert(surveySchedules).values({
      title: b.title.slice(0, 160),
      clientUserId: b.clientUserId ?? null,
      projectId: b.projectId ?? null,
      visitDate: b.visitDate.slice(0, 40),
      timeSlot: b.timeSlot.slice(0, 60),
      location: (b.location || "Daund, Pune").slice(0, 240),
      surveyorName: b.surveyorName ? b.surveyorName.slice(0, 120) : null,
      equipmentName: b.equipmentName ? b.equipmentName.slice(0, 120) : null,
      notes: b.notes ? b.notes.slice(0, 500) : null,
      status: "scheduled"
    }).returning();
    if (inserted[0].clientUserId) {
      const owner = await db.select().from(users).where(eq6(users.id, inserted[0].clientUserId)).limit(1);
      if (owner.length > 0) {
        await createNotificationAndPush({
          recipientUid: owner[0].uid,
          dedupeKey: `sch_cr_${inserted[0].id}`,
          type: "schedule",
          title: "Site Visit Scheduled",
          message: `${inserted[0].title} on ${inserted[0].visitDate} (${inserted[0].timeSlot})`,
          link: "/portal"
        });
      }
    }
    emitRealtimeEvent("schedule:created", { id: inserted[0].id, visitDate: inserted[0].visitDate });
    res.status(201).json({ schedule: inserted[0] });
  });
  app.patch("/api/admin/schedules/:id", requireRole(PRIVILEGED_ROLES), async (req, res) => {
    const id = Number(req.params.id);
    const b = req.body;
    const updated = await db.update(surveySchedules).set({
      ...b.status ? { status: b.status } : {},
      ...b.visitDate ? { visitDate: b.visitDate } : {},
      ...b.timeSlot ? { timeSlot: b.timeSlot } : {},
      ...b.surveyorName ? { surveyorName: b.surveyorName } : {},
      ...b.equipmentName ? { equipmentName: b.equipmentName } : {},
      updatedAt: /* @__PURE__ */ new Date()
    }).where(eq6(surveySchedules.id, id)).returning();
    if (updated.length === 0) {
      res.status(404).json({ error: "Schedule not found." });
      return;
    }
    emitRealtimeEvent("schedule:updated", { id, status: updated[0].status });
    res.json({ schedule: updated[0] });
  });
  app.get("/api/admin/equipment", requireRole(PRIVILEGED_ROLES), async (_req, res) => {
    const [items, assignments] = await Promise.all([
      db.select().from(surveyEquipment).orderBy(surveyEquipment.id),
      db.select().from(equipmentAssignments).orderBy(desc3(equipmentAssignments.createdAt)).limit(50)
    ]);
    res.json({ equipment: items, assignments });
  });
  app.post("/api/admin/equipment", requireRole(PRIVILEGED_ROLES), async (req, res) => {
    const b = req.body;
    if (b.id) {
      const updated = await db.update(surveyEquipment).set({
        ...b.name ? { name: b.name } : {},
        ...b.model ? { model: b.model } : {},
        ...b.category ? { category: b.category } : {},
        ...b.status ? { status: b.status } : {},
        ...b.lastCalibration !== void 0 ? { lastCalibration: b.lastCalibration } : {},
        ...b.nextCalibration !== void 0 ? { nextCalibration: b.nextCalibration } : {},
        ...b.notes !== void 0 ? { notes: b.notes } : {},
        updatedAt: /* @__PURE__ */ new Date()
      }).where(eq6(surveyEquipment.id, b.id)).returning();
      invalidateSurveyGptCache();
      res.json({ item: updated[0] });
      return;
    }
    if (!b.name || !b.model) {
      res.status(400).json({ error: "Equipment name and model are required." });
      return;
    }
    const code = b.code || `EQ-${Date.now().toString().slice(-5)}`;
    const inserted = await db.insert(surveyEquipment).values({
      code,
      name: b.name.slice(0, 120),
      model: b.model.slice(0, 120),
      category: b.category || "total_station",
      serialNumber: b.serialNumber || null,
      status: b.status || "available",
      lastCalibration: b.lastCalibration || null,
      nextCalibration: b.nextCalibration || null,
      notes: b.notes || null
    }).returning();
    invalidateSurveyGptCache();
    res.status(201).json({ item: inserted[0] });
  });
  app.post("/api/admin/equipment/assign", requireRole(PRIVILEGED_ROLES), async (req, res) => {
    const b = req.body;
    if (!b.equipmentId) {
      res.status(400).json({ error: "equipmentId is required." });
      return;
    }
    const inserted = await db.insert(equipmentAssignments).values({
      equipmentId: b.equipmentId,
      projectId: b.projectId ?? null,
      assignedToMemberId: b.assignedToMemberId ?? null,
      assignedDate: b.assignedDate || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
      status: "assigned",
      notes: b.notes || null
    }).returning();
    await db.update(surveyEquipment).set({ status: "in_field", updatedAt: /* @__PURE__ */ new Date() }).where(eq6(surveyEquipment.id, b.equipmentId));
    res.status(201).json({ assignment: inserted[0] });
  });
  const sanitizeTeamPhoto = (photoData, photoMime) => {
    if (photoData === null || photoData === "") {
      return { ok: true, data: null, mime: null };
    }
    if (!photoData) {
      return { ok: true, data: null, mime: null };
    }
    const allowedMimes = /* @__PURE__ */ new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
    let mime = (photoMime || "").toLowerCase();
    let payload = photoData.trim();
    const dataUrlMatch = payload.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/i);
    if (dataUrlMatch) {
      mime = dataUrlMatch[1].toLowerCase() === "image/jpg" ? "image/jpeg" : dataUrlMatch[1].toLowerCase();
      payload = `data:${mime};base64,${dataUrlMatch[2].replace(/\s+/g, "")}`;
    } else if (/^\/(?:images|assets)\//.test(payload)) {
      return { ok: true, data: payload.slice(0, 500), mime: mime || "image/jpeg" };
    } else {
      return { ok: false, error: "Photo must be a valid JPG, PNG, or WebP image." };
    }
    if (!allowedMimes.has(mime)) {
      return { ok: false, error: "Only JPG, PNG, and WebP photos are supported." };
    }
    if (payload.length > 36e5) {
      return { ok: false, error: "Photo exceeds maximum allowed size (2.5 MB)." };
    }
    return { ok: true, data: payload, mime };
  };
  app.get("/api/admin/team", requireRole(PRIVILEGED_ROLES), async (_req, res) => {
    const rows = await db.select().from(teamMembers).orderBy(teamMembers.sortOrder, teamMembers.id);
    res.json({ team: rows });
  });
  app.post("/api/admin/team", requireRole(PRIVILEGED_ROLES), async (req, res) => {
    try {
      const b = req.body;
      if (b.id) {
        const patch = { updatedAt: /* @__PURE__ */ new Date() };
        if (b.name !== void 0 && b.name.trim()) patch.name = b.name.trim().slice(0, 120);
        if (b.roleTitle !== void 0 && b.roleTitle.trim()) patch.roleTitle = b.roleTitle.trim().slice(0, 100);
        if (b.phone !== void 0) patch.phone = b.phone.trim().slice(0, 30);
        if (b.email !== void 0) patch.email = b.email ? b.email.trim().slice(0, 160) : null;
        if (b.specialization !== void 0) patch.specialization = b.specialization ? b.specialization.trim().slice(0, 240) : null;
        if (b.shortBio !== void 0) patch.shortBio = String(b.shortBio).slice(0, 400);
        if (b.qualification !== void 0) patch.qualification = String(b.qualification).slice(0, 300);
        if (b.experience !== void 0) patch.experience = String(b.experience).slice(0, 300);
        if (b.expertise !== void 0) patch.expertise = String(b.expertise).slice(0, 1e3);
        if (b.responsibilities !== void 0) patch.responsibilities = String(b.responsibilities).slice(0, 1500);
        if (b.detailedBio !== void 0) patch.detailedBio = String(b.detailedBio).slice(0, 3e3);
        if (typeof b.sortOrder === "number" && Number.isFinite(b.sortOrder)) patch.sortOrder = Math.round(b.sortOrder);
        if (typeof b.active === "boolean") patch.active = b.active;
        if (b.removePhoto) {
          patch.photoData = null;
          patch.photoMime = null;
        } else if (b.photoData !== void 0) {
          const checked = sanitizeTeamPhoto(b.photoData, b.photoMime);
          if (!checked.ok) {
            res.status(400).json({ error: checked.error });
            return;
          }
          patch.photoData = checked.data;
          patch.photoMime = checked.mime;
        }
        const updated = await db.update(teamMembers).set(patch).where(eq6(teamMembers.id, Number(b.id))).returning();
        if (updated.length === 0) {
          res.status(404).json({ error: "Team member not found." });
          return;
        }
        invalidateSurveyGptCache();
        res.json({ member: updated[0], message: "Updated Successfully" });
        return;
      }
      if (!b.name || !b.name.trim()) {
        res.status(400).json({ error: "Team member name is required." });
        return;
      }
      let photoData = null;
      let photoMime = null;
      if (b.photoData) {
        const checked = sanitizeTeamPhoto(b.photoData, b.photoMime);
        if (!checked.ok) {
          res.status(400).json({ error: checked.error });
          return;
        }
        photoData = checked.data;
        photoMime = checked.mime;
      }
      const inserted = await db.insert(teamMembers).values({
        name: b.name.trim().slice(0, 120),
        roleTitle: (b.roleTitle || "Field Surveyor").trim().slice(0, 100),
        phone: (b.phone || "").trim().slice(0, 30),
        email: b.email ? b.email.trim().slice(0, 160) : null,
        specialization: b.specialization ? b.specialization.trim().slice(0, 240) : null,
        photoData,
        photoMime,
        shortBio: String(b.shortBio || "").slice(0, 400),
        qualification: String(b.qualification || "").slice(0, 300),
        experience: String(b.experience || "").slice(0, 300),
        expertise: String(b.expertise || "").slice(0, 1e3),
        responsibilities: String(b.responsibilities || "").slice(0, 1500),
        detailedBio: String(b.detailedBio || "").slice(0, 3e3),
        sortOrder: typeof b.sortOrder === "number" && Number.isFinite(b.sortOrder) ? Math.round(b.sortOrder) : 0,
        active: typeof b.active === "boolean" ? b.active : true
      }).returning();
      invalidateSurveyGptCache();
      res.status(201).json({ member: inserted[0], message: "Updated Successfully" });
    } catch (err) {
      console.error("Admin team save error:", err);
      res.status(500).json({ error: "Failed to save team member." });
    }
  });
  app.patch("/api/admin/team/:id", requireRole(PRIVILEGED_ROLES), async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isFinite(id) || id <= 0) {
        res.status(400).json({ error: "Invalid team member ID." });
        return;
      }
      const b = req.body;
      const patch = { updatedAt: /* @__PURE__ */ new Date() };
      if (b.name !== void 0 && b.name.trim()) patch.name = b.name.trim().slice(0, 120);
      if (b.roleTitle !== void 0 && b.roleTitle.trim()) patch.roleTitle = b.roleTitle.trim().slice(0, 100);
      if (b.phone !== void 0) patch.phone = b.phone.trim().slice(0, 30);
      if (b.email !== void 0) patch.email = b.email ? b.email.trim().slice(0, 160) : null;
      if (b.specialization !== void 0) patch.specialization = b.specialization ? b.specialization.trim().slice(0, 240) : null;
      if (b.shortBio !== void 0) patch.shortBio = String(b.shortBio).slice(0, 400);
      if (b.qualification !== void 0) patch.qualification = String(b.qualification).slice(0, 300);
      if (b.experience !== void 0) patch.experience = String(b.experience).slice(0, 300);
      if (b.expertise !== void 0) patch.expertise = String(b.expertise).slice(0, 1e3);
      if (b.responsibilities !== void 0) patch.responsibilities = String(b.responsibilities).slice(0, 1500);
      if (b.detailedBio !== void 0) patch.detailedBio = String(b.detailedBio).slice(0, 3e3);
      if (typeof b.sortOrder === "number" && Number.isFinite(b.sortOrder)) patch.sortOrder = Math.round(b.sortOrder);
      if (typeof b.active === "boolean") patch.active = b.active;
      if (b.removePhoto) {
        patch.photoData = null;
        patch.photoMime = null;
      } else if (b.photoData !== void 0) {
        const checked = sanitizeTeamPhoto(b.photoData, b.photoMime);
        if (!checked.ok) {
          res.status(400).json({ error: checked.error });
          return;
        }
        patch.photoData = checked.data;
        patch.photoMime = checked.mime;
      }
      const updated = await db.update(teamMembers).set(patch).where(eq6(teamMembers.id, id)).returning();
      if (updated.length === 0) {
        res.status(404).json({ error: "Team member not found." });
        return;
      }
      invalidateSurveyGptCache();
      res.json({ member: updated[0], message: "Updated Successfully" });
    } catch (err) {
      console.error("Admin team patch error:", err);
      res.status(500).json({ error: "Failed to update team member." });
    }
  });
  app.delete("/api/admin/team/:id", requireRole(PRIVILEGED_ROLES), async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isFinite(id) || id <= 0) {
        res.status(400).json({ error: "Invalid team member ID." });
        return;
      }
      const deleted = await db.delete(teamMembers).where(eq6(teamMembers.id, id)).returning({ id: teamMembers.id });
      if (deleted.length === 0) {
        res.status(404).json({ error: "Team member not found." });
        return;
      }
      invalidateSurveyGptCache();
      res.json({ ok: true, id, message: "Updated Successfully" });
    } catch (err) {
      console.error("Admin team delete error:", err);
      res.status(500).json({ error: "Failed to delete team member." });
    }
  });
  app.get("/api/projects/:id/map", requireSession, async (req, res) => {
    const id = Number(req.params.id);
    const proj = await db.select().from(surveyProjects).where(eq6(surveyProjects.id, id)).limit(1);
    if (proj.length === 0) {
      res.status(404).json({ error: "Project not found." });
      return;
    }
    if (proj[0].clientUserId !== req.sqlUser.id && !PRIVILEGED_ROLES.has(req.sqlUser.role)) {
      res.status(403).json({ error: "Forbidden." });
      return;
    }
    const [layers, coords] = await Promise.all([
      db.select().from(gisLayers).where(eq6(gisLayers.projectId, id)).orderBy(desc3(gisLayers.createdAt)),
      db.select().from(siteCoordinates).where(eq6(siteCoordinates.projectId, id))
    ]);
    res.json({ project: proj[0], layers, coordinates: coords });
  });
  app.get("/api/gis/layers", requireSession, async (req, res) => {
    const isPriv = PRIVILEGED_ROLES.has(req.sqlUser.role);
    const layers = isPriv ? await db.select().from(gisLayers).orderBy(desc3(gisLayers.createdAt)).limit(80) : await db.select().from(gisLayers).where(eq6(gisLayers.clientUserId, req.sqlUser.id)).orderBy(desc3(gisLayers.createdAt)).limit(50);
    res.json({ layers });
  });
  app.post("/api/gis/upload", requireSession, async (req, res) => {
    const b = req.body;
    if (!b.name || typeof b.centerLat !== "number" || typeof b.centerLng !== "number") {
      res.status(400).json({ error: "Layer name and valid center coordinates are required." });
      return;
    }
    const isPriv = PRIVILEGED_ROLES.has(req.sqlUser.role);
    const inserted = await db.insert(gisLayers).values({
      projectId: b.projectId ?? null,
      clientUserId: req.sqlUser.id,
      name: b.name.slice(0, 160),
      sourceFormat: (b.sourceFormat || "geojson").slice(0, 30),
      verified: isPriv,
      centerLat: b.centerLat,
      centerLng: b.centerLng,
      featureCount: Number(b.featureCount) || 0,
      geojsonData: b.geojsonData ? b.geojsonData.slice(0, 35e4) : null,
      equipmentUsed: b.equipmentUsed ? b.equipmentUsed.slice(0, 120) : null,
      uploadedByName: req.sqlUser.displayName || req.sqlUser.email
    }).returning();
    emitRealtimeEvent("gis:uploaded", { id: inserted[0].id, projectId: b.projectId });
    res.status(201).json({ layer: inserted[0] });
  });
  app.patch("/api/gis/layers/:id", requireRole(PRIVILEGED_ROLES), async (req, res) => {
    const id = Number(req.params.id);
    const b = req.body;
    const updated = await db.update(gisLayers).set({ verified: Boolean(b.verified) }).where(eq6(gisLayers.id, id)).returning();
    if (updated.length === 0) {
      res.status(404).json({ error: "GIS layer not found." });
      return;
    }
    emitRealtimeEvent("gis:verified", { id, verified: updated[0].verified });
    res.json({ layer: updated[0] });
  });
  app.get("/api/documents", requireSession, async (req, res) => {
    const isPriv = PRIVILEGED_ROLES.has(req.sqlUser.role);
    const list = isPriv ? await db.select().from(documents).orderBy(desc3(documents.createdAt)).limit(120) : await db.select().from(documents).where(or(eq6(documents.clientUserId, req.sqlUser.id), eq6(documents.uploadedByUid, req.sqlUser.uid))).orderBy(desc3(documents.createdAt)).limit(80);
    res.json({
      documents: list.map((d) => ({ ...d, hasContent: Boolean(d.contentData), contentData: void 0 }))
    });
  });
  app.get("/api/projects/:id/documents", requireSession, async (req, res) => {
    const id = Number(req.params.id);
    const proj = await db.select().from(surveyProjects).where(eq6(surveyProjects.id, id)).limit(1);
    if (proj.length === 0) {
      res.status(404).json({ error: "Project not found." });
      return;
    }
    const isPriv = PRIVILEGED_ROLES.has(req.sqlUser.role);
    if (proj[0].clientUserId !== req.sqlUser.id && !isPriv) {
      res.status(403).json({ error: "Forbidden." });
      return;
    }
    const list = isPriv ? await db.select().from(documents).where(eq6(documents.projectId, id)).orderBy(desc3(documents.createdAt)) : await db.select().from(documents).where(and4(eq6(documents.projectId, id), eq6(documents.clientVisible, true))).orderBy(desc3(documents.createdAt));
    res.json({
      documents: list.map((d) => ({ ...d, hasContent: Boolean(d.contentData), contentData: void 0 }))
    });
  });
  app.post("/api/documents/upload", requireSession, async (req, res) => {
    try {
      const b = req.body;
      const fileName = String(b.fileName || "").trim().slice(0, 180);
      const mimeType = String(b.mimeType || "application/octet-stream").trim().slice(0, 120);
      if (!fileName) {
        res.status(400).json({ error: "fileName is required." });
        return;
      }
      const contentData = typeof b.contentData === "string" && b.contentData.length <= 18e5 ? b.contentData : null;
      const isPriv = PRIVILEGED_ROLES.has(req.sqlUser.role);
      const inserted = await db.transaction(async (tx) => {
        const rows = await tx.insert(documents).values({
          projectId: b.projectId ?? null,
          clientUserId: req.sqlUser.id,
          uploadedByUid: req.sqlUser.uid,
          uploadedByName: req.sqlUser.displayName || req.sqlUser.email,
          title: (b.title || fileName).slice(0, 180),
          fileName,
          folder: (b.folder || "land_records").slice(0, 40),
          mimeType,
          sizeBytes: Number(b.sizeBytes) || (contentData ? contentData.length : 0),
          version: 1,
          clientVisible: b.clientVisible !== false,
          verified: isPriv,
          summary: b.summary ? b.summary.slice(0, 800) : null,
          storageType: contentData ? "db_inline" : "metadata_only",
          contentData
        }).returning();
        await tx.insert(documentVersions).values({
          documentId: rows[0].id,
          versionNumber: 1,
          fileName,
          sizeBytes: rows[0].sizeBytes,
          uploadedByName: rows[0].uploadedByName,
          contentData
        });
        return rows[0];
      });
      emitRealtimeEvent("document:uploaded", { id: inserted.id, fileName: inserted.fileName });
      res.status(201).json({
        document: { ...inserted, hasContent: Boolean(inserted.contentData), contentData: void 0 }
      });
    } catch (err) {
      console.error("Upload doc error:", err);
      res.status(500).json({ error: "Could not save document." });
    }
  });
  app.get("/api/documents/:id", requireSession, async (req, res) => {
    const id = Number(req.params.id);
    const rows = await db.select().from(documents).where(eq6(documents.id, id)).limit(1);
    if (rows.length === 0) {
      res.status(404).json({ error: "Document not found." });
      return;
    }
    const d = rows[0];
    if (d.clientUserId !== req.sqlUser.id && d.uploadedByUid !== req.sqlUser.uid && !PRIVILEGED_ROLES.has(req.sqlUser.role)) {
      res.status(403).json({ error: "Forbidden." });
      return;
    }
    res.json({ document: d });
  });
  app.get("/api/documents/:id/download", requireSession, async (req, res) => {
    const id = Number(req.params.id);
    const rows = await db.select().from(documents).where(eq6(documents.id, id)).limit(1);
    if (rows.length === 0) {
      res.status(404).json({ error: "Document not found." });
      return;
    }
    const d = rows[0];
    if (d.clientUserId !== req.sqlUser.id && d.uploadedByUid !== req.sqlUser.uid && !PRIVILEGED_ROLES.has(req.sqlUser.role)) {
      res.status(403).json({ error: "Forbidden." });
      return;
    }
    if (!d.contentData) {
      res.status(404).json({ error: "No binary content stored for this metadata-only record." });
      return;
    }
    res.setHeader("Content-Disposition", `attachment; filename="${d.fileName.replace(/["\\]/g, "_")}"`);
    if (d.contentData.startsWith("data:")) {
      const comma = d.contentData.indexOf(",");
      const b64 = comma >= 0 ? d.contentData.slice(comma + 1) : d.contentData;
      res.setHeader("Content-Type", d.mimeType || "application/octet-stream");
      res.send(Buffer.from(b64, "base64"));
      return;
    }
    res.setHeader("Content-Type", d.mimeType || "text/plain; charset=utf-8");
    res.send(d.contentData);
  });
  app.patch("/api/documents/:id", requireRole(PRIVILEGED_ROLES), async (req, res) => {
    const id = Number(req.params.id);
    const b = req.body;
    const updated = await db.update(documents).set({
      ...typeof b.verified === "boolean" ? { verified: b.verified } : {},
      ...typeof b.clientVisible === "boolean" ? { clientVisible: b.clientVisible } : {},
      updatedAt: /* @__PURE__ */ new Date()
    }).where(eq6(documents.id, id)).returning();
    if (updated.length === 0) {
      res.status(404).json({ error: "Document not found." });
      return;
    }
    res.json({ document: { ...updated[0], contentData: void 0 } });
  });
  app.delete("/api/documents/:id", requireSession, async (req, res) => {
    const id = Number(req.params.id);
    const rows = await db.select().from(documents).where(eq6(documents.id, id)).limit(1);
    if (rows.length === 0) {
      res.status(404).json({ error: "Document not found." });
      return;
    }
    if (rows[0].uploadedByUid !== req.sqlUser.uid && !PRIVILEGED_ROLES.has(req.sqlUser.role)) {
      res.status(403).json({ error: "Forbidden." });
      return;
    }
    await db.delete(documents).where(eq6(documents.id, id));
    res.json({ ok: true });
  });
  app.get("/api/notifications", requireSession, async (req, res) => {
    const list = await db.select().from(notifications).where(eq6(notifications.recipientUid, req.sqlUser.uid)).orderBy(desc3(notifications.createdAt)).limit(50);
    res.json({ notifications: list });
  });
  app.post("/api/notifications/:id/read", requireSession, async (req, res) => {
    const id = Number(req.params.id);
    await db.update(notifications).set({ read: true }).where(and4(eq6(notifications.id, id), eq6(notifications.recipientUid, req.sqlUser.uid)));
    res.json({ ok: true });
  });
  app.post("/api/notifications/read-all", requireSession, async (req, res) => {
    await db.update(notifications).set({ read: true }).where(eq6(notifications.recipientUid, req.sqlUser.uid));
    res.json({ ok: true });
  });
  app.delete("/api/notifications/:id", requireSession, async (req, res) => {
    const id = Number(req.params.id);
    await db.delete(notifications).where(and4(eq6(notifications.id, id), eq6(notifications.recipientUid, req.sqlUser.uid)));
    res.json({ ok: true });
  });
  app.get("/api/push/public-key", (_req, res) => {
    res.json({
      configured: isWebPushConfigured(),
      publicKey: getVapidPublicKey() || null
    });
  });
  app.post("/api/push/subscribe", requireSession, async (req, res) => {
    const b = req.body;
    if (!b.endpoint || !b.keys?.p256dh || !b.keys?.auth) {
      res.status(400).json({ error: "Valid Web Push subscription payload is required." });
      return;
    }
    await db.insert(pushSubscriptions).values({
      userId: req.sqlUser.id,
      endpoint: b.endpoint,
      p256dh: b.keys.p256dh,
      authKey: b.keys.auth,
      userAgent: String(req.headers["user-agent"] || "").slice(0, 200)
    }).onConflictDoUpdate({
      target: pushSubscriptions.endpoint,
      set: {
        userId: req.sqlUser.id,
        p256dh: b.keys.p256dh,
        authKey: b.keys.auth
      }
    });
    res.status(201).json({ ok: true, pushConfigured: isWebPushConfigured() });
  });
  app.post("/api/push/unsubscribe", requireSession, async (req, res) => {
    const endpoint = String(req.body?.endpoint || "");
    if (endpoint) {
      await db.delete(pushSubscriptions).where(and4(eq6(pushSubscriptions.endpoint, endpoint), eq6(pushSubscriptions.userId, req.sqlUser.id)));
    }
    res.json({ ok: true });
  });
  app.get("/api/admin/users", requireRole(PRIVILEGED_ROLES), async (_req, res) => {
    const list = await db.select({
      id: users.id,
      uid: users.uid,
      email: users.email,
      displayName: users.displayName,
      phone: users.phone,
      role: users.role,
      authProvider: users.authProvider,
      emailVerified: users.emailVerified,
      isActive: users.isActive,
      lastLoginAt: users.lastLoginAt,
      createdAt: users.createdAt
    }).from(users).orderBy(desc3(users.createdAt)).limit(150);
    res.json({ users: list });
  });
  app.patch("/api/admin/users/:id/role", requireRole(ADMIN_ROLES), async (req, res) => {
    const id = Number(req.params.id);
    const b = req.body;
    const allowedRoles = /* @__PURE__ */ new Set(["client", "surveyor", "staff", "project_manager", "admin", "super_admin"]);
    if (b.role && !allowedRoles.has(b.role)) {
      res.status(400).json({ error: "Invalid role." });
      return;
    }
    if (b.role === "super_admin" && req.sqlUser.role !== "super_admin") {
      res.status(403).json({ error: "Only Super Admin can assign super_admin role." });
      return;
    }
    const updated = await db.update(users).set({
      ...b.role ? { role: b.role } : {},
      ...typeof b.isActive === "boolean" ? { isActive: b.isActive } : {},
      updatedAt: /* @__PURE__ */ new Date()
    }).where(eq6(users.id, id)).returning();
    if (updated.length === 0) {
      res.status(404).json({ error: "User not found." });
      return;
    }
    await db.insert(adminActionLogs).values({
      adminUid: req.sqlUser.uid,
      adminEmail: req.sqlUser.email,
      action: "UPDATE_USER_ROLE",
      targetType: "users",
      targetId: String(id),
      payloadSummary: JSON.stringify(b)
    });
    res.json({ user: updated[0] });
  });
  app.patch("/api/admin/company", requireRole(ADMIN_ROLES), async (req, res) => {
    const b = req.body;
    const updated = await db.insert(companySettings).values({
      key: "global",
      companyName: String(b.companyName || "S.R. Associates").slice(0, 120),
      tagline: String(b.tagline || "From Field to Drawing").slice(0, 160),
      ownerName: String(b.ownerName || "Amir Mulani").slice(0, 100),
      phone: String(b.phone || "+91 99757 65600").slice(0, 40),
      email: String(b.email || "srassociatesdaund@gmail.com").slice(0, 160),
      directEmail: typeof b.directEmail === "string" ? b.directEmail.slice(0, 160) : "amirmulani82@gmail.com",
      address: String(b.address || "Ganesh Peth, Pune, Maharashtra, 411002").slice(0, 300),
      serviceArea: typeof b.serviceArea === "string" ? b.serviceArea.slice(0, 240) : null,
      workingHours: String(b.workingHours || "Mon-Sun 9:00 AM - 6:00 PM").slice(0, 160),
      disclaimer: String(b.disclaimer || "").slice(0, 800),
      updatedByUid: req.sqlUser.uid
    }).onConflictDoUpdate({
      target: companySettings.key,
      set: {
        companyName: String(b.companyName || "S.R. Associates").slice(0, 120),
        tagline: String(b.tagline || "From Field to Drawing").slice(0, 160),
        ownerName: String(b.ownerName || "Amir Mulani").slice(0, 100),
        phone: String(b.phone || "+91 99757 65600").slice(0, 40),
        email: String(b.email || "srassociatesdaund@gmail.com").slice(0, 160),
        address: String(b.address || "Ganesh Peth, Pune, Maharashtra, 411002").slice(0, 300),
        workingHours: String(b.workingHours || "Mon-Sun 9:00 AM - 6:00 PM").slice(0, 160),
        disclaimer: String(b.disclaimer || "").slice(0, 800),
        updatedByUid: req.sqlUser.uid,
        updatedAt: /* @__PURE__ */ new Date()
      }
    }).returning();
    invalidateSurveyGptCache();
    res.json({ company: updated[0] });
  });
  app.post("/api/admin/services", requireRole(ADMIN_ROLES), async (req, res) => {
    const b = req.body;
    if (b.id) {
      const updated = await db.update(surveyServices).set({
        ...b.title ? { title: b.title } : {},
        ...b.category ? { category: b.category } : {},
        ...b.shortDesc ? { shortDesc: b.shortDesc } : {},
        ...b.defaultEquipment ? { defaultEquipment: b.defaultEquipment } : {},
        ...typeof b.active === "boolean" ? { active: b.active } : {},
        updatedAt: /* @__PURE__ */ new Date()
      }).where(eq6(surveyServices.id, b.id)).returning();
      invalidateSurveyGptCache();
      res.json({ service: updated[0] });
      return;
    }
    if (!b.title || !b.shortDesc) {
      res.status(400).json({ error: "title and shortDesc are required." });
      return;
    }
    const slug = (b.slug || b.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")).slice(0, 60);
    const inserted = await db.insert(surveyServices).values({
      slug,
      title: b.title.slice(0, 120),
      category: (b.category || "Land Surveying").slice(0, 80),
      shortDesc: b.shortDesc.slice(0, 500),
      deliverablesText: b.deliverablesText || null,
      whoNeedsIt: b.whoNeedsIt || null,
      defaultEquipment: b.defaultEquipment || "Total Station / GNSS-RTK"
    }).returning();
    invalidateSurveyGptCache();
    res.status(201).json({ service: inserted[0] });
  });
  app.post("/api/admin/pricing", requireRole(ADMIN_ROLES), async (req, res) => {
    const b = req.body;
    if (!b.serviceName) {
      res.status(400).json({ error: "serviceName is required." });
      return;
    }
    const saved = await db.insert(servicePricing).values({
      serviceName: b.serviceName.slice(0, 120),
      unitLabel: (b.unitLabel || "per plot").slice(0, 60),
      basePriceInr: Number(b.basePriceInr) || 0,
      ratePerUnitInr: Number(b.ratePerUnitInr) || 0,
      taxPct: Number(b.taxPct) || 18,
      notes: b.notes || null
    }).onConflictDoUpdate({
      target: servicePricing.serviceName,
      set: {
        unitLabel: (b.unitLabel || "per plot").slice(0, 60),
        basePriceInr: Number(b.basePriceInr) || 0,
        ratePerUnitInr: Number(b.ratePerUnitInr) || 0,
        taxPct: Number(b.taxPct) || 18,
        notes: b.notes || null,
        updatedAt: /* @__PURE__ */ new Date()
      }
    }).returning();
    invalidateSurveyGptCache();
    res.json({ pricing: saved[0] });
  });
  app.patch("/api/admin/business-hours", requireRole(ADMIN_ROLES), async (req, res) => {
    const b = req.body;
    if (typeof b.dayOfWeek !== "number") {
      res.status(400).json({ error: "dayOfWeek is required." });
      return;
    }
    const updated = await db.update(businessHours).set({
      ...b.openTime ? { openTime: b.openTime } : {},
      ...b.closeTime ? { closeTime: b.closeTime } : {},
      ...typeof b.isClosed === "boolean" ? { isClosed: b.isClosed } : {}
    }).where(eq6(businessHours.dayOfWeek, b.dayOfWeek)).returning();
    invalidateSurveyGptCache();
    res.json({ day: updated[0] });
  });
  app.get("/api/admin/ai-knowledge", requireRole(PRIVILEGED_ROLES), async (_req, res) => {
    const [sources, usage] = await Promise.all([
      db.select().from(aiKnowledgeSources).orderBy(desc3(aiKnowledgeSources.updatedAt)),
      db.select().from(aiUsageLogs).orderBy(desc3(aiUsageLogs.createdAt)).limit(60)
    ]);
    res.json({ sources, usage });
  });
  app.post("/api/admin/ai-knowledge", requireRole(PRIVILEGED_ROLES), async (req, res) => {
    const b = req.body;
    if (b.id) {
      const updated = await db.update(aiKnowledgeSources).set({
        ...b.title ? { title: b.title } : {},
        ...b.category ? { category: b.category } : {},
        ...b.content ? { content: b.content } : {},
        ...typeof b.enabled === "boolean" ? { enabled: b.enabled } : {},
        updatedByUid: req.sqlUser.uid,
        updatedAt: /* @__PURE__ */ new Date()
      }).where(eq6(aiKnowledgeSources.id, b.id)).returning();
      invalidateSurveyGptCache();
      res.json({ source: updated[0] });
      return;
    }
    if (!b.title || !b.content) {
      res.status(400).json({ error: "title and content are required." });
      return;
    }
    const inserted = await db.insert(aiKnowledgeSources).values({
      title: b.title.slice(0, 160),
      category: (b.category || "general").slice(0, 40),
      content: b.content.slice(0, 6e3),
      enabled: true,
      updatedByUid: req.sqlUser.uid
    }).returning();
    invalidateSurveyGptCache();
    res.status(201).json({ source: inserted[0] });
  });
  app.get("/api/admin/logs", requireRole(PRIVILEGED_ROLES), async (_req, res) => {
    const [audit, adminActions, errors, events] = await Promise.all([
      db.select().from(auditLogs).orderBy(desc3(auditLogs.createdAt)).limit(80),
      db.select().from(adminActionLogs).orderBy(desc3(adminActionLogs.createdAt)).limit(80),
      db.select().from(appErrorLogs).orderBy(desc3(appErrorLogs.createdAt)).limit(60),
      db.select().from(systemEvents).orderBy(desc3(systemEvents.createdAt)).limit(60)
    ]);
    res.json({ auditLogs: audit, adminActionLogs: adminActions, errorLogs: errors, systemEvents: events });
  });
  app.post("/api/logs/client-error", async (req, res) => {
    const b = req.body;
    if (b.message) {
      await db.insert(appErrorLogs).values({
        route: (b.route || "/").slice(0, 160),
        source: "client",
        message: String(b.message).slice(0, 600),
        stack: b.stack ? String(b.stack).slice(0, 1500) : null
      }).catch(() => void 0);
    }
    res.json({ ok: true });
  });
  const SUPER_ONLY = /* @__PURE__ */ new Set(["super_admin"]);
  app.get("/api/admin/reset/preview", requireRole(SUPER_ONLY), async (req, res) => {
    const scope = String(req.query.scope || "demo_data");
    const items = [];
    if (scope === "demo_data") {
      const [reqs, projs, quotes, scheds] = await Promise.all([
        db.select().from(surveyRequests).where(eq6(surveyRequests.isDemo, true)),
        db.select().from(surveyProjects).where(eq6(surveyProjects.isDemo, true)),
        db.select().from(quotations).where(and4(eq6(quotations.isDemo, true))),
        db.select().from(surveySchedules).where(eq6(surveySchedules.isDemo, true))
      ]);
      reqs.forEach((r) => items.push({ table: "survey_requests", id: r.id, label: `${r.referenceId} (${r.clientName})` }));
      projs.forEach((p) => items.push({ table: "survey_projects", id: p.id, label: `${p.code} (${p.title})` }));
      quotes.filter((q) => q.status !== "approved").forEach((q) => items.push({ table: "quotations", id: q.id, label: `${q.quoteNumber} (${q.clientName})` }));
      scheds.forEach((s) => items.push({ table: "survey_schedules", id: s.id, label: `${s.title} (${s.visitDate})` }));
    } else if (scope === "pending_requests") {
      const reqs = await db.select().from(surveyRequests).where(eq6(surveyRequests.status, "pending"));
      reqs.forEach((r) => items.push({ table: "survey_requests", id: r.id, label: `${r.referenceId} \u2014 ${r.clientName}` }));
    } else if (scope === "temp_schedules") {
      const scheds = await db.select().from(surveySchedules).where(inArray2(surveySchedules.status, ["scheduled", "cancelled"]));
      scheds.forEach((s) => items.push({ table: "survey_schedules", id: s.id, label: `${s.title} (${s.visitDate})` }));
    }
    res.json({ scope, items });
  });
  app.post("/api/admin/reset/verify-password", requireRole(SUPER_ONLY), async (req, res) => {
    const b = req.body;
    const uRows = await db.select().from(users).where(eq6(users.id, req.sqlUser.id)).limit(1);
    if (uRows.length === 0) {
      res.status(401).json({ error: "Account not found." });
      return;
    }
    const u = uRows[0];
    let verified = false;
    if (b.password) {
      const envMatch = matchesEnvAdminCredentials(u.email, b.password);
      if (envMatch.envConfigured && envMatch.emailMatches) {
        verified = envMatch.passwordMatches;
      } else {
        verified = verifyPassword(b.password, u.passwordHash, u.passwordSalt);
      }
    } else if (b.idToken) {
      try {
        const decoded = await adminAuth.verifyIdToken(b.idToken);
        verified = decoded.uid === u.uid && Boolean(decoded.email_verified);
      } catch {
        verified = false;
      }
    }
    if (!verified) {
      res.status(401).json({ error: "Super Admin credential verification failed." });
      return;
    }
    const resetToken = signHmacPayload(
      { uid: u.uid, purpose: "super_admin_reset" },
      5 * 60 * 1e3
    );
    res.json({ ok: true, resetToken, expiresInSec: 300 });
  });
  app.post("/api/admin/reset/execute", requireRole(SUPER_ONLY), async (req, res) => {
    const b = req.body;
    if (b.confirmationPhrase?.trim() !== "RESET PROJECT DATA") {
      res.status(400).json({ error: 'Type exact confirmation phrase "RESET PROJECT DATA".' });
      return;
    }
    const verified = b.resetToken ? verifyHmacPayload(b.resetToken) : null;
    if (!verified || verified.purpose !== "super_admin_reset" || verified.uid !== req.sqlUser.uid) {
      res.status(401).json({ error: "Invalid or expired reset verification token. Re-verify first." });
      return;
    }
    const scope = b.scope || "demo_data";
    let deletedCount = 0;
    await db.transaction(async (tx) => {
      if (scope === "demo_data") {
        const d1 = await tx.delete(surveySchedules).where(eq6(surveySchedules.isDemo, true)).returning();
        const d2 = await tx.delete(quotations).where(and4(eq6(quotations.isDemo, true), inArray2(quotations.status, ["draft", "sent", "rejected"]))).returning();
        const d3 = await tx.delete(surveyProjects).where(eq6(surveyProjects.isDemo, true)).returning();
        const d4 = await tx.delete(surveyRequests).where(eq6(surveyRequests.isDemo, true)).returning();
        deletedCount = d1.length + d2.length + d3.length + d4.length;
      } else if (scope === "pending_requests") {
        const d = await tx.delete(surveyRequests).where(eq6(surveyRequests.status, "pending")).returning();
        deletedCount = d.length;
      } else if (scope === "temp_schedules") {
        const d = await tx.delete(surveySchedules).where(inArray2(surveySchedules.status, ["scheduled", "cancelled"])).returning();
        deletedCount = d.length;
      }
      await tx.insert(auditLogs).values({
        actorUid: req.sqlUser.uid,
        actorEmail: req.sqlUser.email,
        action: "SUPER_ADMIN_CONTROLLED_RESET",
        entityType: scope,
        entityId: scope,
        details: `Deleted ${deletedCount} records under scope ${scope}`
      });
      await tx.insert(adminActionLogs).values({
        adminUid: req.sqlUser.uid,
        adminEmail: req.sqlUser.email,
        action: "CONTROLLED_RESET",
        targetType: scope,
        targetId: scope,
        payloadSummary: `deletedCount=${deletedCount}`
      });
      await tx.insert(systemEvents).values({
        eventType: "CONTROLLED_RESET",
        severity: "warn",
        message: `Super Admin executed controlled reset (${scope}): ${deletedCount} records deleted.`
      });
    });
    emitRealtimeEvent("system:reset", { scope, deletedCount });
    res.json({ ok: true, deletedCount, scope });
  });
}

// src/server/routes-cms.ts
import crypto5 from "node:crypto";
import express from "express";
import { asc, desc as desc4, eq as eq7 } from "drizzle-orm";
var DEFAULT_CMS_SITE_CONFIG = {
  heroEyebrow: "GANESH PETH, PUNE \xB7 MAHARASHTRA \xB7 PRIVATE LAND SURVEYORS",
  heroHeadline: "Precision Land Surveying. From Field to Verified Drawing.",
  heroSubheadline: "Boundary demarcation, contour mapping, layout marking, road & canal levelling, and GIS deliverables executed with Trimble GPS R12i GNSS/RTK and Leica Total Station 16.",
  heroPrimaryCta: "Get a Free Quote",
  heroSecondaryCta: "Explore Our Work",
  heroMetaNote: "Amir Mulani & Team \xB7 Ganesh Peth, Pune, Maharashtra, 411002 \xB7 Mon\u2013Sun 9 AM \u2013 6 PM",
  heroImage: "/assets/aistudio/ts10_1f19a925.jpg",
  heroSecondaryImage: "/assets/aistudio/rover_0f531264.jpg",
  galleryTitle: "Explore Our Surveying Work",
  gallerySubtitle: "Discover how precision, technology, and expertise come together in every surveying project.",
  processTitle: "How Our Surveying Process Works",
  processSubtitle: "Every survey follows a disciplined five-step engineering sequence from document verification to signed CAD/GIS delivery.",
  gisTitle: "Interactive Survey Map Explorer",
  gisSubtitle: "Search villages, talukas, or landmarks across Maharashtra, place precise site location pins, read WGS84 coordinates, and inspect GeoJSON, KML, KMZ, CSV, or XLSX surveying files.",
  surveyGptTitle: "SurveyX AI \u2014 Specialist Surveying AI & Site Document Analyzer",
  surveyGptEnabled: true,
  primaryAccent: "#168BFF",
  secondaryAccent: "#00C8FF",
  whatsappVisible: true,
  whatsappNumber: "919975765600",
  whatsappLabel: "Chat with us",
  whatsappPrefill: "Hello S.R. Associates, I need a land survey. My location is: ",
  navVisibility: {
    portal: true,
    gis: true,
    surveyGpt: true,
    services: true,
    instrumentLab: true,
    tools: true,
    projects: true,
    about: true,
    contact: true
  },
  navLabels: {}
};
var SEED_GALLERY_CATEGORIES = [
  {
    slug: "total-station-survey",
    title: "Total Station Survey",
    description: "High-precision optical angular and distance measurement for boundary traversing, prism observations, and pinpoint stakeout.",
    sortOrder: 1
  },
  {
    slug: "gnss-gps-survey",
    title: "GNSS / GPS Survey",
    description: "Centimeter-accurate Trimble R12i GNSS/RTK and DGPS satellite positioning, control network setup, and rapid terrain capture.",
    sortOrder: 2
  },
  {
    slug: "topographic-survey",
    title: "Topographic Survey",
    description: "Detailed elevation spot levels, contour generation, drainage slopes, and natural or built-feature terrain mapping.",
    sortOrder: 3
  },
  {
    slug: "boundary-survey",
    title: "Land and Boundary Survey",
    description: "Verified acre, guntha, and hectare land measurement, corner pegging, plot demarcation, and 7/12 layout checks.",
    sortOrder: 4
  },
  {
    slug: "construction-survey",
    title: "Construction Survey",
    description: "Column centerline marking, plinth level transfer, structural grid alignment, and road or canal earthwork levels.",
    sortOrder: 5
  },
  {
    slug: "field-operations",
    title: "Field Survey Operations",
    description: "On-site S.R. Associates field crew deployments, instrument stationing, quality verification, and signed CAD/GIS delivery.",
    sortOrder: 6
  }
];
var ALLOWED_SECTION_PLACEMENTS = /* @__PURE__ */ new Set([
  "homepage",
  "about",
  "projects",
  "team",
  "gallery",
  "working_process",
  "field_operations"
]);
function parseAssignedSections(raw) {
  if (!raw) return ["gallery"];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const cleaned = parsed.map((v) => String(v)).filter((v) => ALLOWED_SECTION_PLACEMENTS.has(v));
      return cleaned.length > 0 ? Array.from(new Set(cleaned)) : [];
    }
  } catch {
  }
  return ["gallery"];
}
function normalizeAssignedSectionsInput(input) {
  if (!Array.isArray(input)) return ["gallery"];
  const cleaned = input.map((v) => String(v)).filter((v) => ALLOWED_SECTION_PLACEMENTS.has(v));
  return Array.from(new Set(cleaned));
}
var SEED_PROCESS_STEPS = [
  {
    stepNumber: 1,
    title: "Initial Consultation",
    subtitle: "Scope, 7/12 Extract & Project Briefing",
    caption: "Review parcel documents, purpose (boundary, contour, layout, or stakeout), and site access.",
    detail: "Clients share village/taluka details, existing 7/12 Satbara or property cards, and required deliverables. S.R. Associates confirms the appropriate survey method and schedule.",
    imageUrl: "/images/step-1-site-visit.jpg",
    sortOrder: 1
  },
  {
    stepNumber: 2,
    title: "Site Inspection & Planning",
    subtitle: "Reconnaissance & Control Network Setup",
    caption: "Identify stable control benchmarks, sky visibility for GNSS/RTK, and prism sightlines.",
    detail: "Field surveyors inspect site terrain, boundary witnesses, and vegetation density to select between Trimble GPS R12i GNSS/RTK base-rover control and Leica Total Station 16 traversing.",
    imageUrl: "/images/step-2-setup.jpg",
    sortOrder: 2
  },
  {
    stepNumber: 3,
    title: "Field Survey & Data Collection",
    subtitle: "High-Precision Total Station & GNSS/RTK Observations",
    caption: "Record boundary corners, spot elevations, road alignments, and existing structures.",
    detail: "Surveyors capture coordinated N/E/Z points using calibrated optical EDM prisms and tilt-compensated RTK receivers with strict station backsight checks.",
    imageUrl: "/images/step-3-measurement.jpg",
    sortOrder: 3
  },
  {
    stepNumber: 4,
    title: "Data Processing & Analysis",
    subtitle: "Traverse Adjustment, Contour Generation & Area Verification",
    caption: "Clean raw field observations, verify closure accuracy, and draft CAD/GIS layers.",
    detail: "Observed coordinates are downloaded, checked for closure tolerance, surfaced into 0.25m\u20131.0m contour intervals where applicable, and verified against reference extracts.",
    imageUrl: "/images/step-4-processing.jpg",
    sortOrder: 4
  },
  {
    stepNumber: 5,
    title: "Final Report & Delivery",
    subtitle: "Verified Drawings, Area Statements & Client Walkthrough",
    caption: "Deliver signed PDF plans, AutoCAD DXF/DWG, GeoJSON/KML layers, and portal archive.",
    detail: "All completed drawings, coordinate tables, and summary reports undergo senior surveyor review before release via the Client Portal, email, and printed sheets.",
    imageUrl: "/images/step-5-final-drawing.jpg",
    sortOrder: 5
  }
];
var SEED_SECTIONS = [
  {
    slug: "hero",
    eyebrow: DEFAULT_CMS_SITE_CONFIG.heroEyebrow,
    title: DEFAULT_CMS_SITE_CONFIG.heroHeadline,
    subtitle: DEFAULT_CMS_SITE_CONFIG.heroSubheadline,
    body: DEFAULT_CMS_SITE_CONFIG.heroMetaNote,
    sectionType: "hero",
    navLabel: "Overview",
    showInNav: false,
    visible: true,
    status: "published",
    sortOrder: 1
  },
  {
    slug: "work-gallery",
    eyebrow: "PORTFOLIO & FIELD WORK",
    title: DEFAULT_CMS_SITE_CONFIG.galleryTitle,
    subtitle: DEFAULT_CMS_SITE_CONFIG.gallerySubtitle,
    body: "Browse surveying categories across boundary, topographical, contour, GNSS/RTK, Total Station, and GIS workflows.",
    sectionType: "gallery",
    navLabel: "Work Gallery",
    showInNav: true,
    visible: true,
    status: "published",
    sortOrder: 2
  },
  {
    slug: "surveying-process",
    eyebrow: "FIELD METHODOLOGY",
    title: DEFAULT_CMS_SITE_CONFIG.processTitle,
    subtitle: DEFAULT_CMS_SITE_CONFIG.processSubtitle,
    body: "",
    sectionType: "process",
    navLabel: "Process",
    showInNav: false,
    visible: true,
    status: "published",
    sortOrder: 3
  },
  {
    slug: "digital-platform",
    eyebrow: "DIGITAL SURVEYING PLATFORM",
    title: "From site request to verified GIS drawing \u2014 online.",
    subtitle: "SurveyX AI, Client Portal, GIS Map Explorer, and Human-Verified Technical Reports.",
    body: "",
    sectionType: "platform",
    navLabel: "Platform",
    showInNav: false,
    visible: true,
    status: "published",
    sortOrder: 4
  },
  {
    slug: "capabilities",
    eyebrow: "CORE CAPABILITIES",
    title: "Survey Services, Instrument Lab & Area Tools",
    subtitle: "Dedicated engineering workflows for landowners, builders, architects, and developers.",
    body: "",
    sectionType: "cards",
    navLabel: "Capabilities",
    showInNav: false,
    visible: true,
    status: "published",
    sortOrder: 5
  },
  {
    slug: "fleet-office",
    eyebrow: "FIELD FLEET & DIRECT SUPPORT",
    title: "Calibrated Instruments & Daund Field Crew",
    subtitle: "Trimble GPS R12i, Leica Total Station 16, Digital Auto Level, and direct engineering consultation.",
    body: "",
    sectionType: "contact",
    navLabel: "Office",
    showInNav: false,
    visible: true,
    status: "published",
    sortOrder: 6
  }
];
var seedPromise = null;
async function ensureCmsSeeded() {
  if (!seedPromise) {
    seedPromise = (async () => {
      try {
        const existingConfigs = await db.select().from(cmsSiteConfig).limit(2);
        const existingKeys = new Set(existingConfigs.map((c) => c.configKey));
        if (!existingKeys.has("published")) {
          await db.insert(cmsSiteConfig).values({
            configKey: "published",
            payloadJson: JSON.stringify(DEFAULT_CMS_SITE_CONFIG),
            updatedByUid: "system"
          }).onConflictDoNothing({ target: cmsSiteConfig.configKey });
        }
        if (!existingKeys.has("draft")) {
          await db.insert(cmsSiteConfig).values({
            configKey: "draft",
            payloadJson: JSON.stringify(DEFAULT_CMS_SITE_CONFIG),
            updatedByUid: "system"
          }).onConflictDoNothing({ target: cmsSiteConfig.configKey });
        }
        const existingSections = await db.select().from(cmsSections).limit(1);
        if (existingSections.length === 0) {
          await db.insert(cmsSections).values(SEED_SECTIONS);
        }
        const existingCats = await db.select().from(galleryCategories);
        const existingBySlug = new Map(existingCats.map((c) => [c.slug, c]));
        const missingCats = SEED_GALLERY_CATEGORIES.filter((c) => !existingBySlug.has(c.slug));
        if (missingCats.length > 0) {
          await db.insert(galleryCategories).values(missingCats);
        }
        for (const cat of SEED_GALLERY_CATEGORIES) {
          const cur = existingBySlug.get(cat.slug);
          if (cur && (cur.title !== cat.title || cur.description !== cat.description || cur.sortOrder !== cat.sortOrder || !cur.visible)) {
            await db.update(galleryCategories).set({ title: cat.title, description: cat.description, sortOrder: cat.sortOrder, visible: true }).where(eq7(galleryCategories.id, cur.id));
          }
        }
        const legacySlugs = [
          "land-measurement",
          "completed-projects",
          "gis-mapping",
          "topographical-survey",
          "gps-dgps-survey",
          "construction-site-survey",
          "field-team-operations",
          "contour-survey"
        ];
        for (const legacySlug of legacySlugs) {
          const legacyRow = existingBySlug.get(legacySlug);
          if (legacyRow && legacyRow.visible) {
            const imgsInLegacy = await db.select({ id: galleryImages.id }).from(galleryImages).where(eq7(galleryImages.categoryId, legacyRow.id)).limit(1);
            if (imgsInLegacy.length === 0) {
              await db.update(galleryCategories).set({ visible: false }).where(eq7(galleryCategories.id, legacyRow.id));
            }
          }
        }
        await db.delete(galleryImages).where(eq7(galleryImages.isDemo, true));
        const existingSteps = await db.select().from(processSteps).limit(1);
        if (existingSteps.length === 0) {
          await db.insert(processSteps).values(
            SEED_PROCESS_STEPS.map((st) => ({
              ...st,
              mimeType: "image/jpeg",
              isDemo: true,
              visible: true
            }))
          );
        }
      } catch (err) {
        console.error("CMS seed warning:", err);
        seedPromise = null;
      }
    })();
  }
  return seedPromise;
}
var PRIMARY_GALLERY_SLUG_ORDER = {
  "total-station-survey": 1,
  "gnss-gps-survey": 2,
  "topographic-survey": 3,
  "boundary-survey": 4,
  "construction-survey": 5,
  "field-operations": 6
};
var LEGACY_GALLERY_SLUG_ALIAS = {
  "topographical-survey": "topographic-survey",
  "gps-dgps-survey": "gnss-gps-survey",
  "construction-site-survey": "construction-survey",
  "field-team-operations": "field-operations",
  "contour-survey": "topographic-survey"
};
function dedupeAndOrderGalleryCategories(cats) {
  const seenSlugs = /* @__PURE__ */ new Set();
  return cats.map((row) => {
    const canonical = LEGACY_GALLERY_SLUG_ALIAS[row.slug] || row.slug;
    const isCanonical = row.slug === canonical;
    return {
      row,
      canonicalSlug: canonical,
      isCanonical,
      order: PRIMARY_GALLERY_SLUG_ORDER[canonical] ?? 100 + row.sortOrder
    };
  }).sort((a, b) => {
    if (a.order !== b.order) return a.order - b.order;
    return a.isCanonical === b.isCanonical ? 0 : a.isCanonical ? -1 : 1;
  }).filter((item) => {
    if (seenSlugs.has(item.canonicalSlug)) return false;
    seenSlugs.add(item.canonicalSlug);
    return true;
  }).map((item) => item.row);
}
function normalizeBrandCopy(text2) {
  if (!text2) return "";
  return text2.replace(/SurveyGPT(?:\s+AI)?/gi, "SurveyX AI");
}
function parseConfigJson(raw) {
  if (!raw) return DEFAULT_CMS_SITE_CONFIG;
  try {
    const parsed = JSON.parse(raw);
    const normalizedSurveyXTitle = parsed.surveyGptTitle ? normalizeBrandCopy(parsed.surveyGptTitle) : DEFAULT_CMS_SITE_CONFIG.surveyGptTitle;
    return {
      ...DEFAULT_CMS_SITE_CONFIG,
      ...parsed,
      surveyGptTitle: normalizedSurveyXTitle,
      navVisibility: {
        ...DEFAULT_CMS_SITE_CONFIG.navVisibility,
        ...parsed.navVisibility || {}
      },
      navLabels: {
        ...DEFAULT_CMS_SITE_CONFIG.navLabels,
        ...parsed.navLabels || {}
      }
    };
  } catch {
    return DEFAULT_CMS_SITE_CONFIG;
  }
}
function validateUploadedImageBuffer(base64Input, declaredMime) {
  const cleanB64 = base64Input.replace(/^data:[^;]+;base64,/, "").trim();
  if (!cleanB64) {
    return { ok: false, error: "Empty image payload." };
  }
  let buf;
  try {
    buf = Buffer.from(cleanB64, "base64");
  } catch {
    return { ok: false, error: "Invalid base64 image encoding." };
  }
  if (buf.length < 16 || buf.length > 8 * 1024 * 1024) {
    return { ok: false, error: "Image size must be between 16 bytes and 8 MB." };
  }
  const isJpeg = buf[0] === 255 && buf[1] === 216 && buf[2] === 255;
  const isPng = buf[0] === 137 && buf[1] === 80 && buf[2] === 78 && buf[3] === 71 && buf[4] === 13 && buf[5] === 10 && buf[6] === 26 && buf[7] === 10;
  const isWebp = buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP";
  if (isJpeg) return { ok: true, buffer: buf, mimeType: "image/jpeg" };
  if (isPng) return { ok: true, buffer: buf, mimeType: "image/png" };
  if (isWebp) return { ok: true, buffer: buf, mimeType: "image/webp" };
  return {
    ok: false,
    error: `Unsupported or unrecognized file signature (${declaredMime || "unknown"}). Upload valid JPG, PNG, or WebP images only.`
  };
}
function validateSurveyDocumentBuffer(base64Input) {
  const cleanB64 = base64Input.replace(/^data:[^;]+;base64,/, "").trim();
  if (!cleanB64) {
    return { ok: false, error: "No file content provided." };
  }
  let buf;
  try {
    buf = Buffer.from(cleanB64, "base64");
  } catch {
    return { ok: false, error: "Invalid file encoding." };
  }
  if (buf.length < 16 || buf.length > 10 * 1024 * 1024) {
    return { ok: false, error: "Document size must be under 10 MB." };
  }
  const isJpeg = buf[0] === 255 && buf[1] === 216 && buf[2] === 255;
  const isPng = buf[0] === 137 && buf[1] === 80 && buf[2] === 78 && buf[3] === 71 && buf[4] === 13 && buf[5] === 10 && buf[6] === 26 && buf[7] === 10;
  const isPdf = buf.subarray(0, 5).toString("ascii") === "%PDF-";
  if (isJpeg) return { ok: true, buffer: buf, mimeType: "image/jpeg" };
  if (isPng) return { ok: true, buffer: buf, mimeType: "image/png" };
  if (isPdf) return { ok: true, buffer: buf, mimeType: "application/pdf" };
  return {
    ok: false,
    error: "Invalid file format. Please upload a genuine JPG, PNG, or PDF file."
  };
}
async function saveRevisionSnapshot(actorUid, actorEmail, action, summary) {
  try {
    const [draftCfg, sectionsList, stepsList] = await Promise.all([
      db.select().from(cmsSiteConfig).where(eq7(cmsSiteConfig.configKey, "draft")).limit(1),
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
        sortOrder: processSteps.sortOrder
      }).from(processSteps).orderBy(asc(processSteps.sortOrder))
    ]);
    await db.insert(cmsRevisions).values({
      actorUid,
      actorEmail,
      action,
      summary,
      snapshotJson: JSON.stringify({
        config: parseConfigJson(draftCfg[0]?.payloadJson),
        sections: sectionsList,
        processSteps: stepsList
      })
    });
  } catch (err) {
    console.warn("CMS revision log skipped:", err);
  }
}
function registerCmsRoutes(app, checkRateLimit2) {
  app.get("/api/cms/public", async (req, res) => {
    try {
      await ensureCmsSeeded();
      let wantDraft = false;
      if (req.query.preview === "draft") {
        const caller = await resolveUserFromRequest(req).catch(() => null);
        if (caller && ADMIN_ROLES.has(caller.role)) {
          wantDraft = true;
        }
      }
      const [cfgRows, secRows] = await Promise.all([
        db.select().from(cmsSiteConfig).where(eq7(cmsSiteConfig.configKey, wantDraft ? "draft" : "published")).limit(1),
        db.select().from(cmsSections).orderBy(asc(cmsSections.sortOrder), asc(cmsSections.id))
      ]);
      const siteConfig = parseConfigJson(cfgRows[0]?.payloadJson);
      const visibleSections = secRows.filter((s) => wantDraft ? s.visible : s.visible && s.status === "published").map((s) => ({
        ...s,
        subtitle: normalizeBrandCopy(s.subtitle)
      }));
      res.json({
        previewMode: wantDraft ? "draft" : "published",
        siteConfig,
        sections: visibleSections
      });
    } catch (err) {
      console.error("Public CMS load failed:", err);
      res.json({
        previewMode: "fallback",
        siteConfig: DEFAULT_CMS_SITE_CONFIG,
        sections: []
      });
    }
  });
  app.get("/api/gallery/public", async (req, res) => {
    try {
      await ensureCmsSeeded();
      let wantDraft = false;
      if (req.query.preview === "draft") {
        const caller = await resolveUserFromRequest(req).catch(() => null);
        if (caller && ADMIN_ROLES.has(caller.role)) wantDraft = true;
      }
      const [cats, imgs] = await Promise.all([
        db.select().from(galleryCategories).where(eq7(galleryCategories.visible, true)).orderBy(asc(galleryCategories.sortOrder), asc(galleryCategories.id)),
        db.select({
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
          hasBinary: galleryImages.dataBase64,
          isCover: galleryImages.isCover,
          isDemo: galleryImages.isDemo,
          visible: galleryImages.visible,
          status: galleryImages.status,
          sortOrder: galleryImages.sortOrder,
          createdAt: galleryImages.createdAt
        }).from(galleryImages).orderBy(asc(galleryImages.sortOrder), asc(galleryImages.id))
      ]);
      const filteredImages = imgs.filter((img) => wantDraft ? img.visible : img.visible && img.status === "published").map((img) => ({
        id: img.id,
        categoryId: img.categoryId,
        projectTitle: img.projectTitle,
        projectName: img.projectName || "",
        caption: img.caption,
        location: img.location,
        surveyType: img.surveyType || "",
        dateOfWork: img.dateOfWork || "",
        equipmentUsed: img.equipmentUsed || "",
        additionalInfo: img.additionalInfo || "",
        focalPosition: img.focalPosition || "center",
        assignedSections: parseAssignedSections(img.assignedSections),
        mimeType: img.mimeType,
        sizeBytes: img.sizeBytes,
        width: img.width,
        height: img.height,
        imageUrl: img.hasBinary ? `/api/media/gallery/${img.id}` : img.imageUrl || "/assets/aistudio/image_3_c3acd1b2.png",
        isCover: img.isCover,
        isDemo: img.isDemo,
        visible: img.visible,
        status: img.status,
        sortOrder: img.sortOrder,
        createdAt: img.createdAt
      }));
      const orderedCats = dedupeAndOrderGalleryCategories(cats);
      res.setHeader("Cache-Control", wantDraft ? "no-store" : "public, max-age=15, stale-while-revalidate=60");
      res.json({ categories: orderedCats, images: filteredImages });
    } catch (err) {
      console.error("Public gallery load failed:", err);
      res.status(500).json({ error: "Could not load gallery." });
    }
  });
  app.get("/api/process/public", async (_req, res) => {
    try {
      await ensureCmsSeeded();
      const rows = await db.select({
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
        sortOrder: processSteps.sortOrder
      }).from(processSteps).where(eq7(processSteps.visible, true)).orderBy(asc(processSteps.sortOrder), asc(processSteps.stepNumber));
      res.json({
        steps: rows.map((s) => ({
          id: s.id,
          stepNumber: s.stepNumber,
          title: s.title,
          subtitle: s.subtitle,
          caption: s.caption,
          detail: s.detail,
          imageUrl: s.hasBinary ? `/api/media/process/${s.id}` : s.imageUrl || `/images/step-${Math.min(5, Math.max(1, s.stepNumber))}-site-visit.jpg`,
          isDemo: s.isDemo,
          visible: s.visible,
          sortOrder: s.sortOrder
        }))
      });
    } catch (err) {
      console.error("Process steps load failed:", err);
      res.status(500).json({ error: "Could not load surveying process steps." });
    }
  });
  app.get("/api/media/gallery/:id", async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(404).end();
      return;
    }
    try {
      const rows = await db.select({
        dataBase64: galleryImages.dataBase64,
        mimeType: galleryImages.mimeType,
        imageUrl: galleryImages.imageUrl
      }).from(galleryImages).where(eq7(galleryImages.id, id)).limit(1);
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
      const buf = Buffer.from(item.dataBase64, "base64");
      const etag = `"gal-${id}-${crypto5.createHash("sha1").update(buf).digest("hex").slice(0, 16)}"`;
      res.setHeader("ETag", etag);
      res.setHeader("Cache-Control", "public, max-age=604800, stale-while-revalidate=86400");
      if (req.headers["if-none-match"] === etag) {
        res.status(304).end();
        return;
      }
      res.setHeader("Content-Type", item.mimeType || "image/webp");
      res.send(buf);
    } catch {
      res.status(500).end();
    }
  });
  app.get("/api/media/process/:id", async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(404).end();
      return;
    }
    try {
      const rows = await db.select({
        dataBase64: processSteps.dataBase64,
        mimeType: processSteps.mimeType,
        imageUrl: processSteps.imageUrl
      }).from(processSteps).where(eq7(processSteps.id, id)).limit(1);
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
      const buf = Buffer.from(item.dataBase64, "base64");
      const etag = `"proc-${id}-${crypto5.createHash("sha1").update(buf).digest("hex").slice(0, 16)}"`;
      res.setHeader("ETag", etag);
      res.setHeader("Cache-Control", "public, max-age=604800, stale-while-revalidate=86400");
      if (req.headers["if-none-match"] === etag) {
        res.status(304).end();
        return;
      }
      res.setHeader("Content-Type", item.mimeType || "image/webp");
      res.send(buf);
    } catch {
      res.status(500).end();
    }
  });
  app.get("/api/admin/cms", requireRole(ADMIN_ROLES), async (_req, res) => {
    try {
      await ensureCmsSeeded();
      const [configs, sections, cats, imgs, steps, revs] = await Promise.all([
        db.select().from(cmsSiteConfig),
        db.select().from(cmsSections).orderBy(asc(cmsSections.sortOrder), asc(cmsSections.id)),
        db.select().from(galleryCategories).orderBy(asc(galleryCategories.sortOrder), asc(galleryCategories.id)),
        db.select({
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
          hasBinary: galleryImages.dataBase64,
          isCover: galleryImages.isCover,
          isDemo: galleryImages.isDemo,
          visible: galleryImages.visible,
          status: galleryImages.status,
          sortOrder: galleryImages.sortOrder,
          createdAt: galleryImages.createdAt
        }).from(galleryImages).orderBy(asc(galleryImages.sortOrder), asc(galleryImages.id)),
        db.select({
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
          updatedAt: processSteps.updatedAt
        }).from(processSteps).orderBy(asc(processSteps.sortOrder), asc(processSteps.stepNumber)),
        db.select({
          id: cmsRevisions.id,
          actorUid: cmsRevisions.actorUid,
          actorEmail: cmsRevisions.actorEmail,
          action: cmsRevisions.action,
          summary: cmsRevisions.summary,
          createdAt: cmsRevisions.createdAt
        }).from(cmsRevisions).orderBy(desc4(cmsRevisions.id)).limit(20)
      ]);
      const draftRow = configs.find((c) => c.configKey === "draft");
      const pubRow = configs.find((c) => c.configKey === "published");
      res.json({
        draftConfig: parseConfigJson(draftRow?.payloadJson),
        publishedConfig: parseConfigJson(pubRow?.payloadJson),
        sections: sections.map((s) => ({ ...s, subtitle: normalizeBrandCopy(s.subtitle) })),
        categories: dedupeAndOrderGalleryCategories(cats),
        images: imgs.map((img) => ({
          ...img,
          hasBinary: void 0,
          assignedSections: parseAssignedSections(img.assignedSections),
          imageUrl: img.hasBinary ? `/api/media/gallery/${img.id}` : img.imageUrl || "/assets/aistudio/image_3_c3acd1b2.png"
        })),
        processSteps: steps.map((s) => ({
          ...s,
          hasBinary: void 0,
          imageUrl: s.hasBinary ? `/api/media/process/${s.id}` : s.imageUrl || `/images/step-${Math.min(5, Math.max(1, s.stepNumber))}-site-visit.jpg`
        })),
        revisions: revs
      });
    } catch (err) {
      console.error("Admin CMS load error:", err);
      res.status(500).json({ error: "Could not load Admin CMS state." });
    }
  });
  app.patch("/api/admin/cms/config", requireRole(ADMIN_ROLES), async (req, res) => {
    try {
      await ensureCmsSeeded();
      const body = req.body;
      const existingDraft = await db.select().from(cmsSiteConfig).where(eq7(cmsSiteConfig.configKey, "draft")).limit(1);
      const merged = {
        ...parseConfigJson(existingDraft[0]?.payloadJson),
        ...body.config || {},
        navVisibility: {
          ...parseConfigJson(existingDraft[0]?.payloadJson).navVisibility,
          ...body.config?.navVisibility || {}
        },
        navLabels: {
          ...parseConfigJson(existingDraft[0]?.payloadJson).navLabels,
          ...body.config?.navLabels || {}
        }
      };
      const payloadJson = JSON.stringify(merged);
      await saveRevisionSnapshot(
        req.sqlUser.uid,
        req.sqlUser.email,
        body.publishNow ? "CMS_CONFIG_PUBLISH" : "CMS_CONFIG_DRAFT",
        body.publishNow ? "Saved & published website CMS config" : "Saved website CMS draft config"
      );
      await db.update(cmsSiteConfig).set({ payloadJson, updatedByUid: req.sqlUser.uid, updatedAt: /* @__PURE__ */ new Date() }).where(eq7(cmsSiteConfig.configKey, "draft"));
      if (body.publishNow) {
        await db.update(cmsSiteConfig).set({ payloadJson, updatedByUid: req.sqlUser.uid, updatedAt: /* @__PURE__ */ new Date() }).where(eq7(cmsSiteConfig.configKey, "published"));
        emitRealtimeEvent("cms:updated", { scope: "config", status: "published" });
      }
      await db.insert(adminActionLogs).values({
        adminUid: req.sqlUser.uid,
        adminEmail: req.sqlUser.email,
        action: body.publishNow ? "CMS_PUBLISH_CONFIG" : "CMS_SAVE_DRAFT",
        targetType: "cms_site_config",
        targetId: body.publishNow ? "published" : "draft",
        payloadSummary: `Hero: ${merged.heroHeadline.slice(0, 60)}`
      });
      res.json({ ok: true, config: merged, published: Boolean(body.publishNow) });
    } catch (err) {
      console.error("Save CMS config error:", err);
      res.status(500).json({ error: "Could not save CMS configuration." });
    }
  });
  app.post("/api/admin/cms/publish", requireRole(ADMIN_ROLES), async (req, res) => {
    try {
      await ensureCmsSeeded();
      const draftRows = await db.select().from(cmsSiteConfig).where(eq7(cmsSiteConfig.configKey, "draft")).limit(1);
      const draftJson = draftRows[0]?.payloadJson || JSON.stringify(DEFAULT_CMS_SITE_CONFIG);
      await saveRevisionSnapshot(req.sqlUser.uid, req.sqlUser.email, "CMS_PUBLISH_ALL", "Published all draft changes live");
      await db.update(cmsSiteConfig).set({ payloadJson: draftJson, updatedByUid: req.sqlUser.uid, updatedAt: /* @__PURE__ */ new Date() }).where(eq7(cmsSiteConfig.configKey, "published"));
      await db.update(cmsSections).set({ status: "published", updatedAt: /* @__PURE__ */ new Date() }).where(eq7(cmsSections.status, "draft"));
      await db.update(galleryImages).set({ status: "published" }).where(eq7(galleryImages.status, "draft"));
      await db.insert(adminActionLogs).values({
        adminUid: req.sqlUser.uid,
        adminEmail: req.sqlUser.email,
        action: "CMS_PUBLISH_ALL",
        targetType: "cms",
        targetId: "published",
        payloadSummary: "Published draft sections, gallery & site settings"
      });
      emitRealtimeEvent("cms:updated", { scope: "all", status: "published" });
      res.json({ ok: true });
    } catch (err) {
      console.error("Publish CMS failed:", err);
      res.status(500).json({ error: "Failed to publish website changes." });
    }
  });
  app.post("/api/admin/cms/undo", requireRole(ADMIN_ROLES), async (req, res) => {
    try {
      const revs = await db.select().from(cmsRevisions).orderBy(desc4(cmsRevisions.id)).limit(1);
      if (revs.length === 0) {
        res.status(404).json({ error: "No previous revision available to undo." });
        return;
      }
      const latest = revs[0];
      const snap = JSON.parse(latest.snapshotJson);
      if (snap.config) {
        await db.update(cmsSiteConfig).set({
          payloadJson: JSON.stringify(snap.config),
          updatedByUid: req.sqlUser.uid,
          updatedAt: /* @__PURE__ */ new Date()
        }).where(eq7(cmsSiteConfig.configKey, "draft"));
      }
      await db.delete(cmsRevisions).where(eq7(cmsRevisions.id, latest.id));
      res.json({ ok: true, restoredSummary: latest.summary, config: snap.config || DEFAULT_CMS_SITE_CONFIG });
    } catch (err) {
      console.error("Undo CMS failed:", err);
      res.status(500).json({ error: "Could not undo last CMS change." });
    }
  });
  app.post("/api/admin/cms/sections", requireRole(ADMIN_ROLES), async (req, res) => {
    try {
      const b = req.body;
      const title = String(b.title || "").trim().slice(0, 160);
      if (!title) {
        res.status(400).json({ error: "Section title is required." });
        return;
      }
      const slug = String(b.slug || title).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || `section-${Date.now()}`;
      const existing = await db.select({ id: cmsSections.id }).from(cmsSections);
      const inserted = await db.insert(cmsSections).values({
        slug,
        eyebrow: String(b.eyebrow || "").slice(0, 120),
        title,
        subtitle: String(b.subtitle || "").slice(0, 400),
        body: String(b.body || "").slice(0, 4e3),
        sectionType: String(b.sectionType || "custom").slice(0, 30),
        navLabel: String(b.navLabel || "").slice(0, 40),
        showInNav: Boolean(b.showInNav),
        visible: b.visible !== false,
        status: b.status === "draft" ? "draft" : "published",
        sortOrder: typeof b.sortOrder === "number" ? b.sortOrder : existing.length + 1
      }).returning();
      emitRealtimeEvent("cms:updated", { scope: "sections" });
      res.status(201).json({ section: inserted[0] });
    } catch (err) {
      console.error("Create section error:", err);
      res.status(500).json({ error: "Failed to create section." });
    }
  });
  app.patch("/api/admin/cms/sections/:id", requireRole(ADMIN_ROLES), async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid section ID." });
      return;
    }
    try {
      const b = req.body;
      const patch = { updatedAt: /* @__PURE__ */ new Date() };
      if (typeof b.eyebrow === "string") patch.eyebrow = b.eyebrow.slice(0, 120);
      if (typeof b.title === "string" && b.title.trim()) patch.title = b.title.trim().slice(0, 160);
      if (typeof b.subtitle === "string") patch.subtitle = b.subtitle.slice(0, 400);
      if (typeof b.body === "string") patch.body = b.body.slice(0, 4e3);
      if (typeof b.navLabel === "string") patch.navLabel = b.navLabel.slice(0, 40);
      if (typeof b.showInNav === "boolean") patch.showInNav = b.showInNav;
      if (typeof b.visible === "boolean") patch.visible = b.visible;
      if (b.status === "draft" || b.status === "published") patch.status = b.status;
      if (typeof b.sortOrder === "number") patch.sortOrder = b.sortOrder;
      const updated = await db.update(cmsSections).set(patch).where(eq7(cmsSections.id, id)).returning();
      if (!updated.length) {
        res.status(404).json({ error: "Section not found." });
        return;
      }
      emitRealtimeEvent("cms:updated", { scope: "sections" });
      res.json({ section: updated[0] });
    } catch (err) {
      console.error("Update section error:", err);
      res.status(500).json({ error: "Could not update section." });
    }
  });
  app.delete("/api/admin/cms/sections/:id", requireRole(ADMIN_ROLES), async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid section ID." });
      return;
    }
    try {
      await db.delete(cmsSections).where(eq7(cmsSections.id, id));
      emitRealtimeEvent("cms:updated", { scope: "sections" });
      res.json({ ok: true });
    } catch (err) {
      console.error("Delete section error:", err);
      res.status(500).json({ error: "Could not delete section." });
    }
  });
  app.post("/api/admin/cms/sections/reorder", requireRole(ADMIN_ROLES), async (req, res) => {
    const body = req.body;
    if (!Array.isArray(body.orderedIds)) {
      res.status(400).json({ error: "orderedIds array is required." });
      return;
    }
    try {
      await Promise.all(
        body.orderedIds.map(
          (secId, index2) => db.update(cmsSections).set({ sortOrder: index2 + 1, updatedAt: /* @__PURE__ */ new Date() }).where(eq7(cmsSections.id, Number(secId)))
        )
      );
      emitRealtimeEvent("cms:updated", { scope: "sections" });
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: "Failed to reorder sections." });
    }
  });
  app.post("/api/admin/gallery/categories", requireRole(ADMIN_ROLES), async (req, res) => {
    const b = req.body;
    const title = String(b.title || "").trim().slice(0, 80);
    if (!title) {
      res.status(400).json({ error: "Category title is required." });
      return;
    }
    const slug = String(b.slug || title).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || `cat-${Date.now()}`;
    try {
      const existing = await db.select({ id: galleryCategories.id }).from(galleryCategories);
      const inserted = await db.insert(galleryCategories).values({
        slug,
        title,
        description: String(b.description || "").slice(0, 300),
        visible: b.visible !== false,
        sortOrder: existing.length + 1
      }).returning();
      emitRealtimeEvent("cms:updated", { scope: "gallery" });
      res.status(201).json({ category: inserted[0] });
    } catch (err) {
      console.error("Create gallery category error:", err);
      res.status(500).json({ error: "Could not create gallery category." });
    }
  });
  app.patch("/api/admin/gallery/categories/:id", requireRole(ADMIN_ROLES), async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid category ID." });
      return;
    }
    const b = req.body;
    const patch = {};
    if (typeof b.title === "string" && b.title.trim()) patch.title = b.title.trim().slice(0, 80);
    if (typeof b.description === "string") patch.description = b.description.slice(0, 300);
    if (typeof b.visible === "boolean") patch.visible = b.visible;
    if (typeof b.sortOrder === "number") patch.sortOrder = b.sortOrder;
    try {
      const updated = await db.update(galleryCategories).set(patch).where(eq7(galleryCategories.id, id)).returning();
      emitRealtimeEvent("cms:updated", { scope: "gallery" });
      res.json({ category: updated[0] });
    } catch {
      res.status(500).json({ error: "Could not update category." });
    }
  });
  app.delete("/api/admin/gallery/categories/:id", requireRole(ADMIN_ROLES), async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid category ID." });
      return;
    }
    try {
      await db.delete(galleryCategories).where(eq7(galleryCategories.id, id));
      emitRealtimeEvent("cms:updated", { scope: "gallery" });
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: "Could not delete category." });
    }
  });
  const handleGalleryUpload = async (req, res) => {
    try {
      const b = req.body;
      const categoryId = Number(b.categoryId);
      const projectTitle = String(b.projectTitle || "").trim().slice(0, 140);
      if (!Number.isFinite(categoryId) || !projectTitle || !b.imageBase64) {
        res.status(400).json({ error: "categoryId, projectTitle, and imageBase64 are required." });
        return;
      }
      const validation = validateUploadedImageBuffer(b.imageBase64, b.mimeType);
      if (!validation.ok) {
        res.status(400).json({ error: validation.error });
        return;
      }
      if (b.isCover) {
        await db.update(galleryImages).set({ isCover: false }).where(eq7(galleryImages.categoryId, categoryId));
      }
      const existing = await db.select({ id: galleryImages.id }).from(galleryImages).where(eq7(galleryImages.categoryId, categoryId));
      const sectionsList = normalizeAssignedSectionsInput(b.assignedSections);
      const cleanBase64 = validation.buffer.toString("base64");
      const inserted = await db.insert(galleryImages).values({
        categoryId,
        projectTitle,
        projectName: String(b.projectName || "").trim().slice(0, 140),
        caption: String(b.caption || "").slice(0, 800),
        location: String(b.location || "Ganesh Peth, Pune").slice(0, 140),
        surveyType: String(b.surveyType || "").slice(0, 120),
        dateOfWork: String(b.dateOfWork || "").slice(0, 80),
        equipmentUsed: String(b.equipmentUsed || "").slice(0, 160),
        additionalInfo: String(b.additionalInfo || "").slice(0, 1e3),
        focalPosition: String(b.focalPosition || "center").slice(0, 40),
        assignedSections: JSON.stringify(sectionsList),
        mimeType: validation.mimeType,
        sizeBytes: validation.buffer.length,
        width: typeof b.width === "number" ? b.width : null,
        height: typeof b.height === "number" ? b.height : null,
        dataBase64: cleanBase64,
        imageUrl: null,
        isCover: Boolean(b.isCover),
        isDemo: false,
        visible: true,
        status: b.status === "draft" ? "draft" : "published",
        sortOrder: existing.length + 1
      }).returning({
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
        createdAt: galleryImages.createdAt
      });
      await db.insert(adminActionLogs).values({
        adminUid: req.sqlUser.uid,
        adminEmail: req.sqlUser.email,
        action: "GALLERY_UPLOAD",
        targetType: "gallery_images",
        targetId: String(inserted[0].id),
        payloadSummary: `${projectTitle} (${validation.mimeType}, ${Math.round(validation.buffer.length / 1024)} KB)`
      });
      emitRealtimeEvent("cms:updated", { scope: "gallery" });
      res.status(201).json({
        image: {
          ...inserted[0],
          assignedSections: parseAssignedSections(inserted[0].assignedSections),
          imageUrl: `/api/media/gallery/${inserted[0].id}`
        }
      });
    } catch (err) {
      console.error("Gallery upload failed:", err);
      res.status(500).json({ error: "Image upload failed." });
    }
  };
  app.post("/api/admin/gallery/upload", requireRole(ADMIN_ROLES), handleGalleryUpload);
  app.post("/api/admin/gallery/images", requireRole(ADMIN_ROLES), handleGalleryUpload);
  app.patch("/api/admin/gallery/images/:id", requireRole(ADMIN_ROLES), async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid image ID." });
      return;
    }
    try {
      const existing = await db.select().from(galleryImages).where(eq7(galleryImages.id, id)).limit(1);
      if (!existing.length) {
        res.status(404).json({ error: "Image not found." });
        return;
      }
      const b = req.body;
      const patch = {};
      if (typeof b.categoryId === "number" && Number.isFinite(b.categoryId)) patch.categoryId = b.categoryId;
      if (typeof b.projectTitle === "string" && b.projectTitle.trim()) patch.projectTitle = b.projectTitle.trim().slice(0, 140);
      if (typeof b.projectName === "string") patch.projectName = b.projectName.trim().slice(0, 140);
      if (typeof b.caption === "string") patch.caption = b.caption.slice(0, 800);
      if (typeof b.location === "string") patch.location = b.location.slice(0, 140);
      if (typeof b.surveyType === "string") patch.surveyType = b.surveyType.slice(0, 120);
      if (typeof b.dateOfWork === "string") patch.dateOfWork = b.dateOfWork.slice(0, 80);
      if (typeof b.equipmentUsed === "string") patch.equipmentUsed = b.equipmentUsed.slice(0, 160);
      if (typeof b.additionalInfo === "string") patch.additionalInfo = b.additionalInfo.slice(0, 1e3);
      if (typeof b.focalPosition === "string") patch.focalPosition = b.focalPosition.slice(0, 40);
      if (Array.isArray(b.assignedSections)) {
        patch.assignedSections = JSON.stringify(normalizeAssignedSectionsInput(b.assignedSections));
      }
      if (typeof b.visible === "boolean") patch.visible = b.visible;
      if (typeof b.isDemo === "boolean") patch.isDemo = b.isDemo;
      if (b.status === "draft" || b.status === "published") patch.status = b.status;
      if (typeof b.sortOrder === "number") patch.sortOrder = b.sortOrder;
      if (typeof b.isCover === "boolean") {
        if (b.isCover) {
          const catId = typeof b.categoryId === "number" ? b.categoryId : existing[0].categoryId;
          await db.update(galleryImages).set({ isCover: false }).where(eq7(galleryImages.categoryId, catId));
        }
        patch.isCover = b.isCover;
      }
      if (typeof b.imageBase64 === "string" && b.imageBase64.trim()) {
        const validation = validateUploadedImageBuffer(b.imageBase64, String(b.mimeType || ""));
        if (!validation.ok) {
          res.status(400).json({ error: validation.error });
          return;
        }
        patch.dataBase64 = validation.buffer.toString("base64");
        patch.mimeType = validation.mimeType;
        patch.sizeBytes = validation.buffer.length;
        if (typeof b.width === "number") patch.width = b.width;
        if (typeof b.height === "number") patch.height = b.height;
        patch.isDemo = false;
      }
      const updated = await db.update(galleryImages).set(patch).where(eq7(galleryImages.id, id)).returning({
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
        dataBase64: galleryImages.dataBase64,
        isCover: galleryImages.isCover,
        isDemo: galleryImages.isDemo,
        visible: galleryImages.visible,
        status: galleryImages.status,
        sortOrder: galleryImages.sortOrder,
        createdAt: galleryImages.createdAt
      });
      emitRealtimeEvent("cms:updated", { scope: "gallery" });
      const row = updated[0];
      res.json({
        image: {
          ...row,
          dataBase64: void 0,
          assignedSections: parseAssignedSections(row.assignedSections),
          imageUrl: row.dataBase64 ? `/api/media/gallery/${row.id}` : row.imageUrl
        }
      });
    } catch (err) {
      console.error("Update gallery image failed:", err);
      res.status(500).json({ error: "Could not update image." });
    }
  });
  app.delete("/api/admin/gallery/images/:id", requireRole(ADMIN_ROLES), async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid image ID." });
      return;
    }
    try {
      await db.delete(galleryImages).where(eq7(galleryImages.id, id));
      emitRealtimeEvent("cms:updated", { scope: "gallery" });
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: "Could not delete gallery image." });
    }
  });
  app.post("/api/admin/gallery/images/reorder", requireRole(ADMIN_ROLES), async (req, res) => {
    const body = req.body;
    if (!Array.isArray(body.orderedIds)) {
      res.status(400).json({ error: "orderedIds array is required." });
      return;
    }
    try {
      await Promise.all(
        body.orderedIds.map(
          (imgId, idx) => db.update(galleryImages).set({ sortOrder: idx + 1 }).where(eq7(galleryImages.id, Number(imgId)))
        )
      );
      emitRealtimeEvent("cms:updated", { scope: "gallery" });
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: "Failed to reorder gallery items." });
    }
  });
  app.patch("/api/admin/process-steps/:id", requireRole(ADMIN_ROLES), async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid step ID." });
      return;
    }
    try {
      const b = req.body;
      const patch = { updatedAt: /* @__PURE__ */ new Date() };
      if (typeof b.stepNumber === "number") patch.stepNumber = b.stepNumber;
      if (typeof b.title === "string" && b.title.trim()) patch.title = b.title.trim().slice(0, 120);
      if (typeof b.subtitle === "string") patch.subtitle = b.subtitle.slice(0, 200);
      if (typeof b.caption === "string") patch.caption = b.caption.slice(0, 400);
      if (typeof b.detail === "string") patch.detail = b.detail.slice(0, 1500);
      if (typeof b.visible === "boolean") patch.visible = b.visible;
      if (typeof b.sortOrder === "number") patch.sortOrder = b.sortOrder;
      if (typeof b.imageBase64 === "string" && b.imageBase64.trim()) {
        const validation = validateUploadedImageBuffer(b.imageBase64, String(b.mimeType || ""));
        if (!validation.ok) {
          res.status(400).json({ error: validation.error });
          return;
        }
        patch.dataBase64 = validation.buffer.toString("base64");
        patch.mimeType = validation.mimeType;
        patch.isDemo = false;
      }
      const updated = await db.update(processSteps).set(patch).where(eq7(processSteps.id, id)).returning();
      if (!updated.length) {
        res.status(404).json({ error: "Process step not found." });
        return;
      }
      emitRealtimeEvent("cms:updated", { scope: "process" });
      const row = updated[0];
      res.json({
        step: {
          ...row,
          dataBase64: void 0,
          imageUrl: row.dataBase64 ? `/api/media/process/${row.id}` : row.imageUrl
        }
      });
    } catch (err) {
      console.error("Update process step failed:", err);
      res.status(500).json({ error: "Could not update process step." });
    }
  });
  app.post("/api/admin/process-steps/reorder", requireRole(ADMIN_ROLES), async (req, res) => {
    const body = req.body;
    if (!Array.isArray(body.orderedIds)) {
      res.status(400).json({ error: "orderedIds array is required." });
      return;
    }
    try {
      await Promise.all(
        body.orderedIds.map(
          (stepId, idx) => db.update(processSteps).set({ sortOrder: idx + 1, stepNumber: idx + 1, updatedAt: /* @__PURE__ */ new Date() }).where(eq7(processSteps.id, Number(stepId)))
        )
      );
      emitRealtimeEvent("cms:updated", { scope: "process" });
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: "Failed to reorder process steps." });
    }
  });
  app.get("/api/gis/geocode", checkRateLimit2, async (req, res) => {
    const address = String(req.query.address || "").trim().slice(0, 240);
    if (!address) {
      res.status(400).json({ error: "Search query (address) is required." });
      return;
    }
    const apiKey = process.env.VITE_GOOGLE_MAPS_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({ error: "Google Maps API key is not configured on the server." });
      return;
    }
    try {
      const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
      url.searchParams.set("address", address);
      url.searchParams.set("region", "in");
      url.searchParams.set("key", apiKey);
      const upstream = await fetch(url.toString(), { signal: AbortSignal.timeout(8e3) });
      const data = await upstream.json();
      if (data.status === "OVER_QUERY_LIMIT") {
        res.status(429).json({ error: "Google Maps quota exceeded temporarily.", status: data.status });
        return;
      }
      if (data.status === "REQUEST_DENIED") {
        res.status(502).json({
          error: data.error_message || "Google Geocoding API request denied.",
          status: data.status
        });
        return;
      }
      const results = (data.results || []).filter((r) => r.geometry?.location).slice(0, 6).map((r) => ({
        formattedAddress: r.formatted_address,
        placeId: r.place_id,
        lat: r.geometry.location.lat,
        lng: r.geometry.location.lng,
        types: r.types || []
      }));
      res.json({ status: data.status || "OK", results });
    } catch (err) {
      console.error("Geocode proxy error:", err);
      res.status(502).json({ error: "Could not reach Google Geocoding service." });
    }
  });
  app.get("/api/gis/reverse-geocode", checkRateLimit2, async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      res.status(400).json({ error: "Valid lat and lng coordinates are required." });
      return;
    }
    const apiKey = process.env.VITE_GOOGLE_MAPS_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({ error: "Google Maps API key is not configured on the server." });
      return;
    }
    try {
      const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
      url.searchParams.set("latlng", `${lat},${lng}`);
      url.searchParams.set("key", apiKey);
      const upstream = await fetch(url.toString(), { signal: AbortSignal.timeout(8e3) });
      const data = await upstream.json();
      res.json({
        status: data.status || "OK",
        formattedAddress: data.results?.[0]?.formatted_address || `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
        placeId: data.results?.[0]?.place_id || null
      });
    } catch {
      res.status(502).json({ error: "Reverse geocoding failed." });
    }
  });
  app.post("/api/ai/analyze-document", checkRateLimit2, async (req, res) => {
    const b = req.body;
    const fileName = String(b.fileName || "uploaded-document").trim().slice(0, 140);
    if (!b.fileBase64) {
      res.status(400).json({ error: "Please upload a JPG, PNG, or PDF document." });
      return;
    }
    const validation = validateSurveyDocumentBuffer(b.fileBase64);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }
    const ai = getSharedGeminiClient();
    if (!ai) {
      res.status(503).json({ error: "AI service requires GEMINI_API_KEY on the server." });
      return;
    }
    const caller = await resolveUserFromRequest(req).catch(() => null);
    const cleanB64 = validation.buffer.toString("base64");
    const lang = b.language === "mr" ? "Marathi (\u092E\u0930\u093E\u0920\u0940)" : b.language === "hi" ? "Hindi (\u0939\u093F\u0928\u094D\u0926\u0940)" : "English";
    const mediaPart = validation.mimeType === "application/pdf" ? { type: "document", mime_type: "application/pdf", data: cleanB64 } : { type: "image", mime_type: validation.mimeType, data: cleanB64 };
    const userPrompt = [
      `Analyze this uploaded land surveying / site document ("${fileName}").`,
      b.notes ? `Client context note: ${String(b.notes).slice(0, 500)}` : "",
      `Respond in clear plain ${lang} with NO raw markdown symbols (no **, no ##, no code ticks).`,
      "Examine carefully: what type of document it appears to be (e.g. 7/12 extract, village map / gut map, site layout drawing, CAD/PDF blueprint, or site photograph), visible survey numbers / parcel shapes / dimensions / road access / landmarks, missing measurements or scale/north arrow/datum notes, and practical next steps for S.R. Associates field survey.",
      "STRICT HONESTY: If text, numbers, scale, or boundary lines are blurry, cut off, or absent, state explicitly that they are not clearly visible rather than guessing."
    ].filter(Boolean).join("\n");
    const disclaimer = "Preliminary AI observation only. Accurate legal demarcation, area certification, and site layout require physical Total Station or GNSS/RTK field surveying and authorized verification by S.R. Associates.";
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 35e3);
      const interaction = await Promise.race([
        ai.interactions.create({
          model: "gemini-3.5-flash-lite",
          store: false,
          generation_config: { thinking_level: "minimal" },
          system_instruction: "You are the Document & Site Analysis Specialist for S.R. Associates Land Surveyors (Daund, Pune). Extract only genuinely observable facts from the uploaded document/image/PDF and highlight missing engineering details. Do NOT use markdown syntax like ** or ## in field values. Never fabricate illegible numbers or claim legal boundary certainty.",
          input: [mediaPart, { type: "text", text: userPrompt }],
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                documentOverview: { type: "string" },
                visibleBoundaryConditions: { type: "array", items: { type: "string" } },
                identifiedFeatures: { type: "array", items: { type: "string" } },
                possibleObservations: { type: "array", items: { type: "string" } },
                missingInformation: { type: "array", items: { type: "string" } },
                recommendedNextSteps: { type: "array", items: { type: "string" } }
              },
              required: [
                "documentOverview",
                "visibleBoundaryConditions",
                "identifiedFeatures",
                "possibleObservations",
                "missingInformation",
                "recommendedNextSteps"
              ]
            }
          }
        }),
        new Promise(
          (_, reject) => controller.signal.addEventListener("abort", () => reject(new Error("DOCUMENT_ANALYSIS_TIMEOUT")))
        )
      ]).finally(() => clearTimeout(timeout));
      const rawText = (interaction.output_text || "{}").trim();
      const parsed = JSON.parse(rawText);
      const analysis = {
        fileName,
        mimeType: validation.mimeType,
        sizeBytes: validation.buffer.length,
        documentOverview: parsed.documentOverview || "Uploaded document reviewed for preliminary survey context.",
        visibleBoundaryConditions: Array.isArray(parsed.visibleBoundaryConditions) ? parsed.visibleBoundaryConditions : [],
        identifiedFeatures: Array.isArray(parsed.identifiedFeatures) ? parsed.identifiedFeatures : [],
        possibleObservations: Array.isArray(parsed.possibleObservations) ? parsed.possibleObservations : [],
        missingInformation: Array.isArray(parsed.missingInformation) ? parsed.missingInformation : [],
        recommendedNextSteps: Array.isArray(parsed.recommendedNextSteps) ? parsed.recommendedNextSteps : ["Share physical access details and schedule an S.R. Associates Total Station or GNSS/RTK field visit."],
        disclaimer
      };
      const saved = await db.insert(surveyDocumentAnalyses).values({
        userId: caller?.id ?? null,
        uploadedByUid: caller?.uid || `guest_${crypto5.randomBytes(4).toString("hex")}`,
        fileName: analysis.fileName,
        mimeType: analysis.mimeType,
        sizeBytes: analysis.sizeBytes,
        overviewJson: JSON.stringify(analysis.documentOverview),
        boundaryConditionsJson: JSON.stringify(analysis.visibleBoundaryConditions),
        featuresJson: JSON.stringify(analysis.identifiedFeatures),
        observationsJson: JSON.stringify(analysis.possibleObservations),
        missingInfoJson: JSON.stringify(analysis.missingInformation),
        nextStepsJson: JSON.stringify(analysis.recommendedNextSteps),
        disclaimer
      }).returning({ id: surveyDocumentAnalyses.id, createdAt: surveyDocumentAnalyses.createdAt });
      res.json({
        analysis: {
          id: saved[0]?.id,
          createdAt: saved[0]?.createdAt,
          ...analysis
        }
      });
    } catch (err) {
      console.error("Document analysis error:", err);
      const isTimeout = err instanceof Error && err.message.includes("TIMEOUT");
      res.status(isTimeout ? 504 : 502).json({
        error: isTimeout ? "Document analysis timed out. Please try a clearer or smaller PDF/image." : "Could not analyze uploaded document right now."
      });
    }
  });
  app.get("/api/ai/document-analyses", async (req, res) => {
    const caller = await resolveUserFromRequest(req).catch(() => null);
    if (!caller) {
      res.json({ analyses: [] });
      return;
    }
    try {
      const rows = await db.select().from(surveyDocumentAnalyses).where(eq7(surveyDocumentAnalyses.uploadedByUid, caller.uid)).orderBy(desc4(surveyDocumentAnalyses.id)).limit(12);
      res.json({
        analyses: rows.map((r) => ({
          id: r.id,
          fileName: r.fileName,
          mimeType: r.mimeType,
          sizeBytes: r.sizeBytes,
          documentOverview: JSON.parse(r.overviewJson),
          visibleBoundaryConditions: JSON.parse(r.boundaryConditionsJson),
          identifiedFeatures: JSON.parse(r.featuresJson),
          possibleObservations: JSON.parse(r.observationsJson),
          missingInformation: JSON.parse(r.missingInfoJson),
          recommendedNextSteps: JSON.parse(r.nextStepsJson),
          disclaimer: r.disclaimer,
          createdAt: r.createdAt
        }))
      });
    } catch {
      res.status(500).json({ error: "Could not load document analysis history." });
    }
  });
  const MAX_MODEL_BYTES = 16 * 1024 * 1024;
  function parseInstrumentParam(raw) {
    const val = String(raw || "").toLowerCase();
    if (val === "sokkia" || val === "leica" || val === "trimble") return val;
    return null;
  }
  function sanitizeModelFilename(raw, instrument, ext) {
    const base = raw.replace(/[/\\]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
    if (!base) return `${instrument}-model.${ext}`;
    const lower = base.toLowerCase();
    if (lower.endsWith(`.${ext}`)) return base;
    return `${base.replace(/\.(glb|gltf)$/i, "")}.${ext}`;
  }
  app.get("/api/equipment/models", async (_req, res) => {
    try {
      const rows = await db.select({
        instrument: equipmentModels.instrument,
        filename: equipmentModels.filename,
        format: equipmentModels.format,
        mimeType: equipmentModels.mimeType,
        sizeBytes: equipmentModels.sizeBytes,
        updatedAt: equipmentModels.updatedAt
      }).from(equipmentModels);
      res.setHeader("Cache-Control", "no-store");
      res.json({
        models: rows.map((row) => ({
          instrument: row.instrument,
          filename: row.filename,
          format: row.format,
          mimeType: row.mimeType,
          sizeBytes: row.sizeBytes,
          updatedAt: row.updatedAt,
          url: `/api/equipment/models/${row.instrument}?v=${new Date(row.updatedAt).getTime()}`
        }))
      });
    } catch (err) {
      console.error("List 3D models error:", err);
      res.status(500).json({ error: "Could not load 3D model records." });
    }
  });
  app.post(
    "/api/admin/equipment/model/:instrument",
    requireRole(ADMIN_ROLES),
    express.raw({
      type: () => true,
      limit: "16mb"
    }),
    async (req, res) => {
      const instrument = parseInstrumentParam(req.params.instrument);
      if (!instrument) {
        res.status(400).json({ error: "Invalid instrument identifier. Use sokkia, leica, or trimble." });
        return;
      }
      const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (buf.length < 16) {
        res.status(400).json({ error: "Uploaded file is empty or too small to be a valid 3D model." });
        return;
      }
      if (buf.length > MAX_MODEL_BYTES) {
        res.status(400).json({ error: "3D model must be 16 MB or smaller." });
        return;
      }
      const origHeader = String(req.headers["x-model-filename"] || "");
      let decodedHeader = origHeader;
      try {
        decodedHeader = decodeURIComponent(origHeader);
      } catch {
        decodedHeader = origHeader;
      }
      const origLower = decodedHeader.toLowerCase();
      const contentTypeHeader = String(req.headers["content-type"] || "").toLowerCase();
      const isGlbMagic = buf.subarray(0, 4).toString("ascii") === "glTF";
      let ext = null;
      if (isGlbMagic) {
        ext = "glb";
      } else if (origLower.endsWith(".gltf") || contentTypeHeader.includes("gltf+json") || contentTypeHeader.includes("json")) {
        try {
          const parsed = JSON.parse(buf.toString("utf8"));
          if (parsed && typeof parsed === "object" && typeof parsed.asset?.version === "string") {
            ext = "gltf";
          }
        } catch {
          ext = null;
        }
      }
      if (!ext) {
        res.status(400).json({
          error: "Invalid 3D model file. Please upload a genuine binary .glb or valid JSON .gltf file."
        });
        return;
      }
      const filename = sanitizeModelFilename(decodedHeader, instrument, ext);
      const mimeType = ext === "glb" ? "model/gltf-binary" : "model/gltf+json";
      const now = /* @__PURE__ */ new Date();
      const dataBase64 = buf.toString("base64");
      try {
        await db.insert(equipmentModels).values({
          instrument,
          filename,
          format: ext,
          mimeType,
          sizeBytes: buf.length,
          dataBase64,
          uploadedByUid: req.sqlUser?.uid || null,
          updatedAt: now
        }).onConflictDoUpdate({
          target: equipmentModels.instrument,
          set: {
            filename,
            format: ext,
            mimeType,
            sizeBytes: buf.length,
            dataBase64,
            uploadedByUid: req.sqlUser?.uid || null,
            updatedAt: now
          }
        });
        const url = `/api/equipment/models/${instrument}?v=${now.getTime()}`;
        await db.insert(adminActionLogs).values({
          adminUid: req.sqlUser.uid,
          adminEmail: req.sqlUser.email,
          action: "UPLOAD_EQUIPMENT_MODEL",
          targetType: "equipment_model",
          targetId: instrument,
          payloadSummary: `${filename} (${Math.round(buf.length / 1024)} KB, persisted in DB)`
        });
        emitRealtimeEvent("cms:updated", { scope: "equipment", instrument });
        res.json({
          ok: true,
          url,
          filename,
          sizeBytes: buf.length,
          format: ext,
          mimeType,
          updatedAt: now.toISOString(),
          instrument
        });
      } catch (err) {
        console.error("Upload 3D model error:", err);
        res.status(500).json({ error: "Could not persist uploaded 3D model to database." });
      }
    }
  );
  app.delete(
    "/api/admin/equipment/model/:instrument",
    requireRole(ADMIN_ROLES),
    async (req, res) => {
      const instrument = parseInstrumentParam(req.params.instrument);
      if (!instrument) {
        res.status(400).json({ error: "Invalid instrument identifier." });
        return;
      }
      try {
        await db.delete(equipmentModels).where(eq7(equipmentModels.instrument, instrument));
        await db.insert(adminActionLogs).values({
          adminUid: req.sqlUser.uid,
          adminEmail: req.sqlUser.email,
          action: "DELETE_EQUIPMENT_MODEL",
          targetType: "equipment_model",
          targetId: instrument,
          payloadSummary: `Deleted persisted 3D model for ${instrument}`
        });
        emitRealtimeEvent("cms:updated", { scope: "equipment", instrument });
        res.json({ ok: true });
      } catch (err) {
        console.error("Delete 3D model error:", err);
        res.status(500).json({ error: "Could not remove 3D model." });
      }
    }
  );
  app.get("/api/equipment/models/:name", async (req, res) => {
    const rawName = String(req.params.name || "").trim().toLowerCase();
    let instrument = null;
    if (rawName === "sokkia" || rawName.startsWith("sokkia-")) instrument = "sokkia";
    else if (rawName === "leica" || rawName.startsWith("leica-")) instrument = "leica";
    else if (rawName === "trimble" || rawName.startsWith("trimble-")) instrument = "trimble";
    if (!instrument) {
      res.status(404).json({ error: "Model not found." });
      return;
    }
    try {
      const rows = await db.select({
        filename: equipmentModels.filename,
        mimeType: equipmentModels.mimeType,
        format: equipmentModels.format,
        dataBase64: equipmentModels.dataBase64,
        updatedAt: equipmentModels.updatedAt
      }).from(equipmentModels).where(eq7(equipmentModels.instrument, instrument)).limit(1);
      const row = rows[0];
      if (!row || !row.dataBase64) {
        res.status(404).json({ error: "No 3D model uploaded yet for this instrument." });
        return;
      }
      const buf = Buffer.from(row.dataBase64, "base64");
      const etag = `"model-${instrument}-${new Date(row.updatedAt).getTime()}"`;
      res.setHeader("ETag", etag);
      res.setHeader("Cache-Control", "public, max-age=3600, must-revalidate");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader(
        "Content-Type",
        row.mimeType || (row.format === "glb" ? "model/gltf-binary" : "model/gltf+json")
      );
      if (req.headers["if-none-match"] === etag) {
        res.status(304).end();
        return;
      }
      res.send(buf);
    } catch (err) {
      console.error("Serve 3D model error:", err);
      res.status(500).json({ error: "Failed to retrieve 3D model." });
    }
  });
}

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var PORT = Number(process.env.PORT || 3e3);
var isProduction = process.env.NODE_ENV === "production" || path.basename(__filename) === "server.mjs";
var rateBuckets = /* @__PURE__ */ new Map();
function checkRateLimit(req, res, next) {
  const ip = req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const windowMs = 6e4;
  const maxRequests = 45;
  const timestamps = (rateBuckets.get(ip) || []).filter((t) => now - t < windowMs);
  if (timestamps.length >= maxRequests) {
    res.status(429).json({
      error: "Too many requests. Please wait a minute and try again."
    });
    return;
  }
  timestamps.push(now);
  rateBuckets.set(ip, timestamps);
  next();
}
setInterval(() => {
  const cutoff = Date.now() - 12e4;
  for (const [key, list] of rateBuckets.entries()) {
    const active = list.filter((t) => t > cutoff);
    if (active.length === 0) rateBuckets.delete(key);
    else rateBuckets.set(key, active);
  }
}, 12e4).unref();
var MAX_TRANSLATION_CACHE = 500;
var translationCache = /* @__PURE__ */ new Map();
var translationInFlight = /* @__PURE__ */ new Map();
function cacheGet(key) {
  const val = translationCache.get(key);
  if (val !== void 0) {
    translationCache.delete(key);
    translationCache.set(key, val);
  }
  return val;
}
function cacheSet(key, value) {
  if (translationCache.size >= MAX_TRANSLATION_CACHE) {
    const oldest = translationCache.keys().next().value;
    if (oldest) translationCache.delete(oldest);
  }
  translationCache.set(key, value);
}
async function createApp() {
  const app = express2();
  app.set("trust proxy", 1);
  const jsonParser = express2.json({ limit: "16mb" });
  app.use((req, res, next) => {
    if (req.path.startsWith("/api/admin/equipment/model/")) {
      next();
      return;
    }
    jsonParser(req, res, next);
  });
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
  });
  app.use("/api", checkCsrfOrigin);
  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      service: "sr-associates-platform",
      aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      dbConfigured: Boolean(process.env.SQL_HOST),
      mapsConfigured: Boolean(process.env.VITE_GOOGLE_MAPS_API_KEY?.trim()),
      pushConfigured: Boolean(process.env.VAPID_PUBLIC_KEY?.trim() && process.env.VAPID_PRIVATE_KEY?.trim()),
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  });
  registerAuthAndProfileRoutes(app);
  registerOperationsRoutes(app);
  registerRealtimeRoutes(app);
  registerCmsRoutes(app, checkRateLimit);
  app.post("/api/public/enquiries", checkRateLimit, async (req, res) => {
    try {
      const b = req.body;
      if (typeof b.honeypot === "string" && b.honeypot.trim().length > 0) {
        res.status(200).json({ ok: true, referenceId: "FILTERED" });
        return;
      }
      const clientName = String(b.name || b.clientName || "").trim().slice(0, 120);
      const phone = String(b.phone || "").trim().slice(0, 30);
      const email = typeof b.email === "string" ? b.email.trim().toLowerCase().slice(0, 160) : "";
      const surveyType = String(b.surveyType || "Boundary & Land Measurement").trim().slice(0, 120);
      const location = String(b.location || "").trim().slice(0, 240);
      if (!clientName || !phone || !location) {
        res.status(400).json({ error: "Name, mobile number, and site location are required." });
        return;
      }
      const sessionUser = await resolveUserFromRequest(req).catch(() => null);
      let targetUserId = sessionUser?.id ?? null;
      if (!targetUserId) {
        const cleanDigits = phone.replace(/\D/g, "").slice(-10) || crypto6.randomBytes(4).toString("hex");
        const guestUid = `guest_${cleanDigits}`;
        const guestEmail = email || `${guestUid}@guest.srassociates.local`;
        const existing = await db.select().from(users).where(eq8(users.uid, guestUid)).limit(1);
        if (existing.length > 0) {
          targetUserId = existing[0].id;
        } else {
          const insertedUser = await db.insert(users).values({
            uid: guestUid,
            email: guestEmail,
            displayName: clientName,
            phone,
            role: "client",
            authProvider: "guest",
            emailVerified: false
          }).onConflictDoNothing({ target: users.uid }).returning();
          if (insertedUser.length > 0) {
            targetUserId = insertedUser[0].id;
          } else {
            const byUid = await db.select().from(users).where(eq8(users.uid, guestUid)).limit(1);
            targetUserId = byUid[0]?.id ?? null;
          }
        }
      }
      if (!targetUserId) {
        res.status(500).json({ error: "Could not associate guest client record." });
        return;
      }
      const referenceId = `SR-${Date.now().toString(36).toUpperCase().slice(-5)}-${crypto6.randomBytes(1).toString("hex").toUpperCase()}`;
      const created = await db.insert(surveyRequests).values({
        referenceId,
        userId: targetUserId,
        clientName,
        phone,
        email: email || null,
        surveyType,
        location,
        lat: typeof b.lat === "number" && Number.isFinite(b.lat) ? b.lat : null,
        lng: typeof b.lng === "number" && Number.isFinite(b.lng) ? b.lng : null,
        areaValue: typeof b.areaValue === "string" ? b.areaValue.slice(0, 40) : null,
        areaUnit: typeof b.areaUnit === "string" ? b.areaUnit.slice(0, 30) : null,
        preferredDate: typeof b.preferredDate === "string" ? b.preferredDate.slice(0, 40) : null,
        urgency: ["normal", "priority", "urgent"].includes(String(b.urgency)) ? String(b.urgency) : "normal",
        propertyDesc: typeof b.propertyDesc === "string" ? b.propertyDesc.slice(0, 800) : null,
        requiredWork: typeof b.requiredWork === "string" ? b.requiredWork.slice(0, 800) : null,
        notes: typeof b.notes === "string" ? b.notes.slice(0, 2e3) : null,
        status: "pending"
      }).returning();
      emitRealtimeEvent(
        "request:created",
        { id: created[0].id, referenceId, surveyType, location, clientName },
        { privilegedOnly: true }
      );
      await db.insert(auditLogs).values({
        actorUid: sessionUser?.uid || `guest:${phone}`,
        actorEmail: email || null,
        action: "PUBLIC_SURVEY_ENQUIRY",
        entityType: "survey_requests",
        entityId: referenceId,
        details: `${surveyType} at ${location}`
      });
      res.status(201).json({ ok: true, referenceId });
    } catch (err) {
      console.error("Public enquiry error:", err);
      res.status(500).json({ error: "Could not save enquiry to database." });
    }
  });
  app.get("/api/ai/conversations", requireSession, async (req, res) => {
    try {
      const list = await db.select().from(aiConversations).where(eq8(aiConversations.ownerUid, req.sqlUser.uid)).orderBy(desc5(aiConversations.updatedAt)).limit(40);
      res.json({ conversations: list });
    } catch (err) {
      console.error("Load AI conversations error:", err);
      res.status(500).json({ error: "Could not load AI conversations." });
    }
  });
  app.post("/api/ai/conversations", requireSession, async (req, res) => {
    try {
      const b = req.body;
      const inserted = await db.insert(aiConversations).values({
        userId: req.sqlUser.id,
        ownerUid: req.sqlUser.uid,
        title: (b.title || "New SurveyGPT Consultation").slice(0, 120),
        activeAgent: (b.activeAgent || "orchestrator").slice(0, 40)
      }).returning();
      res.status(201).json({ conversation: inserted[0] });
    } catch (err) {
      console.error("Create AI conversation error:", err);
      res.status(500).json({ error: "Could not create conversation." });
    }
  });
  app.get("/api/ai/conversations/:id/messages", requireSession, async (req, res) => {
    const convId = Number(req.params.id);
    if (!Number.isFinite(convId)) {
      res.status(400).json({ error: "Invalid conversation ID." });
      return;
    }
    const conv = await db.select().from(aiConversations).where(and5(eq8(aiConversations.id, convId), eq8(aiConversations.ownerUid, req.sqlUser.uid))).limit(1);
    if (conv.length === 0) {
      res.status(404).json({ error: "Conversation not found." });
      return;
    }
    const msgs = await db.select().from(aiMessages).where(eq8(aiMessages.conversationId, convId)).orderBy(aiMessages.id);
    res.json({ conversation: conv[0], messages: msgs });
  });
  registerSurveyGptRoutes(app, checkRateLimit);
  const handleTranslate = async (req, res) => {
    const body = req.body;
    const text2 = typeof body.text === "string" ? body.text.trim() : "";
    const targetLang = body.targetLang && ["en", "hi", "mr"].includes(body.targetLang) ? body.targetLang : "";
    if (!text2 || text2.length > 14e3 || !targetLang) {
      res.status(400).json({ error: "Valid text and targetLang (en, hi, mr) are required." });
      return;
    }
    const hashKey = crypto6.createHash("sha256").update(`${targetLang}::${text2}`).digest("hex");
    const cached = cacheGet(hashKey);
    if (cached) {
      res.json({ translatedText: cached, cached: true, source: "memory", targetLang });
      return;
    }
    try {
      const dbHit = await db.select().from(aiTranslationCache).where(eq8(aiTranslationCache.hashKey, hashKey)).limit(1);
      if (dbHit.length > 0) {
        cacheSet(hashKey, dbHit[0].translatedText);
        void db.update(aiTranslationCache).set({ hitCount: sql`${aiTranslationCache.hitCount} + 1`, updatedAt: /* @__PURE__ */ new Date() }).where(eq8(aiTranslationCache.id, dbHit[0].id)).catch(() => void 0);
        res.json({ translatedText: dbHit[0].translatedText, cached: true, source: "database", targetLang });
        return;
      }
    } catch {
    }
    const ai = getSharedGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: "Translation service requires GEMINI_API_KEY in server secrets."
      });
      return;
    }
    let pending = translationInFlight.get(hashKey);
    if (!pending) {
      const langNames = {
        en: "English",
        hi: "Hindi (\u0939\u093F\u0928\u094D\u0926\u0940)",
        mr: "Marathi (\u092E\u0930\u093E\u0920\u0940)"
      };
      pending = (async () => {
        const result = await ai.interactions.create({
          model: "gemini-3.5-flash-lite",
          store: false,
          generation_config: { thinking_level: "minimal" },
          system_instruction: `Translate the provided text strictly into ${langNames[targetLang]}. Do NOT answer questions, do NOT add extra commentary, and do NOT regenerate content. Preserve ALL numbers, coordinates, phone numbers, dates, project IDs (like SR-...), URLs, email addresses, and technical surveying terms (Total Station, GNSS/RTK, Trimble GPS R12i, Leica TS16, Auto Level, GeoJSON, KML, KMZ, BS/IS/FS/HI/RL, 7/12, TILR, CAD/DXF) verbatim. Preserve markdown structure and line breaks.`,
          input: text2
        });
        const out = (result.output_text || "").trim();
        if (!out) throw new Error("Empty translation returned.");
        cacheSet(hashKey, out);
        void db.insert(aiTranslationCache).values({
          hashKey,
          targetLang,
          sourceTextPreview: text2.slice(0, 120),
          translatedText: out
        }).onConflictDoNothing({ target: aiTranslationCache.hashKey }).catch(() => void 0);
        return out;
      })();
      translationInFlight.set(hashKey, pending);
      pending.finally(() => translationInFlight.delete(hashKey));
    }
    try {
      const translatedText = await pending;
      if (typeof body.messageId === "number") {
        const fieldPatch = targetLang === "hi" ? { translationHi: translatedText } : targetLang === "mr" ? { translationMr: translatedText } : { translationEn: translatedText };
        void db.update(aiMessages).set(fieldPatch).where(eq8(aiMessages.id, body.messageId)).catch(() => void 0);
      }
      res.json({ translatedText, cached: false, targetLang });
    } catch (err) {
      res.status(502).json({
        error: `Translation failed: ${err instanceof Error ? err.message : "network error"}`
      });
    }
  };
  app.post("/api/translate", checkRateLimit, handleTranslate);
  app.post("/api/ai/translate", checkRateLimit, handleTranslate);
  app.post("/api/ai/chat/translate", checkRateLimit, handleTranslate);
  const PRIVILEGED_ROLES2 = /* @__PURE__ */ new Set(["super_admin", "admin", "staff", "surveyor"]);
  app.get("/api/sql/me", requireAuth, async (req, res) => {
    try {
      const uid = req.user.uid;
      const email = req.user.email ?? "";
      const user = await getOrCreateSqlUser(
        uid,
        email,
        typeof req.user.name === "string" ? req.user.name : null,
        Boolean(req.user.email_verified)
      );
      const preferences = await getUserPreferencesByUid(uid);
      res.json({ user, preferences });
    } catch (error) {
      console.error("Failed to sync SQL user profile:", error);
      const message = error instanceof Error ? error.message : "Database request failed.";
      res.status(500).json({ error: message });
    }
  });
  app.put("/api/sql/preferences", requireAuth, async (req, res) => {
    try {
      const uid = req.user.uid;
      const email = req.user.email ?? "";
      const user = await getOrCreateSqlUser(
        uid,
        email,
        typeof req.user.name === "string" ? req.user.name : null,
        Boolean(req.user.email_verified)
      );
      const body = req.body;
      const allowedLangs = /* @__PURE__ */ new Set(["en", "mr", "hi"]);
      const prefs = await upsertUserPreferences(user.id, {
        language: typeof body.language === "string" && allowedLangs.has(body.language) ? body.language : void 0,
        defaultAreaUnit: typeof body.defaultAreaUnit === "string" ? body.defaultAreaUnit.slice(0, 30) : void 0,
        notificationsEnabled: typeof body.notificationsEnabled === "boolean" ? body.notificationsEnabled : void 0,
        pushEnabled: typeof body.pushEnabled === "boolean" ? body.pushEnabled : void 0,
        soundEnabled: typeof body.soundEnabled === "boolean" ? body.soundEnabled : void 0,
        swipeEnabled: typeof body.swipeEnabled === "boolean" ? body.swipeEnabled : void 0,
        compactDashboard: typeof body.compactDashboard === "boolean" ? body.compactDashboard : void 0
      });
      res.json({ preferences: prefs });
    } catch (error) {
      console.error("Failed to update SQL preferences:", error);
      const message = error instanceof Error ? error.message : "Database request failed.";
      res.status(500).json({ error: message });
    }
  });
  app.get("/api/sql/overview", requireAuth, async (req, res) => {
    try {
      const uid = req.user.uid;
      const email = req.user.email ?? "";
      const user = await getOrCreateSqlUser(
        uid,
        email,
        typeof req.user.name === "string" ? req.user.name : null,
        Boolean(req.user.email_verified)
      );
      const isPrivileged = PRIVILEGED_ROLES2.has(user.role);
      const [requests, projects, quotes] = await Promise.all([
        getSurveyRequestsForUid(uid, isPrivileged),
        getSurveyProjectsForUid(uid, isPrivileged),
        getQuotationsForUid(uid, isPrivileged)
      ]);
      res.json({
        user: { id: user.id, uid: user.uid, email: user.email, role: user.role },
        requests,
        projects,
        quotations: quotes
      });
    } catch (error) {
      console.error("Failed to load SQL overview:", error);
      const message = error instanceof Error ? error.message : "Database request failed.";
      res.status(500).json({ error: message });
    }
  });
  app.post("/api/sql/requests", requireAuth, checkRateLimit, async (req, res) => {
    try {
      const uid = req.user.uid;
      const email = req.user.email ?? "";
      const user = await getOrCreateSqlUser(
        uid,
        email,
        typeof req.user.name === "string" ? req.user.name : null,
        Boolean(req.user.email_verified)
      );
      const body = req.body;
      const clientName = typeof body.clientName === "string" ? body.clientName.trim().slice(0, 120) : "";
      const phone = typeof body.phone === "string" ? body.phone.trim().slice(0, 30) : "";
      const surveyType = typeof body.surveyType === "string" ? body.surveyType.trim().slice(0, 100) : "";
      const location = typeof body.location === "string" ? body.location.trim().slice(0, 240) : "";
      if (!clientName || !phone || !surveyType || !location) {
        res.status(400).json({ error: "clientName, phone, surveyType, and location are required." });
        return;
      }
      const referenceId = typeof body.referenceId === "string" && body.referenceId.trim() ? body.referenceId.trim().slice(0, 40) : `SR-${Date.now().toString(36).toUpperCase()}-${crypto6.randomBytes(2).toString("hex").toUpperCase()}`;
      const record = await createSurveyRequestRecord({
        referenceId,
        userId: user.id,
        clientName,
        phone,
        email: typeof body.email === "string" ? body.email.trim().slice(0, 160) : email || null,
        surveyType,
        location,
        lat: typeof body.lat === "number" && Number.isFinite(body.lat) ? body.lat : null,
        lng: typeof body.lng === "number" && Number.isFinite(body.lng) ? body.lng : null,
        areaValue: typeof body.areaValue === "string" ? body.areaValue.slice(0, 40) : null,
        areaUnit: typeof body.areaUnit === "string" ? body.areaUnit.slice(0, 30) : null,
        preferredDate: typeof body.preferredDate === "string" ? body.preferredDate.slice(0, 30) : null,
        notes: typeof body.notes === "string" ? body.notes.slice(0, 2e3) : null
      });
      await recordSqlAudit({
        actorUid: uid,
        actorEmail: email || null,
        action: "CREATE_SURVEY_REQUEST",
        entityType: "survey_requests",
        entityId: referenceId,
        details: `Created survey request (${surveyType}) for ${location}`
      });
      res.status(201).json({ request: record });
    } catch (error) {
      console.error("Failed to create SQL survey request:", error);
      const message = error instanceof Error ? error.message : "Database request failed.";
      res.status(500).json({ error: message });
    }
  });
  if (!isProduction) {
    app.get("/@vite/client", (_req, res) => {
      res.setHeader("Content-Type", "application/javascript; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
      res.send(`
const sheetsMap = new Map();
const cspNonce = "document" in globalThis ? document.querySelector("meta[property=csp-nonce]")?.nonce : void 0;
let lastInsertedStyle;
function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    if (cspNonce) style.setAttribute("nonce", cspNonce);
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = void 0; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement("afterend", style);
    }
    lastInsertedStyle = style;
  } else {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
function injectQuery(url) { return url; }
class ErrorOverlay extends HTMLElement {}
export { ErrorOverlay, createHotContext, injectQuery, removeStyle, updateStyle };
`);
    });
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, host: "0.0.0.0", port: PORT, hmr: false, ws: false },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "..", "dist");
    const altDistDir = path.resolve(process.cwd(), "dist");
    const staticRoot = fs.existsSync(distDir) ? distDir : altDistDir;
    const indexHtmlPath = path.join(staticRoot, "index.html");
    if (!fs.existsSync(indexHtmlPath)) {
      throw new Error(`Production build not found at ${indexHtmlPath}. Run "npm run build" first.`);
    }
    app.use(
      express2.static(staticRoot, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith(".webmanifest")) {
            res.setHeader("Content-Type", "application/manifest+json; charset=utf-8");
            res.setHeader("Cache-Control", "no-cache");
          } else if (path.basename(filePath) === "sw.js") {
            res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
          }
        }
      })
    );
    app.use((req, res, next) => {
      if (req.method !== "GET" && req.method !== "HEAD") {
        next();
        return;
      }
      if (req.path.startsWith("/api/")) {
        res.status(404).json({ error: "API route not found." });
        return;
      }
      res.sendFile(indexHtmlPath);
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`S.R. Associates server listening on http://0.0.0.0:${PORT}`);
  });
}
createApp().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
