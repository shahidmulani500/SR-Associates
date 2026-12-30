import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  ClipboardList,
  Briefcase,
  Receipt,
  Users,
  Wrench,
  Calendar,
  MapPin,
  Bot,
  Settings,
  ShieldCheck,
  RotateCcw,
  LogIn,
  Loader2,
  Plus,
  Download,
  Save,
  CheckCircle2,
  FileText,
  Bell,
  UserCheck,
  ScrollText,
  AlertTriangle,
  Eye,
  X,
  Upload,
  Compass,
  Image as ImageIcon,
  Shield,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useApp } from '../contexts/AppContext';
import { apiFetch } from '../lib/api';
import {
  exportProjectReportJpg,
  exportProjectReportPdf,
  exportQuotationJpg,
  exportQuotationPdf,
} from '../lib/pdfReport';
import { GisMapExplorer } from '../components/gis/GisMapExplorer';
import { ResetManagementPanel } from '../components/admin/ResetManagementPanel';
import { CmsManagerPanel } from '../components/admin/CmsManagerPanel';
import type {
  GisLayer,
  Project,
  ProjectDocument,
  ProjectStatus,
  Quotation,
  ScheduleItem,
  SurveyRequest,
  UserRole,
} from '../types/platform';

type AdminTab =
  | 'overview'
  | 'website_cms'
  | 'requests'
  | 'clients'
  | 'projects'
  | 'quotations'
  | 'schedules'
  | 'team'
  | 'equipment'
  | 'gis'
  | 'documents'
  | 'ai'
  | 'notifications'
  | 'settings'
  | 'roles'
  | 'logs'
  | 'reset';

const ADMIN_TABS: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
  { id: 'overview', label: 'Overview', icon: <BarChart3 className="w-4 h-4" /> },
  { id: 'website_cms', label: 'Website CMS', icon: <ImageIcon className="w-4 h-4" /> },
  { id: 'requests', label: 'Requests', icon: <ClipboardList className="w-4 h-4" /> },
  { id: 'clients', label: 'Clients', icon: <Users className="w-4 h-4" /> },
  { id: 'projects', label: 'Projects', icon: <Briefcase className="w-4 h-4" /> },
  { id: 'quotations', label: 'Quotations', icon: <Receipt className="w-4 h-4" /> },
  { id: 'schedules', label: 'Schedules', icon: <Calendar className="w-4 h-4" /> },
  { id: 'team', label: 'Team', icon: <UserCheck className="w-4 h-4" /> },
  { id: 'equipment', label: 'Equipment', icon: <Wrench className="w-4 h-4" /> },
  { id: 'gis', label: 'GIS & Maps', icon: <MapPin className="w-4 h-4" /> },
  { id: 'documents', label: 'Documents', icon: <FileText className="w-4 h-4" /> },
  { id: 'ai', label: 'SurveyX AI', icon: <Bot className="w-4 h-4" /> },
  { id: 'notifications', label: 'Notifications', icon: <Bell className="w-4 h-4" /> },
  { id: 'settings', label: 'Company', icon: <Settings className="w-4 h-4" /> },
  { id: 'roles', label: 'Roles & RBAC', icon: <ShieldCheck className="w-4 h-4" /> },
  { id: 'logs', label: 'Audit & Logs', icon: <ScrollText className="w-4 h-4" /> },
  { id: 'reset', label: 'Maintenance', icon: <RotateCcw className="w-4 h-4" /> },
];

interface SqlAdminUser {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  phone: string | null;
  role: UserRole;
  authProvider: string;
  emailVerified: boolean;
  isActive: boolean;
  lastLoginAt?: string | null;
}

interface SqlTeamMember {
  id: number;
  name: string;
  roleTitle: string;
  phone: string;
  email?: string | null;
  specialization?: string | null;
  active: boolean;
}

interface SqlEquipmentItem {
  id: number;
  code: string;
  name: string;
  model: string;
  category: string;
  serialNumber?: string | null;
  status: string;
  lastCalibration?: string | null;
  nextCalibration?: string | null;
  notes?: string | null;
}

interface SqlServiceItem {
  id: number;
  slug: string;
  title: string;
  category: string;
  shortDesc: string;
  defaultEquipment?: string | null;
  active: boolean;
}

interface SqlPricingItem {
  id: number;
  serviceName: string;
  unitLabel: string;
  basePriceInr: number;
  ratePerUnitInr: number;
  taxPct: number;
  notes?: string | null;
}

interface SqlBusinessHour {
  id: number;
  dayOfWeek: number;
  dayName: string;
  openTime: string;
  closeTime: string;
  isClosed: boolean;
}

interface SqlMilestone {
  id: number;
  stepOrder: number;
  slug: string;
  title: string;
  status: string;
  notes?: string | null;
}

interface SqlObservation {
  id: number;
  stationName: string;
  instrumentName: string;
  easting?: number | null;
  northing?: number | null;
  elevationRl?: number | null;
  bsReading?: number | null;
  fsReading?: number | null;
  remarks?: string | null;
  recordedBy?: string | null;
  recordedAt?: string;
}

export const AdminDashboardPage: React.FC = () => {
  const {
    user,
    authReady,
    isAdmin,
    isSuperAdmin,
    theme,
    businessSettings,
    notifications,
    openAuthModal,
    saveBusinessSettings,
    requestPushPermission,
    pushToast,
  } = useApp();
  const isDarkTheme = theme === 'dark' || (theme === 'system' && typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(false);

  const [requests, setRequests] = useState<SurveyRequest[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [users, setUsers] = useState<SqlAdminUser[]>([]);
  const [team, setTeam] = useState<SqlTeamMember[]>([]);
  const [equipment, setEquipment] = useState<SqlEquipmentItem[]>([]);
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [gisLayers, setGisLayers] = useState<GisLayer[]>([]);
  const [docs, setDocs] = useState<ProjectDocument[]>([]);
  const [services, setServices] = useState<SqlServiceItem[]>([]);
  const [pricing, setPricing] = useState<SqlPricingItem[]>([]);
  const [hours, setHours] = useState<SqlBusinessHour[]>([]);
  const [aiKnowledge, setAiKnowledge] = useState<Array<{ id: number; title: string; category: string; content: string; enabled: boolean }>>([]);
  const [aiUsage, setAiUsage] = useState<Array<{ id: number; agentId: string; model: string; success: boolean; latencyMs: number; createdAt: string }>>([]);
  const [logsBundle, setLogsBundle] = useState<{
    auditLogs: Array<{ id: number; actorEmail: string; action: string; entityType: string; details: string; createdAt: string }>;
    adminActionLogs: Array<{ id: number; adminEmail: string; action: string; targetType: string; payloadSummary: string; createdAt: string }>;
    errorLogs: Array<{ id: number; route: string; source: string; message: string; createdAt: string }>;
    systemEvents: Array<{ id: number; eventType: string; severity: string; message: string; createdAt: string }>;
  }>({ auditLogs: [], adminActionLogs: [], errorLogs: [], systemEvents: [] });
  const [pushStatus, setPushStatus] = useState<{ configured: boolean; publicKey: string | null }>({ configured: false, publicKey: null });

  // Client search
  const [clientSearch, setClientSearch] = useState('');

  // Project Detail Drawer / Selected Project
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [projMilestones, setProjMilestones] = useState<SqlMilestone[]>([]);
  const [projObservations, setProjObservations] = useState<SqlObservation[]>([]);
  const [projNoteInput, setProjNoteInput] = useState('');
  const [obsStation, setObsStation] = useState('STN-1');
  const [obsInstrument, setObsInstrument] = useState('Leica Total Station 16');
  const [obsEasting, setObsEasting] = useState('');
  const [obsNorthing, setObsNorthing] = useState('');
  const [obsRl, setObsRl] = useState('');
  const [obsRemarks, setObsRemarks] = useState('');
  const [newProjTitle, setNewProjTitle] = useState('');
  const [newProjLoc, setNewProjLoc] = useState('');
  const [newProjType, setNewProjType] = useState('Boundary & Land Measurement');
  const [newProjClientId, setNewProjClientId] = useState('');

  // Quotation itemized builder
  const [newQuoteClientId, setNewQuoteClientId] = useState('');
  const [newQuoteService, setNewQuoteService] = useState('Boundary & Land Measurement');
  const [newQuoteLocation, setNewQuoteLocation] = useState('');
  const [newQuoteItems, setNewQuoteItems] = useState<Array<{ description: string; quantity: number; unit: string; unitPrice: number }>>([
    { description: 'Field Survey & Mobilization (Total Station / GNSS-RTK)', quantity: 1, unit: 'job', unitPrice: 5000 },
  ]);
  const [newQuoteTax, setNewQuoteTax] = useState('900');
  const [newQuoteSummary, setNewQuoteSummary] = useState('Total Station / GNSS-RTK field survey with dimensioned CAD & PDF report.');
  const [sendQuoteDirectly, setSendQuoteDirectly] = useState(false);

  // Schedule + conflict check
  const [schedTitle, setSchedTitle] = useState('');
  const [schedClientId, setSchedClientId] = useState('');
  const [schedDate, setSchedDate] = useState('');
  const [schedSlot, setSchedSlot] = useState('10:00 AM - 12:00 PM');
  const [schedLocation, setSchedLocation] = useState('');
  const [schedSurveyor, setSchedSurveyor] = useState('Sohel Shaikh');
  const [schedEquip, setSchedEquip] = useState('Trimble GPS R12i');
  const [schedFilter, setSchedFilter] = useState<'all' | 'active' | 'completed'>('all');
  const [conflictMsg, setConflictMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Team & Equipment forms
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffRole, setNewStaffRole] = useState('Senior Surveyor');
  const [newStaffPhone, setNewStaffPhone] = useState('');

  const [newEqName, setNewEqName] = useState('');
  const [newEqModel, setNewEqModel] = useState('');
  const [newEqCat, setNewEqCat] = useState('gnss_rtk');
  const [assignEqId, setAssignEqId] = useState('');
  const [assignProjId, setAssignProjId] = useState('');
  const [assignMemberId, setAssignMemberId] = useState('');

  // Documents preview & upload
  const [docProjectId, setDocProjectId] = useState('');
  const [docFolder, setDocFolder] = useState('survey_reports');
  const [previewDoc, setPreviewDoc] = useState<{ fileName: string; mimeType: string; contentData: string | null } | null>(null);

  // AI KB form
  const [newKbTitle, setNewKbTitle] = useState('');
  const [newKbCat, setNewKbCat] = useState('services');
  const [newKbContent, setNewKbContent] = useState('');

  // Broadcast alert form
  const [alertProjId, setAlertProjId] = useState('');
  const [alertMessage, setAlertMessage] = useState('');

  // Company / Services / Pricing Settings
  const [bizDraft, setBizDraft] = useState(businessSettings);
  const [newServiceTitle, setNewServiceTitle] = useState('');
  const [newServiceCat, setNewServiceCat] = useState('Land Surveying');
  const [newServiceDesc, setNewServiceDesc] = useState('');
  const [priceServiceName, setPriceServiceName] = useState('Boundary & Land Measurement');
  const [priceUnitLabel, setPriceUnitLabel] = useState('per plot');
  const [priceBaseInr, setPriceBaseInr] = useState('5000');

  // Log tab selector
  const [logView, setLogView] = useState<'audit' | 'admin' | 'errors' | 'events'>('audit');

  useEffect(() => {
    setBizDraft(businessSettings);
  }, [businessSettings]);

  const loadAll = useCallback(async () => {
    if (!user || !isAdmin) return;
    setLoading(true);
    try {
      const [
        reqRes,
        projRes,
        quoteRes,
        usersRes,
        teamRes,
        eqRes,
        schRes,
        gisRes,
        docRes,
        pubRes,
        aiRes,
        logRes,
        pushRes,
      ] = await Promise.all([
        apiFetch<{ requests: Array<Record<string, unknown>> }>('/api/survey-requests').catch(() => ({ requests: [] })),
        apiFetch<{ projects: Array<Record<string, unknown>> }>('/api/projects').catch(() => ({ projects: [] })),
        apiFetch<{ quotations: Array<Record<string, unknown>> }>('/api/quotations').catch(() => ({ quotations: [] })),
        apiFetch<{ users: SqlAdminUser[] }>('/api/admin/users').catch(() => ({ users: [] })),
        apiFetch<{ team: SqlTeamMember[] }>('/api/admin/team').catch(() => ({ team: [] })),
        apiFetch<{ equipment: SqlEquipmentItem[] }>('/api/admin/equipment').catch(() => ({ equipment: [] })),
        apiFetch<{ schedules: Array<Record<string, unknown>> }>('/api/admin/schedules').catch(() => ({ schedules: [] })),
        apiFetch<{ layers: Array<Record<string, unknown>> }>('/api/gis/layers').catch(() => ({ layers: [] })),
        apiFetch<{ documents: Array<Record<string, unknown>> }>('/api/documents').catch(() => ({ documents: [] })),
        fetch('/api/public/services').then((r) => r.json()).catch(() => ({})),
        apiFetch<{ sources: typeof aiKnowledge; usage: typeof aiUsage }>('/api/admin/ai-knowledge').catch(() => ({ sources: [], usage: [] })),
        apiFetch<typeof logsBundle>('/api/admin/logs').catch(() => ({ auditLogs: [], adminActionLogs: [], errorLogs: [], systemEvents: [] })),
        fetch('/api/push/public-key').then((r) => r.json()).catch(() => ({ configured: false, publicKey: null })),
      ]);

      setRequests(
        reqRes.requests.map((r) => ({
          id: String(r.id),
          referenceId: String(r.referenceId || ''),
          clientUid: String(r.userId || ''),
          clientName: String(r.clientName || ''),
          phone: String(r.phone || ''),
          email: r.email ? String(r.email) : undefined,
          surveyType: String(r.surveyType || ''),
          location: String(r.location || ''),
          lat: typeof r.lat === 'number' ? r.lat : undefined,
          lng: typeof r.lng === 'number' ? r.lng : undefined,
          areaValue: r.areaValue ? String(r.areaValue) : undefined,
          areaUnit: r.areaUnit ? String(r.areaUnit) : undefined,
          preferredDate: r.preferredDate ? String(r.preferredDate) : undefined,
          notes: r.notes ? String(r.notes) : undefined,
          status: (r.status as SurveyRequest['status']) || 'pending',
          isDemo: Boolean(r.isDemo),
        }))
      );

      const mappedProjs: Project[] = projRes.projects.map((p) => ({
        id: String(p.id),
        code: String(p.code || ''),
        title: String(p.title || ''),
        clientUid: String(p.clientUserId || ''),
        clientName: String(p.clientName || ''),
        surveyType: String(p.surveyType || ''),
        location: String(p.location || ''),
        lat: typeof p.lat === 'number' ? p.lat : undefined,
        lng: typeof p.lng === 'number' ? p.lng : undefined,
        areaText: p.areaText ? String(p.areaText) : undefined,
        status: (p.status as Project['status']) || 'intake',
        progressPct: Number(p.progressPct) || 0,
        assignedSurveyorName: p.assignedSurveyorName ? String(p.assignedSurveyorName) : undefined,
        assignedEquipment: p.assignedEquipment ? String(p.assignedEquipment) : undefined,
        scheduledDate: p.scheduledDate ? String(p.scheduledDate) : undefined,
        summary: p.summary ? String(p.summary) : undefined,
        isDemo: Boolean(p.isDemo),
      }));
      setProjects(mappedProjs);
      if (mappedProjs.length > 0 && !selectedProjectId) setSelectedProjectId(mappedProjs[0].id);
      if (mappedProjs.length > 0 && !assignProjId) setAssignProjId(mappedProjs[0].id);
      if (mappedProjs.length > 0 && !alertProjId) setAlertProjId(mappedProjs[0].id);
      if (mappedProjs.length > 0 && !docProjectId) setDocProjectId(mappedProjs[0].id);

      setQuotations(
        quoteRes.quotations.map((q) => ({
          id: String(q.id),
          quoteNumber: String(q.quoteNumber || ''),
          clientUid: String(q.clientUserId || ''),
          clientName: String(q.clientName || ''),
          projectId: q.projectId ? String(q.projectId) : undefined,
          surveyType: String(q.surveyType || ''),
          location: String(q.location || ''),
          areaText: q.areaText ? String(q.areaText) : undefined,
          subtotal: Number(q.subtotal) || 0,
          taxAmount: Number(q.taxAmount) || 0,
          totalAmount: Number(q.totalAmount) || 0,
          currency: String(q.currency || 'INR'),
          lineItemsSummary: q.workDescription ? String(q.workDescription) : undefined,
          notes: q.notes ? String(q.notes) : undefined,
          status: (q.status as Quotation['status']) || 'draft',
          humanVerified: Boolean(q.humanVerified),
          verifiedBy: q.verifiedBy ? String(q.verifiedBy) : undefined,
          aiAssisted: false,
          isDemo: Boolean(q.isDemo),
        }))
      );

      setUsers(usersRes.users);
      if (usersRes.users.length > 0) {
        if (!newQuoteClientId) setNewQuoteClientId(String(usersRes.users[0].id));
        if (!newProjClientId) setNewProjClientId(String(usersRes.users[0].id));
        if (!schedClientId) setSchedClientId(String(usersRes.users[0].id));
      }

      setTeam(teamRes.team);
      if (teamRes.team.length > 0 && !assignMemberId) setAssignMemberId(String(teamRes.team[0].id));

      setEquipment(eqRes.equipment);
      if (eqRes.equipment.length > 0 && !assignEqId) setAssignEqId(String(eqRes.equipment[0].id));

      setSchedules(
        schRes.schedules.map((s) => ({
          id: String(s.id),
          title: String(s.title || ''),
          projectId: s.projectId ? String(s.projectId) : undefined,
          clientUid: String(s.clientUserId || ''),
          surveyorName: s.surveyorName ? String(s.surveyorName) : undefined,
          equipmentName: s.equipmentName ? String(s.equipmentName) : undefined,
          visitDate: String(s.visitDate || ''),
          timeSlot: String(s.timeSlot || ''),
          location: String(s.location || ''),
          status: (s.status as ScheduleItem['status']) || 'scheduled',
          isDemo: Boolean(s.isDemo),
        }))
      );

      setGisLayers(
        gisRes.layers.map((l) => ({
          id: String(l.id),
          projectId: l.projectId ? String(l.projectId) : '',
          clientUid: String(l.clientUserId || ''),
          name: String(l.name || ''),
          sourceFormat: (l.sourceFormat as GisLayer['sourceFormat']) || 'geojson',
          verified: Boolean(l.verified),
          centerLat: Number(l.centerLat) || 18.4631,
          centerLng: Number(l.centerLng) || 74.5791,
          featureCount: Number(l.featureCount) || 0,
          geojsonData: l.geojsonData ? String(l.geojsonData) : undefined,
          equipmentUsed: l.equipmentUsed ? String(l.equipmentUsed) : undefined,
        }))
      );

      setDocs(
        docRes.documents.map((d) => ({
          id: String(d.id),
          projectId: d.projectId ? String(d.projectId) : undefined,
          clientUid: String(d.clientUserId || ''),
          uploadedByUid: String(d.uploadedByUid || ''),
          uploadedByName: String(d.uploadedByName || ''),
          folder: (d.folder as ProjectDocument['folder']) || 'land_records',
          fileName: String(d.fileName || ''),
          mimeType: String(d.mimeType || ''),
          sizeBytes: Number(d.sizeBytes) || 0,
          version: Number(d.version) || 1,
          storageType: (d.storageType as ProjectDocument['storageType']) || 'db_inline',
          clientVisible: Boolean(d.clientVisible),
          verified: Boolean(d.verified),
          summary: d.summary ? String(d.summary) : undefined,
        }))
      );

      setServices(Array.isArray(pubRes.services) ? pubRes.services : []);
      setPricing(Array.isArray(pubRes.pricing) ? pubRes.pricing : []);
      setHours(Array.isArray(pubRes.businessHours) ? pubRes.businessHours : []);
      setAiKnowledge(aiRes.sources || []);
      setAiUsage(aiRes.usage || []);
      setLogsBundle(logRes);
      setPushStatus(pushRes);
    } finally {
      setLoading(false);
    }
  }, [
    user,
    isAdmin,
    selectedProjectId,
    assignProjId,
    alertProjId,
    docProjectId,
    newQuoteClientId,
    newProjClientId,
    schedClientId,
    assignMemberId,
    assignEqId,
  ]);

  useEffect(() => {
    if (authReady && user && isAdmin) {
      void loadAll();
    }
  }, [authReady, user, isAdmin, loadAll]);

  useEffect(() => {
    const onRealtime = () => {
      if (user && isAdmin) void loadAll();
    };
    window.addEventListener('sr:realtime', onRealtime);
    return () => window.removeEventListener('sr:realtime', onRealtime);
  }, [user, isAdmin, loadAll]);

  const loadProjectDetail = useCallback(async () => {
    if (!selectedProjectId || !user || !isAdmin) return;
    try {
      const detail = await apiFetch<{
        milestones: SqlMilestone[];
        observations: SqlObservation[];
      }>(`/api/projects/${encodeURIComponent(selectedProjectId)}`);
      setProjMilestones(detail.milestones || []);
      setProjObservations(detail.observations || []);
    } catch {
      // ignore
    }
  }, [selectedProjectId, user, isAdmin]);

  useEffect(() => {
    void loadProjectDetail();
  }, [loadProjectDetail]);

  const chartData = useMemo(() => {
    const counts: Record<string, number> = {
      intake: 0,
      scheduled: 0,
      field_survey: 0,
      gis_processing: 0,
      qc_review: 0,
      completed: 0,
    };
    projects.forEach((p) => {
      counts[p.status] = (counts[p.status] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({
      stage: name.replace('_', ' '),
      count: value,
    }));
  }, [projects]);

  if (!authReady) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-paper">
        <Loader2 className="w-6 h-6 animate-spin text-peg" />
      </div>
    );
  }

  if (!user) {
    return (
      <section className="bg-paper min-h-[70vh] flex items-center justify-center px-4 py-14">
        <div className="max-w-md w-full rounded-xl border border-gridline bg-paper-pure p-8 shadow-sheet text-center space-y-4">
          <h1 className="font-display text-2xl font-bold text-navy">Admin Operations Panel</h1>
          <p className="text-sm text-ink-muted">
            Sign in with an authorized S.R. Associates administrator account to manage projects, quotations, schedules, equipment, GIS layers, and system controls.
          </p>
          <button
            type="button"
            onClick={() => openAuthModal('admin')}
            className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-navy px-5 py-3 text-sm font-semibold text-paper hover:bg-navy-soft"
          >
            <LogIn className="w-4 h-4" /> Administrator Login
          </button>
        </div>
      </section>
    );
  }

  if (!isAdmin) {
    return (
      <section className="bg-paper min-h-[65vh] flex items-center justify-center px-4 py-14">
        <div className="max-w-md w-full rounded-xl border border-peg bg-paper-pure p-7 shadow-sheet text-center space-y-3">
          <ShieldCheck className="w-9 h-9 text-peg mx-auto" />
          <h1 className="font-display text-xl font-bold text-navy">Restricted Area (403)</h1>
          <p className="text-xs text-ink-muted">
            Your account ({user.email}) does not have administrator privileges.
          </p>
        </div>
      </section>
    );
  }

  const activeProject = projects.find((p) => p.id === selectedProjectId) || null;
  const filteredUsers = users.filter((u) => {
    const q = clientSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      (u.displayName || '').toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.phone || '').toLowerCase().includes(q)
    );
  });

  const handleConvertRequest = async (r: SurveyRequest) => {
    try {
      const res = await apiFetch<{ project: { id: number; code: string } }>(
        `/api/survey-requests/${encodeURIComponent(r.id)}/convert`,
        { method: 'POST' }
      );
      pushToast(`Converted ${r.referenceId} into 9-step Project ${res.project.code}!`, 'success');
      await loadAll();
      setSelectedProjectId(String(res.project.id));
      setTab('projects');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Conversion failed.', 'error');
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjTitle.trim() || !newProjLoc.trim()) return;
    const targetClient = users.find((u) => String(u.id) === newProjClientId);
    try {
      const res = await apiFetch<{ project: { id: number; code: string } }>('/api/projects', {
        method: 'POST',
        body: JSON.stringify({
          title: newProjTitle.trim(),
          location: newProjLoc.trim(),
          surveyType: newProjType,
          clientUserId: targetClient?.id,
          clientName: targetClient?.displayName || 'Client',
        }),
      });
      setNewProjTitle('');
      setNewProjLoc('');
      pushToast(`Created project ${res.project.code}.`, 'success');
      await loadAll();
      setSelectedProjectId(String(res.project.id));
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to create project.', 'error');
    }
  };

  const handleCreateQuotation = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetClient = users.find((u) => String(u.id) === newQuoteClientId);
    if (!targetClient || !newQuoteLocation.trim()) return;
    try {
      const res = await apiFetch<{ quotation: { quoteNumber: string } }>('/api/quotations', {
        method: 'POST',
        body: JSON.stringify({
          clientUserId: targetClient.id,
          clientName: targetClient.displayName || targetClient.email,
          surveyType: newQuoteService,
          location: newQuoteLocation.trim(),
          taxAmount: Number(newQuoteTax) || 0,
          workDescription: newQuoteSummary,
          humanVerified: sendQuoteDirectly,
          status: sendQuoteDirectly ? 'sent' : 'draft',
          items: newQuoteItems,
        }),
      });
      pushToast(`Quotation ${res.quotation.quoteNumber} saved.`, 'success');
      setNewQuoteLocation('');
      await loadAll();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not save quotation.', 'error');
    }
  };

  const handleCheckConflict = async () => {
    if (!schedDate || !schedSlot) {
      pushToast('Select date and time slot first.', 'error');
      return;
    }
    try {
      const res = await apiFetch<{ available: boolean; conflicts: Array<{ title: string }> }>(
        '/api/admin/schedules/check',
        {
          method: 'POST',
          body: JSON.stringify({
            visitDate: schedDate,
            timeSlot: schedSlot,
            surveyorName: schedSurveyor,
            equipmentName: schedEquip,
          }),
        }
      );
      setConflictMsg(
        res.available
          ? { ok: true, text: 'No surveyor or equipment conflict found — slot is available!' }
          : {
              ok: false,
              text: `Conflict with ${res.conflicts.map((c) => c.title).join(', ')}. Choose another slot or team.`,
            }
      );
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Availability check failed.', 'error');
    }
  };

  const handleCreateSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schedTitle.trim() || !schedDate) return;
    try {
      await apiFetch('/api/admin/schedules', {
        method: 'POST',
        body: JSON.stringify({
          title: schedTitle.trim(),
          clientUserId: schedClientId ? Number(schedClientId) : undefined,
          visitDate: schedDate,
          timeSlot: schedSlot,
          location: schedLocation.trim() || 'Daund, Pune',
          surveyorName: schedSurveyor,
          equipmentName: schedEquip,
        }),
      });
      setSchedTitle('');
      setConflictMsg(null);
      pushToast('Site visit scheduled & client notified.', 'success');
      await loadAll();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not schedule visit.', 'error');
    }
  };

  const handleAdminDocUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_200_000) {
      pushToast('Keep uploads under 1.2 MB for fast database storage.', 'error');
      e.target.value = '';
      return;
    }
    try {
      const contentData = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read file.'));
        reader.readAsDataURL(file);
      });
      await apiFetch('/api/documents/upload', {
        method: 'POST',
        body: JSON.stringify({
          projectId: docProjectId ? Number(docProjectId) : undefined,
          fileName: file.name,
          folder: docFolder,
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
          clientVisible: true,
          contentData,
        }),
      });
      pushToast(`Uploaded & verified "${file.name}".`, 'success');
      await loadAll();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handlePreviewDoc = async (docId: string) => {
    try {
      const res = await apiFetch<{
        document: { fileName: string; mimeType: string; contentData: string | null };
      }>(`/api/documents/${encodeURIComponent(docId)}`);
      setPreviewDoc(res.document);
    } catch {
      pushToast('Could not open document preview.', 'error');
    }
  };

  return (
    <section className="bg-paper min-h-[calc(100vh-4.5rem)] py-6">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-5">
        {/* Banner */}
        <div className="rounded-2xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#0A0A0A] text-slate-900 dark:text-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm dark:shadow-none">
          <div>
            <p className="text-[11px] font-display font-semibold uppercase tracking-[0.2em] text-[#168BFF] dark:text-[#00C8FF]">
              S.R. Associates · {isSuperAdmin ? 'Super Admin' : 'Admin'} Console (17 Modules)
            </p>
            <h1 className="font-display text-2xl font-bold mt-0.5 text-slate-900 dark:text-white">
              Operations, Website CMS, Commercial &amp; GIS Control
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('website_cms')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#168BFF] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0E74E0] shrink-0"
            >
              <ImageIcon className="w-3.5 h-3.5" /> Edit Website CMS
            </button>
            <button
              type="button"
              onClick={() => void loadAll()}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-[#242424] bg-slate-50 dark:bg-[#111111] px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-white hover:border-[#168BFF] shrink-0"
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Sync Live Data
            </button>
          </div>
        </div>

        {/* 17-Tab Navigation Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {ADMIN_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold whitespace-nowrap border transition-colors ${
                tab === t.id
                  ? 'bg-[#168BFF] text-white border-[#168BFF]'
                  : 'bg-white dark:bg-[#0A0A0A] text-slate-600 dark:text-[#A1A1AA] border-slate-200 dark:border-[#242424] hover:text-slate-900 dark:hover:text-white hover:border-[#168BFF]/50'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {/* 1B. WEBSITE CMS */}
        {tab === 'website_cms' && <CmsManagerPanel />}

        {/* 1. OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
              {[
                { label: 'Survey Requests', val: requests.length },
                { label: 'Active Projects', val: projects.length },
                { label: 'Quotations', val: quotations.length },
                { label: 'Scheduled Visits', val: schedules.length },
                { label: 'Registered Users', val: users.length },
                { label: 'Documents & GIS', val: docs.length + gisLayers.length },
              ].map((k) => (
                <div key={k.label} className="rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-4 shadow-sm dark:shadow-sheet">
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-[#A1A1AA]">{k.label}</p>
                  <p className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">{k.val}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#0A0A0A] p-5 shadow-sm dark:shadow-sheet">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mb-4">Projects by Workflow Stage</h2>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke={isDarkTheme ? '#242424' : '#E2E8F0'} />
                      <XAxis dataKey="stage" tick={{ fontSize: 11, fill: isDarkTheme ? '#A1A1AA' : '#475569' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: isDarkTheme ? '#A1A1AA' : '#475569' }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: isDarkTheme ? '#0A0A0A' : '#FFFFFF',
                          borderColor: isDarkTheme ? '#242424' : '#CBD5E1',
                          color: isDarkTheme ? '#FFFFFF' : '#0F172A',
                        }}
                      />
                      <Bar dataKey="count" fill="#168BFF" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="lg:col-span-5 rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-3">
                <h2 className="font-display text-base font-bold text-navy">Recent Pending Requests</h2>
                {requests.slice(0, 5).length === 0 ? (
                  <p className="text-xs text-ink-muted">No survey requests yet.</p>
                ) : (
                  <ul className="divide-y divide-gridline text-xs">
                    {requests.slice(0, 5).map((r) => (
                      <li key={r.id} className="py-2.5 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-bold text-navy">{r.referenceId} · {r.clientName}</p>
                          <p className="text-ink-muted">{r.surveyType} — {r.location}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setTab('requests')}
                          className="rounded border border-gridline px-2 py-1 text-[11px] font-semibold text-navy hover:border-peg"
                        >
                          Review
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 2. REQUESTS */}
        {tab === 'requests' && (
          <div className="rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet overflow-x-auto">
            <h2 className="font-display text-lg font-bold text-navy mb-3">Incoming Survey &amp; Website Requests</h2>
            {requests.length === 0 ? (
              <p className="text-xs text-ink-muted">No survey requests recorded yet.</p>
            ) : (
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-gridline text-ink-subtle">
                    <th className="py-2 pr-3">Reference</th>
                    <th className="py-2 pr-3">Client</th>
                    <th className="py-2 pr-3">Service</th>
                    <th className="py-2 pr-3">Location / Area</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Workflow Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gridline">
                  {requests.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2.5 pr-3 font-bold tabular-nums text-navy">{r.referenceId}</td>
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold text-navy">{r.clientName}</p>
                        <p className="text-[11px] text-ink-subtle">{r.phone}</p>
                      </td>
                      <td className="py-2.5 pr-3">{r.surveyType}</td>
                      <td className="py-2.5 pr-3">
                        <p>{r.location}</p>
                        {r.areaValue && <p className="text-[11px] text-ink-subtle">{r.areaValue} {r.areaUnit}</p>}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className="rounded bg-paper-warm px-2 py-0.5 text-[10px] font-bold uppercase text-navy">
                          {r.status}
                        </span>
                      </td>
                      <td className="py-2.5">
                        <div className="flex flex-wrap gap-1.5">
                          {r.status !== 'converted' && (
                            <button
                              type="button"
                              onClick={() => void handleConvertRequest(r)}
                              className="rounded bg-contour px-2.5 py-1 text-[11px] font-semibold text-white"
                            >
                              Convert to Project
                            </button>
                          )}
                          {r.status === 'pending' && (
                            <>
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiFetch(`/api/survey-requests/${encodeURIComponent(r.id)}`, {
                                    method: 'PATCH',
                                    body: JSON.stringify({ status: 'approved' }),
                                  });
                                  pushToast('Request approved.', 'success');
                                  await loadAll();
                                }}
                                className="rounded border border-contour px-2.5 py-1 text-[11px] font-semibold text-contour"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiFetch(`/api/survey-requests/${encodeURIComponent(r.id)}`, {
                                    method: 'PATCH',
                                    body: JSON.stringify({ status: 'rejected' }),
                                  });
                                  pushToast('Request rejected.', 'info');
                                  await loadAll();
                                }}
                                className="rounded border border-peg px-2.5 py-1 text-[11px] font-semibold text-peg"
                              >
                                Reject
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* 3. CLIENTS DIRECTORY */}
        {tab === 'clients' && (
          <div className="rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-4 overflow-x-auto">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold text-navy">Registered Clients &amp; Accounts ({filteredUsers.length})</h2>
              <input
                value={clientSearch}
                onChange={(e) => setClientSearch(e.target.value)}
                placeholder="Search name, email or mobile…"
                className="rounded-md border border-gridline bg-paper px-3 py-1.5 text-xs text-navy min-w-[240px]"
              />
            </div>
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-gridline text-ink-subtle">
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Email</th>
                  <th className="py-2 pr-3">Phone</th>
                  <th className="py-2 pr-3">Provider</th>
                  <th className="py-2">Role / Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gridline">
                {filteredUsers.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5 pr-3 font-semibold text-navy">{u.displayName || 'User'}</td>
                    <td className="py-2.5 pr-3 text-ink-muted">{u.email}</td>
                    <td className="py-2.5 pr-3 tabular-nums">{u.phone || '—'}</td>
                    <td className="py-2.5 pr-3 uppercase text-[10px] text-ink-subtle">{u.authProvider}</td>
                    <td className="py-2.5">
                      <span className="rounded bg-paper-warm px-2 py-0.5 text-[10px] font-bold uppercase text-navy mr-1.5">
                        {u.role}
                      </span>
                      <span className={`text-[10px] font-semibold ${u.isActive ? 'text-contour' : 'text-peg'}`}>
                        {u.isActive ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 4. PROJECTS + 9-MILESTONE TRACKER + OBSERVATIONS */}
        {tab === 'projects' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-4 space-y-4">
              <form onSubmit={handleCreateProject} className="rounded-xl border border-gridline bg-paper-pure p-4 shadow-sheet space-y-2.5 text-xs">
                <h2 className="font-display text-sm font-bold text-navy">New Direct Project</h2>
                <select
                  value={newProjClientId}
                  onChange={(e) => setNewProjClientId(e.target.value)}
                  className="w-full rounded border border-gridline bg-paper px-3 py-2"
                >
                  {users.map((u) => (
                    <option key={u.id} value={String(u.id)}>
                      {u.displayName || u.email}
                    </option>
                  ))}
                </select>
                <input
                  required
                  value={newProjTitle}
                  onChange={(e) => setNewProjTitle(e.target.value)}
                  placeholder="Project title"
                  className="w-full rounded border border-gridline bg-paper px-3 py-2"
                />
                <input
                  required
                  value={newProjLoc}
                  onChange={(e) => setNewProjLoc(e.target.value)}
                  placeholder="Site location"
                  className="w-full rounded border border-gridline bg-paper px-3 py-2"
                />
                <input
                  value={newProjType}
                  onChange={(e) => setNewProjType(e.target.value)}
                  placeholder="Survey type"
                  className="w-full rounded border border-gridline bg-paper px-3 py-2"
                />
                <button type="submit" className="w-full rounded-md bg-peg px-4 py-2 text-xs font-semibold text-white">
                  <Plus className="w-3.5 h-3.5 inline mr-1" /> Create Project
                </button>
              </form>

              <div className="rounded-xl border border-gridline bg-paper-pure p-4 shadow-sheet space-y-2">
                <h3 className="font-display text-sm font-bold text-navy">All Projects ({projects.length})</h3>
                {projects.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedProjectId(p.id)}
                    className={`w-full text-left rounded-lg border p-3 text-xs transition-colors ${
                      p.id === selectedProjectId ? 'border-peg bg-peg-pale/40' : 'border-gridline bg-paper hover:border-navy/30'
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-peg">{p.code}</span>
                      <span className="font-bold text-contour tabular-nums">{p.progressPct}%</span>
                    </div>
                    <p className="font-semibold text-navy truncate mt-0.5">{p.title}</p>
                    <p className="text-[11px] text-ink-muted truncate">{p.clientName} · {p.status.replace('_', ' ')}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-8 space-y-4">
              {!activeProject ? (
                <div className="rounded-xl border border-gridline bg-paper-pure p-8 text-center text-xs text-ink-muted">
                  Select a project on the left or convert a pending survey request.
                </div>
              ) : (
                <>
                  <div className="rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-bold text-peg">{activeProject.code}</p>
                        <h3 className="font-display text-xl font-bold text-navy">{activeProject.title}</h3>
                        <p className="text-xs text-ink-muted">
                          Client: {activeProject.clientName} · {activeProject.location}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={activeProject.status}
                          onChange={async (e) => {
                            const nextStatus = e.target.value as ProjectStatus;
                            await apiFetch(`/api/projects/${encodeURIComponent(activeProject.id)}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ status: nextStatus }),
                            });
                            pushToast(`Project moved to ${nextStatus}.`, 'success');
                            await loadAll();
                          }}
                          className="rounded-md border border-gridline bg-paper px-2.5 py-1.5 text-xs font-semibold text-navy"
                        >
                          <option value="intake">Intake</option>
                          <option value="scheduled">Scheduled</option>
                          <option value="field_survey">Field Survey</option>
                          <option value="gis_processing">GIS Processing</option>
                          <option value="qc_review">QC Review</option>
                          <option value="completed">Completed</option>
                          <option value="on_hold">On Hold</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => exportProjectReportPdf(activeProject, [])}
                          className="inline-flex items-center gap-1 rounded border border-gridline px-2.5 py-1.5 text-xs font-semibold text-navy hover:border-navy"
                        >
                          <Download className="w-3.5 h-3.5" /> PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => exportProjectReportJpg(activeProject, [])}
                          className="inline-flex items-center gap-1 rounded border border-contour px-2.5 py-1.5 text-xs font-semibold text-contour hover:bg-contour hover:text-white"
                        >
                          <ImageIcon className="w-3.5 h-3.5" /> JPG
                        </button>
                      </div>
                    </div>

                    {/* Assignment Row */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-gridline text-xs">
                      <select
                        value={activeProject.assignedSurveyorName || ''}
                        onChange={async (e) => {
                          await apiFetch(`/api/projects/${encodeURIComponent(activeProject.id)}/assign`, {
                            method: 'POST',
                            body: JSON.stringify({ surveyorName: e.target.value }),
                          });
                          pushToast('Assigned surveyor updated.', 'success');
                          await loadAll();
                        }}
                        className="rounded border border-gridline bg-paper px-2.5 py-1.5"
                      >
                        <option value="">Assign Surveyor…</option>
                        {team.map((m) => (
                          <option key={m.id} value={m.name}>{m.name} ({m.roleTitle})</option>
                        ))}
                      </select>

                      <select
                        value={activeProject.assignedEquipment || ''}
                        onChange={async (e) => {
                          await apiFetch(`/api/projects/${encodeURIComponent(activeProject.id)}/assign`, {
                            method: 'POST',
                            body: JSON.stringify({ equipmentName: e.target.value }),
                          });
                          pushToast('Assigned equipment updated.', 'success');
                          await loadAll();
                        }}
                        className="rounded border border-gridline bg-paper px-2.5 py-1.5"
                      >
                        <option value="">Assign Instrument…</option>
                        {equipment.map((eq) => (
                          <option key={eq.id} value={eq.name}>{eq.name}</option>
                        ))}
                      </select>

                      <input
                        type="date"
                        value={activeProject.scheduledDate || ''}
                        onChange={async (e) => {
                          await apiFetch(`/api/projects/${encodeURIComponent(activeProject.id)}/assign`, {
                            method: 'POST',
                            body: JSON.stringify({ scheduledDate: e.target.value }),
                          });
                          await loadAll();
                        }}
                        className="rounded border border-gridline bg-paper px-2.5 py-1.5"
                      />
                    </div>

                    {/* 9-Milestone Interactive Checklist */}
                    <div className="space-y-2 pt-2 border-t border-gridline">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-navy">
                        9-Step Milestone Progress ({activeProject.progressPct}%)
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {projMilestones.map((ms) => (
                          <div key={ms.id} className="rounded-lg border border-gridline bg-paper p-2.5 text-xs space-y-1.5">
                            <p className="font-semibold text-navy">{ms.title}</p>
                            <select
                              value={ms.status}
                              onChange={async (e) => {
                                await apiFetch(`/api/projects/${encodeURIComponent(activeProject.id)}/milestones`, {
                                  method: 'PATCH',
                                  body: JSON.stringify({ milestoneId: ms.id, status: e.target.value }),
                                });
                                pushToast('Milestone updated & progress recalculated.', 'success');
                                await Promise.all([loadProjectDetail(), loadAll()]);
                              }}
                              className="w-full rounded border border-gridline bg-paper-pure px-2 py-1 text-[11px] font-semibold"
                            >
                              <option value="pending">Pending</option>
                              <option value="in_progress">In Progress</option>
                              <option value="completed">Completed</option>
                              <option value="skipped">Skipped</option>
                            </select>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Post Field Update */}
                    <div className="flex flex-wrap gap-2 items-center pt-2 border-t border-gridline">
                      <input
                        value={projNoteInput}
                        onChange={(e) => setProjNoteInput(e.target.value)}
                        placeholder="Add field update (sent to client timeline + push alert)…"
                        className="flex-1 min-w-[220px] rounded-md border border-gridline bg-paper px-3 py-2 text-xs text-navy"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          if (!projNoteInput.trim()) return;
                          await apiFetch(`/api/projects/${encodeURIComponent(activeProject.id)}/updates`, {
                            method: 'POST',
                            body: JSON.stringify({
                              stage: activeProject.status.replace('_', ' ').toUpperCase(),
                              note: projNoteInput.trim(),
                              clientVisible: true,
                            }),
                          });
                          setProjNoteInput('');
                          pushToast('Field update posted & client notified.', 'success');
                        }}
                        className="rounded-md bg-navy px-4 py-2 text-xs font-semibold text-paper"
                      >
                        Post Field Update
                      </button>
                    </div>
                  </div>

                  {/* Survey Observations Entry */}
                  <div className="rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-3">
                    <h4 className="font-display text-sm font-bold text-navy">
                      Field Survey Observations ({projObservations.length})
                    </h4>
                    <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs">
                      <input value={obsStation} onChange={(e) => setObsStation(e.target.value)} placeholder="Station (e.g. BM-1)" className="rounded border border-gridline bg-paper px-2.5 py-1.5" />
                      <input value={obsInstrument} onChange={(e) => setObsInstrument(e.target.value)} placeholder="Instrument" className="rounded border border-gridline bg-paper px-2.5 py-1.5" />
                      <input type="number" step="any" value={obsEasting} onChange={(e) => setObsEasting(e.target.value)} placeholder="Easting" className="rounded border border-gridline bg-paper px-2.5 py-1.5" />
                      <input type="number" step="any" value={obsNorthing} onChange={(e) => setObsNorthing(e.target.value)} placeholder="Northing" className="rounded border border-gridline bg-paper px-2.5 py-1.5" />
                      <input type="number" step="any" value={obsRl} onChange={(e) => setObsRl(e.target.value)} placeholder="RL (m)" className="rounded border border-gridline bg-paper px-2.5 py-1.5" />
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/projects/${encodeURIComponent(activeProject.id)}/observations`, {
                            method: 'POST',
                            body: JSON.stringify({
                              stationName: obsStation,
                              instrumentName: obsInstrument,
                              easting: obsEasting ? Number(obsEasting) : undefined,
                              northing: obsNorthing ? Number(obsNorthing) : undefined,
                              elevationRl: obsRl ? Number(obsRl) : undefined,
                              remarks: obsRemarks,
                            }),
                          });
                          setObsEasting('');
                          setObsNorthing('');
                          setObsRl('');
                          setObsRemarks('');
                          pushToast('Observation saved.', 'success');
                          await loadProjectDetail();
                        }}
                        className="rounded bg-contour px-3 py-1.5 font-semibold text-white"
                      >
                        Record
                      </button>
                    </div>
                    {projObservations.length > 0 && (
                      <div className="overflow-x-auto">
                        <table className="w-full text-[11px] text-left">
                          <thead>
                            <tr className="border-b border-gridline text-ink-subtle">
                              <th className="py-1.5 pr-3">Station</th>
                              <th className="py-1.5 pr-3">Instrument</th>
                              <th className="py-1.5 pr-3">Easting</th>
                              <th className="py-1.5 pr-3">Northing</th>
                              <th className="py-1.5">RL (m)</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gridline">
                            {projObservations.map((ob) => (
                              <tr key={ob.id}>
                                <td className="py-1.5 pr-3 font-bold text-navy">{ob.stationName}</td>
                                <td className="py-1.5 pr-3">{ob.instrumentName}</td>
                                <td className="py-1.5 pr-3 tabular-nums">{ob.easting ?? '—'}</td>
                                <td className="py-1.5 pr-3 tabular-nums">{ob.northing ?? '—'}</td>
                                <td className="py-1.5 tabular-nums">{ob.elevationRl ?? '—'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* 5. QUOTATIONS */}
        {tab === 'quotations' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <form
              onSubmit={handleCreateQuotation}
              className="lg:col-span-5 rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-3 text-xs"
            >
              <h2 className="font-display text-base font-bold text-navy">Itemized Quotation Builder</h2>
              <select
                value={newQuoteClientId}
                onChange={(e) => setNewQuoteClientId(e.target.value)}
                className="w-full rounded-md border border-gridline bg-paper px-3 py-2 text-navy"
              >
                {users.map((u) => (
                  <option key={u.id} value={String(u.id)}>
                    {u.displayName || u.email} ({u.email})
                  </option>
                ))}
              </select>
              <select
                value={newQuoteService}
                onChange={(e) => {
                  setNewQuoteService(e.target.value);
                  const rate = pricing.find((pr) => pr.serviceName === e.target.value);
                  if (rate && rate.basePriceInr > 0) {
                    setNewQuoteItems([{ description: rate.serviceName, quantity: 1, unit: rate.unitLabel, unitPrice: rate.basePriceInr }]);
                  }
                }}
                className="w-full rounded-md border border-gridline bg-paper px-3 py-2 text-navy"
              >
                {services.map((s) => (
                  <option key={s.id} value={s.title}>{s.title}</option>
                ))}
              </select>
              <input
                required
                value={newQuoteLocation}
                onChange={(e) => setNewQuoteLocation(e.target.value)}
                placeholder="Site village / taluka / plot location"
                className="w-full rounded-md border border-gridline bg-paper px-3 py-2 text-navy"
              />

              <div className="space-y-2 border-t border-gridline pt-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-navy">Line Items</span>
                  <button
                    type="button"
                    onClick={() => setNewQuoteItems((it) => [...it, { description: 'Boundary Pegging / CAD Deliverable', quantity: 1, unit: 'set', unitPrice: 1500 }])}
                    className="text-[11px] font-semibold text-peg hover:underline"
                  >
                    + Add Line Item
                  </button>
                </div>
                {newQuoteItems.map((it, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                    <input
                      value={it.description}
                      onChange={(e) => setNewQuoteItems((prev) => prev.map((x, i) => (i === idx ? { ...x, description: e.target.value } : x)))}
                      className="col-span-6 rounded border border-gridline bg-paper px-2 py-1.5"
                      placeholder="Description"
                    />
                    <input
                      type="number"
                      min={1}
                      value={it.quantity}
                      onChange={(e) => setNewQuoteItems((prev) => prev.map((x, i) => (i === idx ? { ...x, quantity: Number(e.target.value) || 1 } : x)))}
                      className="col-span-2 rounded border border-gridline bg-paper px-2 py-1.5"
                    />
                    <input
                      type="number"
                      min={0}
                      value={it.unitPrice}
                      onChange={(e) => setNewQuoteItems((prev) => prev.map((x, i) => (i === idx ? { ...x, unitPrice: Number(e.target.value) || 0 } : x)))}
                      className="col-span-3 rounded border border-gridline bg-paper px-2 py-1.5"
                    />
                    {newQuoteItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setNewQuoteItems((prev) => prev.filter((_, i) => i !== idx))}
                        className="col-span-1 text-peg font-bold"
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <input
                type="number"
                value={newQuoteTax}
                onChange={(e) => setNewQuoteTax(e.target.value)}
                placeholder="Tax / GST (INR)"
                className="w-full rounded-md border border-gridline bg-paper px-3 py-2 text-navy"
              />
              <textarea
                rows={2}
                value={newQuoteSummary}
                onChange={(e) => setNewQuoteSummary(e.target.value)}
                className="w-full rounded-md border border-gridline bg-paper px-3 py-2 text-navy"
              />
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendQuoteDirectly}
                  onChange={(e) => setSendQuoteDirectly(e.target.checked)}
                  className="accent-peg"
                />
                <span>Mark human-verified &amp; send immediately to client</span>
              </label>
              <button
                type="submit"
                className="w-full rounded-md bg-peg px-4 py-2 font-semibold text-white hover:bg-peg-hover"
              >
                <Plus className="w-3.5 h-3.5 inline mr-1" /> Save Quotation
              </button>
            </form>

            <div className="lg:col-span-7 rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-3">
              <h2 className="font-display text-base font-bold text-navy">All Quotations ({quotations.length})</h2>
              {quotations.length === 0 ? (
                <p className="text-xs text-ink-muted">No quotations created yet.</p>
              ) : (
                quotations.map((q) => (
                  <div key={q.id} className="rounded-lg border border-gridline bg-paper p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-bold text-navy">{q.quoteNumber} — {q.clientName}</p>
                      <p className="text-ink-muted">{q.surveyType} · {q.currency} {q.totalAmount.toLocaleString('en-IN')}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-paper-warm px-2 py-0.5 text-[10px] font-bold uppercase text-navy">{q.status}</span>
                      {(!q.humanVerified || q.status === 'draft' || q.status === 'revision_requested') && (
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/quotations/${encodeURIComponent(q.id)}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ status: 'sent', humanVerified: true }),
                            });
                            pushToast('Quotation verified & sent to client.', 'success');
                            await loadAll();
                          }}
                          className="rounded bg-contour px-2.5 py-1 text-[11px] font-semibold text-white"
                        >
                          <CheckCircle2 className="w-3 h-3 inline mr-1" /> Verify &amp; Send
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => exportQuotationPdf(q)}
                        className="rounded border border-gridline px-2 py-1 text-[11px] font-semibold text-navy"
                      >
                        PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => exportQuotationJpg(q)}
                        className="rounded border border-contour px-2 py-1 text-[11px] font-semibold text-contour"
                      >
                        JPG
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* 6. SCHEDULES WITH CONFLICT CHECK */}
        {tab === 'schedules' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <form onSubmit={handleCreateSchedule} className="lg:col-span-4 rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-2.5 text-xs">
              <h2 className="font-display text-base font-bold text-navy">Schedule Site Visit</h2>
              <input required value={schedTitle} onChange={(e) => setSchedTitle(e.target.value)} placeholder="Visit title" className="w-full rounded border border-gridline bg-paper px-3 py-2" />
              <select value={schedClientId} onChange={(e) => setSchedClientId(e.target.value)} className="w-full rounded border border-gridline bg-paper px-3 py-2">
                {users.map((u) => (
                  <option key={u.id} value={String(u.id)}>{u.displayName || u.email}</option>
                ))}
              </select>
              <input required type="date" value={schedDate} onChange={(e) => { setSchedDate(e.target.value); setConflictMsg(null); }} className="w-full rounded border border-gridline bg-paper px-3 py-2" />
              <input required value={schedSlot} onChange={(e) => { setSchedSlot(e.target.value); setConflictMsg(null); }} placeholder="Time slot" className="w-full rounded border border-gridline bg-paper px-3 py-2" />
              <input value={schedLocation} onChange={(e) => setSchedLocation(e.target.value)} placeholder="Site location" className="w-full rounded border border-gridline bg-paper px-3 py-2" />
              <select value={schedSurveyor} onChange={(e) => { setSchedSurveyor(e.target.value); setConflictMsg(null); }} className="w-full rounded border border-gridline bg-paper px-3 py-2">
                {team.map((m) => (
                  <option key={m.id} value={m.name}>{m.name}</option>
                ))}
              </select>
              <select value={schedEquip} onChange={(e) => { setSchedEquip(e.target.value); setConflictMsg(null); }} className="w-full rounded border border-gridline bg-paper px-3 py-2">
                {equipment.map((eq) => (
                  <option key={eq.id} value={eq.name}>{eq.name}</option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => void handleCheckConflict()}
                className="w-full rounded-md border border-navy px-3 py-2 font-semibold text-navy hover:bg-paper-warm"
              >
                Check Availability &amp; Conflicts
              </button>

              {conflictMsg && (
                <div className={`rounded p-2.5 text-[11px] flex items-start gap-2 ${conflictMsg.ok ? 'bg-contour-pale text-navy' : 'bg-peg-pale text-navy'}`}>
                  {conflictMsg.ok ? <CheckCircle2 className="w-4 h-4 text-contour shrink-0" /> : <AlertTriangle className="w-4 h-4 text-peg shrink-0" />}
                  <span>{conflictMsg.text}</span>
                </div>
              )}

              <button type="submit" className="w-full rounded-md bg-peg px-4 py-2 font-semibold text-white">
                Confirm &amp; Schedule Visit
              </button>
            </form>

            <div className="lg:col-span-8 rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-navy">Site Visits Calendar ({schedules.length})</h2>
                <div className="flex gap-1.5 text-[11px]">
                  {(['all', 'active', 'completed'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setSchedFilter(f)}
                      className={`rounded px-2.5 py-1 font-semibold uppercase ${schedFilter === f ? 'bg-navy text-paper' : 'bg-paper text-ink-muted'}`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>
              {schedules
                .filter((s) => {
                  if (schedFilter === 'active') return s.status !== 'completed' && s.status !== 'cancelled';
                  if (schedFilter === 'completed') return s.status === 'completed';
                  return true;
                })
                .map((s) => (
                  <div key={s.id} className="rounded-lg border border-gridline bg-paper p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-bold text-navy">{s.title}</p>
                      <p className="text-ink-muted">
                        {s.visitDate} · {s.timeSlot} · {s.location} · {s.surveyorName || 'Unassigned'}
                      </p>
                    </div>
                    <select
                      value={s.status}
                      onChange={async (e) => {
                        await apiFetch(`/api/admin/schedules/${encodeURIComponent(s.id)}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ status: e.target.value }),
                        });
                        await loadAll();
                      }}
                      className="rounded border border-gridline bg-paper-pure px-2 py-1 text-[11px] font-semibold text-navy"
                    >
                      <option value="scheduled">scheduled</option>
                      <option value="confirmed">confirmed</option>
                      <option value="rescheduled">rescheduled</option>
                      <option value="completed">completed</option>
                      <option value="cancelled">cancelled</option>
                    </select>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* 7. TEAM */}
        {tab === 'team' && (
          <div className="rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-4">
            <h2 className="font-display text-lg font-bold text-navy">Field Surveyors &amp; Staff Directory</h2>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
              <input value={newStaffName} onChange={(e) => setNewStaffName(e.target.value)} placeholder="Full name" className="rounded border border-gridline bg-paper px-3 py-2" />
              <input value={newStaffRole} onChange={(e) => setNewStaffRole(e.target.value)} placeholder="Role title" className="rounded border border-gridline bg-paper px-3 py-2" />
              <input value={newStaffPhone} onChange={(e) => setNewStaffPhone(e.target.value)} placeholder="Phone (+91...)" className="rounded border border-gridline bg-paper px-3 py-2" />
              <button
                type="button"
                onClick={async () => {
                  if (!newStaffName.trim() || !newStaffPhone.trim()) return;
                  await apiFetch('/api/admin/team', {
                    method: 'POST',
                    body: JSON.stringify({ name: newStaffName.trim(), roleTitle: newStaffRole.trim(), phone: newStaffPhone.trim() }),
                  });
                  setNewStaffName('');
                  setNewStaffPhone('');
                  pushToast('Team member saved.', 'success');
                  await loadAll();
                }}
                className="rounded bg-peg px-4 py-2 font-semibold text-white"
              >
                + Add Team Member
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {team.map((m) => (
                <div key={m.id} className="rounded-lg border border-gridline bg-paper p-3.5 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-bold text-navy">{m.name}</p>
                    <p className="text-ink-muted">{m.roleTitle} · {m.phone}</p>
                    {m.specialization && <p className="text-[11px] text-ink-subtle">{m.specialization}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch('/api/admin/team', {
                        method: 'POST',
                        body: JSON.stringify({ id: m.id, active: !m.active }),
                      });
                      await loadAll();
                    }}
                    className={`rounded px-2.5 py-1 text-[10px] font-bold uppercase ${m.active ? 'bg-contour-pale text-contour' : 'bg-paper-warm text-ink-subtle'}`}
                  >
                    {m.active ? 'ACTIVE' : 'INACTIVE'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 8. EQUIPMENT & CALIBRATION */}
        {tab === 'equipment' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-2.5 text-xs">
                <h2 className="font-display text-base font-bold text-navy">Add Surveying Instrument</h2>
                <input value={newEqName} onChange={(e) => setNewEqName(e.target.value)} placeholder="Instrument name" className="w-full rounded border border-gridline bg-paper px-3 py-2" />
                <input value={newEqModel} onChange={(e) => setNewEqModel(e.target.value)} placeholder="Model / specification" className="w-full rounded border border-gridline bg-paper px-3 py-2" />
                <select value={newEqCat} onChange={(e) => setNewEqCat(e.target.value)} className="w-full rounded border border-gridline bg-paper px-3 py-2">
                  <option value="gnss_rtk">GNSS / RTK</option>
                  <option value="total_station">Total Station</option>
                  <option value="auto_level">Auto Level</option>
                  <option value="accessory">Accessory</option>
                </select>
                <button
                  type="button"
                  onClick={async () => {
                    if (!newEqName.trim() || !newEqModel.trim()) return;
                    await apiFetch('/api/admin/equipment', {
                      method: 'POST',
                      body: JSON.stringify({ name: newEqName.trim(), model: newEqModel.trim(), category: newEqCat }),
                    });
                    setNewEqName('');
                    setNewEqModel('');
                    pushToast('Equipment added.', 'success');
                    await loadAll();
                  }}
                  className="w-full rounded bg-peg px-4 py-2 font-semibold text-white"
                >
                  + Register Instrument
                </button>
              </div>

              <div className="rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-2.5 text-xs">
                <h3 className="font-display text-base font-bold text-navy">Assign Instrument to Field Project</h3>
                <select value={assignEqId} onChange={(e) => setAssignEqId(e.target.value)} className="w-full rounded border border-gridline bg-paper px-3 py-2">
                  {equipment.map((eq) => (
                    <option key={eq.id} value={String(eq.id)}>{eq.name} ({eq.status})</option>
                  ))}
                </select>
                <select value={assignProjId} onChange={(e) => setAssignProjId(e.target.value)} className="w-full rounded border border-gridline bg-paper px-3 py-2">
                  <option value="">Select Project…</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>{p.code} — {p.title}</option>
                  ))}
                </select>
                <select value={assignMemberId} onChange={(e) => setAssignMemberId(e.target.value)} className="w-full rounded border border-gridline bg-paper px-3 py-2">
                  <option value="">Select Surveyor…</option>
                  {team.map((m) => (
                    <option key={m.id} value={String(m.id)}>{m.name}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={async () => {
                    if (!assignEqId) return;
                    await apiFetch('/api/admin/equipment/assign', {
                      method: 'POST',
                      body: JSON.stringify({
                        equipmentId: Number(assignEqId),
                        projectId: assignProjId ? Number(assignProjId) : undefined,
                        assignedToMemberId: assignMemberId ? Number(assignMemberId) : undefined,
                      }),
                    });
                    pushToast('Instrument dispatched & marked in_field.', 'success');
                    await loadAll();
                  }}
                  className="w-full rounded bg-navy px-4 py-2 font-semibold text-paper"
                >
                  Dispatch Instrument
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-3">
              <h2 className="font-display text-base font-bold text-navy">Instrument Inventory ({equipment.length})</h2>
              {equipment.map((eq) => (
                <div key={eq.id} className="rounded-lg border border-gridline bg-paper p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-bold text-navy"><Compass className="w-3.5 h-3.5 inline mr-1 text-peg" />{eq.name}</p>
                    <p className="text-ink-muted">{eq.model} · Code: {eq.code}</p>
                  </div>
                  <select
                    value={eq.status}
                    onChange={async (e) => {
                      await apiFetch('/api/admin/equipment', {
                        method: 'POST',
                        body: JSON.stringify({ id: eq.id, status: e.target.value }),
                      });
                      await loadAll();
                    }}
                    className="rounded border border-gridline bg-paper-pure px-2.5 py-1 text-[11px] font-semibold text-navy"
                  >
                    <option value="available">available</option>
                    <option value="in_field">in_field</option>
                    <option value="calibration">calibration</option>
                    <option value="maintenance">maintenance</option>
                  </select>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 9. GIS & MAPS */}
        {tab === 'gis' && (
          <div className="space-y-4">
            <GisMapExplorer
              layers={gisLayers}
              markers={projects
                .filter((p) => typeof p.lat === 'number' && typeof p.lng === 'number')
                .map((p) => ({
                  id: p.id,
                  label: `${p.code}: ${p.title}`,
                  lat: p.lat!,
                  lng: p.lng!,
                  subtitle: p.status,
                }))}
              onUploadLayer={async (parsed, fileName, equip) => {
                await apiFetch('/api/gis/upload', {
                  method: 'POST',
                  body: JSON.stringify({
                    projectId: projects[0] ? Number(projects[0].id) : undefined,
                    name: fileName,
                    sourceFormat: parsed.format,
                    centerLat: parsed.centerLat,
                    centerLng: parsed.centerLng,
                    featureCount: parsed.featureCount,
                    geojsonData: JSON.stringify(parsed.featureCollection).slice(0, 300000),
                    equipmentUsed: equip,
                  }),
                });
                pushToast('Verified GIS layer saved to PostgreSQL.', 'success');
                await loadAll();
              }}
              heightClass="h-[440px]"
            />

            <div className="rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-3">
              <h2 className="font-display text-base font-bold text-navy">Stored GIS Layers ({gisLayers.length})</h2>
              {gisLayers.map((l) => (
                <div key={l.id} className="rounded-lg border border-gridline bg-paper p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-bold text-navy">{l.name}</p>
                    <p className="text-ink-muted">{l.sourceFormat.toUpperCase()} · {l.featureCount} features · {l.equipmentUsed || 'GIS'}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/api/gis/layers/${encodeURIComponent(l.id)}`, {
                        method: 'PATCH',
                        body: JSON.stringify({ verified: !l.verified }),
                      });
                      pushToast(`Layer ${!l.verified ? 'verified' : 'marked pending'}.`, 'success');
                      await loadAll();
                    }}
                    className={`rounded px-3 py-1 text-[11px] font-bold ${l.verified ? 'bg-contour text-white' : 'bg-peg-pale text-peg'}`}
                  >
                    {l.verified ? 'Verified Layer' : 'Approve / Verify'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 10. DOCUMENTS & REPORTS */}
        {tab === 'documents' && (
          <div className="rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold text-navy">Document &amp; Deliverable Center ({docs.length})</h2>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <select value={docProjectId} onChange={(e) => setDocProjectId(e.target.value)} className="rounded border border-gridline bg-paper px-2.5 py-1.5">
                  <option value="">General Office Doc</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>{p.code}</option>
                  ))}
                </select>
                <select value={docFolder} onChange={(e) => setDocFolder(e.target.value)} className="rounded border border-gridline bg-paper px-2.5 py-1.5">
                  <option value="survey_reports">Survey Reports</option>
                  <option value="cad_maps">CAD &amp; Maps</option>
                  <option value="land_records">Land Records</option>
                  <option value="site_photos">Site Photos</option>
                </select>
                <label className="inline-flex items-center gap-1.5 rounded bg-peg px-3 py-1.5 font-semibold text-white cursor-pointer">
                  <Upload className="w-3.5 h-3.5" /> Upload File
                  <input type="file" onChange={handleAdminDocUpload} className="hidden" />
                </label>
              </div>
            </div>

            <div className="space-y-2">
              {docs.map((d) => (
                <div key={d.id} className="rounded-lg border border-gridline bg-paper p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-bold text-navy">{d.fileName}</p>
                    <p className="text-ink-muted">{d.folder} · {(d.sizeBytes / 1024).toFixed(1)} KB · By {d.uploadedByName}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handlePreviewDoc(d.id)}
                      className="rounded border border-gridline px-2.5 py-1 text-[11px] font-semibold text-navy"
                    >
                      <Eye className="w-3 h-3 inline mr-1" /> Preview
                    </button>
                    <a
                      href={`/api/documents/${encodeURIComponent(d.id)}/download`}
                      className="rounded border border-contour px-2.5 py-1 text-[11px] font-semibold text-contour"
                    >
                      <Download className="w-3 h-3 inline mr-1" /> Download
                    </a>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/documents/${encodeURIComponent(d.id)}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ verified: !d.verified }),
                        });
                        await loadAll();
                      }}
                      className={`rounded px-2.5 py-1 text-[11px] font-bold ${d.verified ? 'bg-contour-pale text-contour' : 'bg-peg-pale text-peg'}`}
                    >
                      {d.verified ? 'Verified' : 'Verify'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/documents/${encodeURIComponent(d.id)}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ clientVisible: !d.clientVisible }),
                        });
                        await loadAll();
                      }}
                      className="rounded border border-gridline px-2.5 py-1 text-[11px] font-semibold text-ink-muted"
                    >
                      {d.clientVisible ? 'Client Visible' : 'Internal Only'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 11. SURVEYX AI MANAGEMENT */}
        {tab === 'ai' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-3 text-xs">
              <h2 className="font-display text-base font-bold text-navy">SurveyX AI Knowledge Sources ({aiKnowledge.length})</h2>
              <input value={newKbTitle} onChange={(e) => setNewKbTitle(e.target.value)} placeholder="Knowledge title" className="w-full rounded border border-gridline bg-paper px-3 py-2" />
              <select value={newKbCat} onChange={(e) => setNewKbCat(e.target.value)} className="w-full rounded border border-gridline bg-paper px-3 py-2">
                <option value="services">Services &amp; Process</option>
                <option value="pricing">Pricing Guidance</option>
                <option value="equipment">Equipment Specs</option>
                <option value="policy">Policies &amp; Disclaimer</option>
              </select>
              <textarea rows={3} value={newKbContent} onChange={(e) => setNewKbContent(e.target.value)} placeholder="Authoritative facts injected into SurveyX AI…" className="w-full rounded border border-gridline bg-paper px-3 py-2" />
              <button
                type="button"
                onClick={async () => {
                  if (!newKbTitle.trim() || !newKbContent.trim()) return;
                  await apiFetch('/api/admin/ai-knowledge', {
                    method: 'POST',
                    body: JSON.stringify({ title: newKbTitle.trim(), category: newKbCat, content: newKbContent.trim() }),
                  });
                  setNewKbTitle('');
                  setNewKbContent('');
                  pushToast('Knowledge source added to SurveyX AI.', 'success');
                  await loadAll();
                }}
                className="rounded bg-navy px-4 py-2 font-semibold text-paper"
              >
                Save Knowledge Entry
              </button>

              <ul className="divide-y divide-gridline pt-2">
                {aiKnowledge.map((kb) => (
                  <li key={kb.id} className="py-2 flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-navy">{kb.title} <span className="text-peg">[{kb.category}]</span></p>
                      <p className="text-ink-muted line-clamp-2">{kb.content}</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch('/api/admin/ai-knowledge', {
                          method: 'POST',
                          body: JSON.stringify({ id: kb.id, enabled: !kb.enabled }),
                        });
                        await loadAll();
                      }}
                      className={`rounded px-2 py-0.5 text-[10px] font-bold ${kb.enabled ? 'bg-contour-pale text-contour' : 'bg-paper-warm text-ink-subtle'}`}
                    >
                      {kb.enabled ? 'ON' : 'OFF'}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-6 rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-3 text-xs">
              <h2 className="font-display text-base font-bold text-navy">Recent AI Agent Telemetry ({aiUsage.length})</h2>
              <div className="max-h-[420px] overflow-y-auto divide-y divide-gridline">
                {aiUsage.map((u) => (
                  <div key={u.id} className="py-2 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-navy">{u.agentId}</p>
                      <p className="text-ink-muted">{u.model} · {u.latencyMs}ms</p>
                    </div>
                    <span className={`rounded px-2 py-0.5 text-[10px] font-bold ${u.success ? 'bg-contour-pale text-contour' : 'bg-peg-pale text-peg'}`}>
                      {u.success ? 'OK' : 'ERR'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 12. NOTIFICATIONS & BROADCAST */}
        {tab === 'notifications' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
            <div className="rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-3">
              <h2 className="font-display text-base font-bold text-navy">Send Project Alert &amp; Push Notification</h2>
              <p className="text-ink-muted">
                VAPID Background Web Push: <strong>{pushStatus.configured ? 'Configured & Active' : 'In-App / SSE Live Alerts Active'}</strong>
              </p>
              <button
                type="button"
                onClick={() => void requestPushPermission()}
                className="rounded border border-contour px-3 py-1.5 font-semibold text-contour"
              >
                Enable Push on This Admin Browser
              </button>
              <select value={alertProjId} onChange={(e) => setAlertProjId(e.target.value)} className="w-full rounded border border-gridline bg-paper px-3 py-2">
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.code} — {p.clientName}</option>
                ))}
              </select>
              <textarea
                rows={3}
                value={alertMessage}
                onChange={(e) => setAlertMessage(e.target.value)}
                placeholder="Write a client-visible update (triggers real-time SSE + notification bell + push)…"
                className="w-full rounded border border-gridline bg-paper px-3 py-2"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!alertProjId || !alertMessage.trim()) return;
                  await apiFetch(`/api/projects/${encodeURIComponent(alertProjId)}/updates`, {
                    method: 'POST',
                    body: JSON.stringify({ stage: 'CLIENT ALERT', note: alertMessage.trim(), clientVisible: true }),
                  });
                  setAlertMessage('');
                  pushToast('Real-time notification dispatched to client.', 'success');
                }}
                className="rounded bg-peg px-4 py-2 font-semibold text-white"
              >
                Dispatch Client Alert
              </button>
            </div>

            <div className="rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-2">
              <h2 className="font-display text-base font-bold text-navy">Admin Notification Feed ({notifications.length})</h2>
              {notifications.slice(0, 12).map((n) => (
                <div key={n.id} className="rounded border border-gridline bg-paper p-2.5">
                  <p className="font-bold text-navy">{n.title}</p>
                  <p className="text-ink-muted">{n.message}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 13. COMPANY SETTINGS, HOURS, SERVICES & PRICING */}
        {tab === 'settings' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await saveBusinessSettings(bizDraft);
              }}
              className="lg:col-span-6 rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-3"
            >
              <h2 className="font-display text-base font-bold text-navy">Company Information</h2>
              <input value={bizDraft.companyName} onChange={(e) => setBizDraft({ ...bizDraft, companyName: e.target.value })} placeholder="Company Name" className="w-full rounded border border-gridline bg-paper px-3 py-2" />
              <input value={bizDraft.tagline} onChange={(e) => setBizDraft({ ...bizDraft, tagline: e.target.value })} placeholder="Tagline" className="w-full rounded border border-gridline bg-paper px-3 py-2" />
              <div className="grid grid-cols-2 gap-2">
                <input value={bizDraft.phone} onChange={(e) => setBizDraft({ ...bizDraft, phone: e.target.value })} placeholder="Phone" className="rounded border border-gridline bg-paper px-3 py-2" />
                <input value={bizDraft.email} onChange={(e) => setBizDraft({ ...bizDraft, email: e.target.value })} placeholder="Email" className="rounded border border-gridline bg-paper px-3 py-2" />
              </div>
              <input value={bizDraft.address} onChange={(e) => setBizDraft({ ...bizDraft, address: e.target.value })} placeholder="Office Address" className="w-full rounded border border-gridline bg-paper px-3 py-2" />
              <input value={bizDraft.workingHours} onChange={(e) => setBizDraft({ ...bizDraft, workingHours: e.target.value })} placeholder="Working Hours" className="w-full rounded border border-gridline bg-paper px-3 py-2" />
              <textarea rows={2} value={bizDraft.disclaimer} onChange={(e) => setBizDraft({ ...bizDraft, disclaimer: e.target.value })} placeholder="Disclaimer" className="w-full rounded border border-gridline bg-paper px-3 py-2" />
              <button type="submit" className="inline-flex items-center gap-1.5 rounded bg-peg px-4 py-2 font-semibold text-white">
                <Save className="w-3.5 h-3.5" /> Save Company Profile
              </button>
            </form>

            <div className="lg:col-span-6 space-y-4">
              <div className="rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-2.5">
                <h3 className="font-display text-base font-bold text-navy">Service Catalogue &amp; Pricing Rates</h3>
                <div className="grid grid-cols-3 gap-2">
                  <input value={priceServiceName} onChange={(e) => setPriceServiceName(e.target.value)} placeholder="Service" className="rounded border border-gridline bg-paper px-2 py-1.5" />
                  <input value={priceUnitLabel} onChange={(e) => setPriceUnitLabel(e.target.value)} placeholder="Unit" className="rounded border border-gridline bg-paper px-2 py-1.5" />
                  <input type="number" value={priceBaseInr} onChange={(e) => setPriceBaseInr(e.target.value)} placeholder="Base INR" className="rounded border border-gridline bg-paper px-2 py-1.5" />
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch('/api/admin/pricing', {
                      method: 'POST',
                      body: JSON.stringify({ serviceName: priceServiceName, unitLabel: priceUnitLabel, basePriceInr: Number(priceBaseInr) || 0 }),
                    });
                    pushToast('Service pricing updated.', 'success');
                    await loadAll();
                  }}
                  className="rounded bg-navy px-3 py-1.5 font-semibold text-paper"
                >
                  Save Rate
                </button>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-gridline">
                  <input value={newServiceTitle} onChange={(e) => setNewServiceTitle(e.target.value)} placeholder="New service title" className="rounded border border-gridline bg-paper px-2 py-1.5" />
                  <input value={newServiceCat} onChange={(e) => setNewServiceCat(e.target.value)} placeholder="Category" className="rounded border border-gridline bg-paper px-2 py-1.5" />
                  <input value={newServiceDesc} onChange={(e) => setNewServiceDesc(e.target.value)} placeholder="Short description" className="rounded border border-gridline bg-paper px-2 py-1.5" />
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    if (!newServiceTitle.trim() || !newServiceDesc.trim()) return;
                    await apiFetch('/api/admin/services', {
                      method: 'POST',
                      body: JSON.stringify({ title: newServiceTitle.trim(), category: newServiceCat, shortDesc: newServiceDesc.trim() }),
                    });
                    setNewServiceTitle('');
                    setNewServiceDesc('');
                    pushToast('Service added to catalogue.', 'success');
                    await loadAll();
                  }}
                  className="rounded bg-contour px-3 py-1.5 font-semibold text-white"
                >
                  + Add Service
                </button>
              </div>

              <div className="rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-2">
                <h3 className="font-display text-base font-bold text-navy">Working Hours by Day</h3>
                {hours.map((h) => (
                  <div key={h.dayOfWeek} className="flex items-center justify-between gap-2 border-b border-gridline py-1.5">
                    <span className="font-semibold text-navy w-24">{h.dayName}</span>
                    <span>{h.isClosed ? 'Closed' : `${h.openTime} – ${h.closeTime}`}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch('/api/admin/business-hours', {
                          method: 'PATCH',
                          body: JSON.stringify({ dayOfWeek: h.dayOfWeek, isClosed: !h.isClosed }),
                        });
                        await loadAll();
                      }}
                      className="rounded border border-gridline px-2 py-0.5 text-[10px] font-bold"
                    >
                      {h.isClosed ? 'Re-open' : 'Mark Closed'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 14. ROLES & PERMISSIONS */}
        {tab === 'roles' && (
          <div className="rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-4 overflow-x-auto text-xs">
            <div className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-peg" />
              <h2 className="font-display text-lg font-bold text-navy">User Roles &amp; Access Control (RBAC)</h2>
            </div>
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-gridline text-ink-subtle">
                  <th className="py-2 pr-3">Account</th>
                  <th className="py-2 pr-3">Email</th>
                  <th className="py-2 pr-3">Role</th>
                  <th className="py-2">Active State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gridline">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5 pr-3 font-semibold text-navy">{u.displayName || 'User'}</td>
                    <td className="py-2.5 pr-3 text-ink-muted">{u.email}</td>
                    <td className="py-2.5 pr-3">
                      <select
                        disabled={u.uid === user.uid || (!isSuperAdmin && u.role === 'super_admin')}
                        value={u.role}
                        onChange={async (e) => {
                          await apiFetch(`/api/admin/users/${u.id}/role`, {
                            method: 'PATCH',
                            body: JSON.stringify({ role: e.target.value }),
                          });
                          pushToast('User role updated.', 'success');
                          await loadAll();
                        }}
                        className="rounded border border-gridline bg-paper px-2 py-1 font-semibold text-navy disabled:opacity-60"
                      >
                        <option value="client">client</option>
                        <option value="surveyor">surveyor</option>
                        <option value="staff">staff</option>
                        <option value="project_manager">project_manager</option>
                        <option value="admin">admin</option>
                        {isSuperAdmin && <option value="super_admin">super_admin</option>}
                      </select>
                    </td>
                    <td className="py-2.5">
                      <button
                        type="button"
                        disabled={u.uid === user.uid}
                        onClick={async () => {
                          await apiFetch(`/api/admin/users/${u.id}/role`, {
                            method: 'PATCH',
                            body: JSON.stringify({ isActive: !u.isActive }),
                          });
                          await loadAll();
                        }}
                        className={`rounded px-2.5 py-1 text-[10px] font-bold ${u.isActive ? 'bg-contour-pale text-contour' : 'bg-peg-pale text-peg'} disabled:opacity-50`}
                      >
                        {u.isActive ? 'ACTIVE' : 'DISABLED'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 15. AUDIT & MONITORING LOGS */}
        {tab === 'logs' && (
          <div className="rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-navy">Security, Audit &amp; Error Logs</h2>
              <div className="flex gap-1.5">
                {(
                  [
                    { id: 'audit', label: `Audit (${logsBundle.auditLogs.length})` },
                    { id: 'admin', label: `Admin (${logsBundle.adminActionLogs.length})` },
                    { id: 'errors', label: `Errors (${logsBundle.errorLogs.length})` },
                    { id: 'events', label: `Events (${logsBundle.systemEvents.length})` },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setLogView(t.id)}
                    className={`rounded px-3 py-1.5 font-semibold ${logView === t.id ? 'bg-navy text-paper' : 'bg-paper text-ink-muted'}`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="max-h-[460px] overflow-y-auto divide-y divide-gridline">
              {logView === 'audit' &&
                logsBundle.auditLogs.map((l) => (
                  <div key={l.id} className="py-2">
                    <span className="font-bold text-navy">{l.action}</span> · <span className="text-peg">{l.actorEmail}</span> — {l.details}
                  </div>
                ))}
              {logView === 'admin' &&
                logsBundle.adminActionLogs.map((l) => (
                  <div key={l.id} className="py-2">
                    <span className="font-bold text-navy">{l.action}</span> · <span className="text-peg">{l.adminEmail}</span> — {l.targetType} ({l.payloadSummary})
                  </div>
                ))}
              {logView === 'errors' &&
                logsBundle.errorLogs.map((l) => (
                  <div key={l.id} className="py-2 text-peg">
                    <strong>[{l.source}] {l.route}</strong>: {l.message}
                  </div>
                ))}
              {logView === 'events' &&
                logsBundle.systemEvents.map((l) => (
                  <div key={l.id} className="py-2">
                    <span className="font-bold text-navy">[{l.severity}] {l.eventType}</span>: {l.message}
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* 16. SYSTEM MAINTENANCE / PROTECTED RESET */}
        {tab === 'reset' && <ResetManagementPanel onResetDone={() => void loadAll()} />}
      </div>

      {/* Document Preview Modal */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-deep/75 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl rounded-xl border border-gridline bg-paper-pure overflow-hidden shadow-instrument">
            <div className="flex items-center justify-between px-4 py-3 bg-navy text-paper">
              <span className="font-display font-bold text-sm truncate">{previewDoc.fileName}</span>
              <button type="button" onClick={() => setPreviewDoc(null)} className="p-1 hover:bg-paper/10 rounded">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 max-h-[75vh] overflow-auto flex items-center justify-center bg-paper">
              {!previewDoc.contentData ? (
                <p className="text-xs text-ink-muted py-12">Metadata-only record — no binary preview available.</p>
              ) : previewDoc.mimeType.startsWith('image/') ? (
                <img src={previewDoc.contentData} alt={previewDoc.fileName} className="max-h-[65vh] rounded" />
              ) : previewDoc.mimeType === 'application/pdf' ? (
                <iframe src={previewDoc.contentData} title={previewDoc.fileName} className="w-full h-[65vh] rounded border border-gridline" />
              ) : (
                <p className="text-xs text-ink-muted py-8">Preview stored as {previewDoc.mimeType}. Use Download to open locally.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
