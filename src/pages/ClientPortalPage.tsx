import React, { useCallback, useEffect, useState } from 'react';
import {
  Briefcase,
  ClipboardList,
  Receipt,
  FileText,
  Calendar,
  Settings,
  MapPin,
  Download,
  CheckCircle2,
  XCircle,
  Upload,
  Bell,
  Save,
  Sparkles,
  Loader2,
  Eye,
  EyeOff,
  X,
  Image as ImageIcon,
  MessageSquarePlus,
  Lock,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useApp } from '../contexts/AppContext';
import { useSwipe } from '../hooks/useSwipe';
import { apiFetch } from '../lib/api';
import {
  exportProjectReportJpg,
  exportProjectReportPdf,
  exportQuotationJpg,
  exportQuotationPdf,
} from '../lib/pdfReport';
import { AREA_UNITS, type AreaUnit } from '../lib/units';
import { GisMapExplorer } from '../components/gis/GisMapExplorer';
import { GuestPortalWorkspace } from '../components/portal/GuestPortalWorkspace';
import type { ParsedGisResult } from '../lib/gisParser';
import type {
  DashboardLayoutPreference,
  DocFolder,
  GisLayer,
  MapStylePreference,
  Project,
  ProjectDocument,
  ProjectUpdate,
  Quotation,
  ScheduleItem,
  SurveyRequest,
  ThemePreference,
} from '../types/platform';
import type { LocaleCode } from '../content';

type PortalTab = 'overview' | 'requests' | 'projects' | 'quotations' | 'maps' | 'schedule' | 'settings';

const TAB_LIST: Array<{ id: PortalTab; label: string; icon: React.ReactNode }> = [
  { id: 'overview', label: 'Overview', icon: <Briefcase className="w-4 h-4" /> },
  { id: 'requests', label: 'Requests', icon: <ClipboardList className="w-4 h-4" /> },
  { id: 'projects', label: 'Projects', icon: <FileText className="w-4 h-4" /> },
  { id: 'quotations', label: 'Quotations', icon: <Receipt className="w-4 h-4" /> },
  { id: 'maps', label: 'GIS & Maps', icon: <MapPin className="w-4 h-4" /> },
  { id: 'schedule', label: 'Schedule', icon: <Calendar className="w-4 h-4" /> },
  { id: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
];

const ACCENT_PRESETS = [
  { name: 'Survey Peg Orange', hex: '#E85D04' },
  { name: 'Contour Green', hex: '#2E6F4E' },
  { name: 'Blueprint Blue', hex: '#2563EB' },
  { name: 'Survey Teal', hex: '#0F766E' },
  { name: 'Cadet Indigo', hex: '#6D28D9' },
];

interface MilestoneRow {
  id: number;
  stepOrder: number;
  slug: string;
  title: string;
  status: string;
  notes?: string | null;
}

export const ClientPortalPage: React.FC = () => {
  const {
    user,
    profile,
    authReady,
    isAdmin,
    userSettings,
    settingsLoaded,
    settingsSaving,
    saveUserSettings,
    saveProfile,
    setAccountPassword,
    requestPushPermission,
    pushToast,
  } = useApp();

  const [activeTab, setActiveTab] = useState<PortalTab>('overview');
  const [loading, setLoading] = useState(false);

  const [requests, setRequests] = useState<SurveyRequest[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);

  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [milestones, setMilestones] = useState<MilestoneRow[]>([]);
  const [projectUpdates, setProjectUpdates] = useState<ProjectUpdate[]>([]);
  const [projectDocs, setProjectDocs] = useState<ProjectDocument[]>([]);
  const [gisLayers, setGisLayers] = useState<GisLayer[]>([]);

  // In-app Document Preview Modal
  const [previewDoc, setPreviewDoc] = useState<{
    fileName: string;
    mimeType: string;
    contentData: string | null;
  } | null>(null);

  // Revision modal state
  const [revisionQuoteId, setRevisionQuoteId] = useState<string | null>(null);
  const [revisionReason, setRevisionReason] = useState('');

  // New Survey Request form
  const [reqType, setReqType] = useState('Boundary & Land Measurement');
  const [reqLocation, setReqLocation] = useState('');
  const [reqPhone, setReqPhone] = useState('');
  const [reqArea, setReqArea] = useState('');
  const [reqUnit, setReqUnit] = useState<AreaUnit>('guntha');
  const [reqDate, setReqDate] = useState('');
  const [reqUrgency, setReqUrgency] = useState<'normal' | 'priority' | 'urgent'>('normal');
  const [reqPropertyDesc, setReqPropertyDesc] = useState('');
  const [reqRequiredWork, setReqRequiredWork] = useState('');
  const [reqNotes, setReqNotes] = useState('');
  const [reqLat, setReqLat] = useState<number | undefined>();
  const [reqLng, setReqLng] = useState<number | undefined>();
  const [submittingReq, setSubmittingReq] = useState(false);

  // Document upload folder
  const [uploadFolder, setUploadFolder] = useState<DocFolder>('land_records');

  // Permanent Settings Form State (hydrated strictly from PostgreSQL, with dirty tracking)
  const [prefLang, setPrefLang] = useState<LocaleCode>('en');
  const [prefTheme, setPrefTheme] = useState<ThemePreference>('light');
  const [prefAccent, setPrefAccent] = useState('#E85D04');
  const [prefUnit, setPrefUnit] = useState<AreaUnit>('guntha');
  const [prefNotif, setPrefNotif] = useState(true);
  const [prefPush, setPrefPush] = useState(false);
  const [prefSound, setPrefSound] = useState(false);
  const [prefSoundVol, setPrefSoundVol] = useState(65);
  const [prefSwipe, setPrefSwipe] = useState(true);
  const [prefCompact, setPrefCompact] = useState(false);
  const [prefMapStyle, setPrefMapStyle] = useState<MapStylePreference>('street');
  const [prefLayout, setPrefLayout] = useState<DashboardLayoutPreference>('standard');
  const [profName, setProfName] = useState('');
  const [profPhone, setProfPhone] = useState('');
  const [profVillage, setProfVillage] = useState('');
  const [profAddress, setProfAddress] = useState('');
  const [profCity, setProfCity] = useState('');
  const [dirtySettings, setDirtySettings] = useState(false);
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  useEffect(() => {
    if (settingsLoaded && userSettings) {
      setPrefLang(userSettings.language);
      setPrefTheme(userSettings.theme || 'light');
      setPrefAccent(userSettings.accentColor || '#E85D04');
      setPrefUnit(userSettings.defaultAreaUnit);
      setPrefNotif(userSettings.notificationsEnabled);
      setPrefPush(userSettings.pushEnabled);
      setPrefSound(userSettings.soundEnabled);
      setPrefSoundVol(userSettings.soundVolume ?? 65);
      setPrefSwipe(userSettings.swipeEnabled);
      setPrefCompact(userSettings.compactDashboard);
      setPrefMapStyle(userSettings.mapStyle || 'street');
      setPrefLayout(userSettings.dashboardLayout || 'standard');
      setReqUnit(userSettings.defaultAreaUnit);
      setDirtySettings(false);
    }
  }, [settingsLoaded, userSettings]);

  useEffect(() => {
    if (profile) {
      setProfName(profile.displayName || '');
      setProfPhone(profile.phone || '');
      setProfVillage(profile.companyOrVillage || '');
      setProfAddress(profile.address || '');
      setProfCity(profile.city || '');
      if (!reqPhone && profile.phone) setReqPhone(profile.phone);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  const loadPortalData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [reqRes, projRes, quoRes, schRes] = await Promise.all([
        apiFetch<{ requests: Array<Record<string, unknown>> }>('/api/survey-requests'),
        apiFetch<{ projects: Array<Record<string, unknown>> }>('/api/projects'),
        apiFetch<{ quotations: Array<Record<string, unknown>> }>('/api/quotations'),
        apiFetch<{ schedules: Array<Record<string, unknown>> }>('/api/schedules'),
      ]);

      const mappedReqs: SurveyRequest[] = reqRes.requests.map((r) => ({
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
        createdAt: r.createdAt,
      }));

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

      const mappedQuotes: Quotation[] = quoRes.quotations.map((q) => ({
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
      }));

      const mappedScheds: ScheduleItem[] = schRes.schedules.map((s) => ({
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
      }));

      setRequests(mappedReqs);
      setProjects(mappedProjs);
      setQuotations(mappedQuotes);
      setSchedules(mappedScheds);
      if (mappedProjs.length > 0 && !selectedProjectId) {
        setSelectedProjectId(mappedProjs[0].id);
      }
    } catch (err) {
      console.error('Portal load error:', err);
    } finally {
      setLoading(false);
    }
  }, [user, selectedProjectId]);

  const loadSelectedProjectDetails = useCallback(async () => {
    if (!user || !selectedProjectId) return;
    try {
      const detail = await apiFetch<{
        milestones: MilestoneRow[];
        updates: Array<Record<string, unknown>>;
        documents: Array<Record<string, unknown>>;
        gisLayers: Array<Record<string, unknown>>;
      }>(`/api/projects/${encodeURIComponent(selectedProjectId)}`);

      setMilestones(detail.milestones || []);
      setProjectUpdates(
        (detail.updates || []).map((u) => ({
          id: String(u.id),
          authorUid: String(u.authorUid || ''),
          authorName: String(u.authorName || ''),
          stage: String(u.stage || 'UPDATE'),
          note: String(u.note || ''),
          coordinatesNote: u.coordinatesNote ? String(u.coordinatesNote) : undefined,
          clientVisible: Boolean(u.clientVisible),
        }))
      );
      setProjectDocs(
        (detail.documents || []).map((d) => ({
          id: String(d.id),
          fileName: String(d.fileName || ''),
          folder: (d.folder as DocFolder) || 'land_records',
          mimeType: String(d.mimeType || 'application/octet-stream'),
          sizeBytes: Number(d.sizeBytes) || 0,
          version: Number(d.version) || 1,
          uploadedByUid: String(d.uploadedByUid || ''),
          uploadedByName: String(d.uploadedByName || ''),
          clientVisible: Boolean(d.clientVisible),
          verified: Boolean(d.verified),
          storageType: d.storageType === 'db_inline' ? 'inline_preview' : 'metadata_only',
        }))
      );
      setGisLayers(
        (detail.gisLayers || []).map((g) => ({
          id: String(g.id),
          projectId: g.projectId ? String(g.projectId) : undefined,
          name: String(g.name || ''),
          sourceFormat: (g.sourceFormat as GisLayer['sourceFormat']) || 'geojson',
          verified: Boolean(g.verified),
          centerLat: Number(g.centerLat) || 18.46,
          centerLng: Number(g.centerLng) || 74.58,
          featureCount: Number(g.featureCount) || 0,
          geojsonData: g.geojsonData ? String(g.geojsonData) : undefined,
          equipmentUsed: g.equipmentUsed ? String(g.equipmentUsed) : undefined,
          uploadedByName: g.uploadedByName ? String(g.uploadedByName) : undefined,
        }))
      );
    } catch {
      // ignore transient fetch errors
    }
  }, [user, selectedProjectId]);

  useEffect(() => {
    if (authReady && user) {
      void loadPortalData();
    }
  }, [authReady, user, loadPortalData]);

  useEffect(() => {
    void loadSelectedProjectDetails();
  }, [loadSelectedProjectDetails]);

  // Real-time SSE Sync Listener
  useEffect(() => {
    if (!user) return;
    const onRealtime = () => {
      void loadPortalData();
      void loadSelectedProjectDetails();
    };
    window.addEventListener('sr:realtime', onRealtime);
    return () => window.removeEventListener('sr:realtime', onRealtime);
  }, [user, loadPortalData, loadSelectedProjectDetails]);

  const swipeHandlers = useSwipe({
    enabled: userSettings?.swipeEnabled !== false,
    onSwipeLeft: () => {
      const idx = TAB_LIST.findIndex((t) => t.id === activeTab);
      if (idx < TAB_LIST.length - 1) setActiveTab(TAB_LIST[idx + 1].id);
    },
    onSwipeRight: () => {
      const idx = TAB_LIST.findIndex((t) => t.id === activeTab);
      if (idx > 0) setActiveTab(TAB_LIST[idx - 1].id);
    },
  });

  if (!authReady) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-paper">
        <Loader2 className="w-6 h-6 animate-spin text-peg" />
      </div>
    );
  }

  if (!user) {
    return <GuestPortalWorkspace />;
  }

  const selectedProject = projects.find((p) => p.id === selectedProjectId) || null;
  const isCompact = userSettings?.dashboardLayout === 'compact' || userSettings?.compactDashboard;

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqLocation.trim() || !reqPhone.trim()) {
      pushToast('Please enter site location and mobile number.', 'error');
      return;
    }
    setSubmittingReq(true);
    try {
      const res = await apiFetch<{ request: { referenceId: string } }>('/api/survey-requests', {
        method: 'POST',
        body: JSON.stringify({
          clientName: profile?.displayName || user.displayName || 'Client',
          phone: reqPhone.trim(),
          email: user.email || '',
          surveyType: reqType,
          location: reqLocation.trim(),
          lat: reqLat,
          lng: reqLng,
          areaValue: reqArea.trim(),
          areaUnit: reqUnit,
          preferredDate: reqDate.trim(),
          urgency: reqUrgency,
          propertyDesc: reqPropertyDesc.trim(),
          requiredWork: reqRequiredWork.trim(),
          notes: reqNotes.trim(),
        }),
      });
      pushToast(`Survey request ${res.request.referenceId} submitted!`, 'success');
      setReqLocation('');
      setReqArea('');
      setReqDate('');
      setReqPropertyDesc('');
      setReqRequiredWork('');
      setReqNotes('');
      await loadPortalData();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to submit request.', 'error');
    } finally {
      setSubmittingReq(false);
    }
  };

  const handleClientDocUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedProject) return;
    if (file.size > 1_200_000) {
      pushToast('Please upload files under 1.2 MB for instant portal preview & download.', 'error');
      e.target.value = '';
      return;
    }
    try {
      const contentData = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('File read error'));
        if (
          file.type.startsWith('text/') ||
          file.name.endsWith('.csv') ||
          file.name.endsWith('.geojson') ||
          file.name.endsWith('.kml')
        ) {
          reader.readAsText(file);
        } else {
          reader.readAsDataURL(file);
        }
      });

      await apiFetch('/api/documents/upload', {
        method: 'POST',
        body: JSON.stringify({
          projectId: Number(selectedProject.id),
          fileName: file.name,
          folder: uploadFolder,
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
          clientVisible: true,
          contentData,
        }),
      });
      pushToast(`Uploaded "${file.name}" to ${uploadFolder.replace('_', ' ')} folder.`, 'success');
      await loadSelectedProjectDetails();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleOpenPreview = async (docId: string) => {
    try {
      const res = await apiFetch<{
        document: { fileName: string; mimeType: string; contentData: string | null };
      }>(`/api/documents/${encodeURIComponent(docId)}`);
      setPreviewDoc(res.document);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not open preview.', 'error');
    }
  };

  const handleGisUpload = async (parsed: ParsedGisResult, fileName: string, equipmentUsed: string) => {
    if (!selectedProject) {
      pushToast('Select an active project before saving GIS layers.', 'info');
      return;
    }
    const geojsonData = JSON.stringify(parsed.featureCollection);
    await apiFetch('/api/gis/upload', {
      method: 'POST',
      body: JSON.stringify({
        projectId: Number(selectedProject.id),
        name: fileName,
        sourceFormat: parsed.format,
        centerLat: parsed.centerLat,
        centerLng: parsed.centerLng,
        featureCount: parsed.featureCount,
        geojsonData: geojsonData.length <= 320000 ? geojsonData : undefined,
        equipmentUsed,
      }),
    });
    await loadSelectedProjectDetails();
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const okPrefs = await saveUserSettings({
      language: prefLang,
      theme: prefTheme,
      accentColor: prefAccent,
      defaultAreaUnit: prefUnit,
      notificationsEnabled: prefNotif,
      pushEnabled: prefPush,
      soundEnabled: prefSound,
      soundVolume: prefSoundVol,
      swipeEnabled: prefSwipe,
      compactDashboard: prefCompact,
      mapStyle: prefMapStyle,
      dashboardLayout: prefLayout,
    });
    const okProf = await saveProfile({
      displayName: profName.trim() || profile?.displayName || 'Client',
      phone: profPhone.trim(),
      companyOrVillage: profVillage.trim(),
      address: profAddress.trim(),
      city: profCity.trim(),
    });
    if (okPrefs && okProf) {
      setDirtySettings(false);
    }
  };

  const projectMarkers = projects
    .filter((p) => typeof p.lat === 'number' && typeof p.lng === 'number')
    .map((p) => ({
      id: p.id,
      label: `${p.code}: ${p.title}`,
      lat: p.lat!,
      lng: p.lng!,
      subtitle: `${p.status.replace('_', ' ')} (${p.progressPct}%)`,
    }));

  return (
    <section
      className="bg-paper min-h-[calc(100vh-4.5rem)] py-6 lg:py-8 overflow-x-hidden"
      onTouchStart={swipeHandlers.onTouchStart}
      onTouchMove={swipeHandlers.onTouchMove}
      onTouchEnd={swipeHandlers.onTouchEnd}
    >
      <div
        style={swipeHandlers.swipeStyle}
        className={`mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 ${isCompact ? 'space-y-3.5' : 'space-y-5'}`}
      >
        {/* Top Bar */}
        <div className="rounded-xl bg-navy text-paper p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-[11px] font-display font-semibold uppercase tracking-[0.2em] text-peg">
              Client Portal · {profile?.role?.replace('_', ' ') || 'Client'}
            </p>
            <h1 className="font-display text-2xl font-bold mt-0.5">
              Welcome, {profile?.displayName || user.displayName || user.email}
            </h1>
            <p className="text-xs text-paper/70 mt-1">{user.email}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/survey-gpt"
              className="inline-flex items-center gap-1.5 rounded-md bg-peg px-4 py-2 text-xs font-semibold text-white hover:bg-peg-hover"
            >
              <Sparkles className="w-3.5 h-3.5" /> Open SurveyX AI
            </Link>
            {isAdmin && (
              <Link
                to="/admin"
                className="inline-flex items-center gap-1.5 rounded-md border border-paper/30 px-4 py-2 text-xs font-semibold text-paper hover:border-peg"
              >
                Admin Panel
              </Link>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {TAB_LIST.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold whitespace-nowrap border transition-colors ${
                activeTab === t.id
                  ? 'bg-navy text-paper border-navy'
                  : 'bg-paper-pure text-ink-muted border-gridline hover:border-navy/30 hover:text-navy'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
              {t.id === 'settings' && dirtySettings && (
                <span className="h-2 w-2 rounded-full bg-peg" title="Unsaved changes" />
              )}
            </button>
          ))}
        </div>

        {loading && (
          <div className="text-xs text-ink-muted inline-flex items-center gap-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-peg" /> Syncing your records…
          </div>
        )}

        {/* OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Survey Requests', val: requests.length, tab: 'requests' as PortalTab },
                { label: 'Active Projects', val: projects.length, tab: 'projects' as PortalTab },
                { label: 'Quotations', val: quotations.length, tab: 'quotations' as PortalTab },
                { label: 'Site Visits', val: schedules.length, tab: 'schedule' as PortalTab },
              ].map((card) => (
                <button
                  key={card.label}
                  type="button"
                  onClick={() => setActiveTab(card.tab)}
                  className="text-left rounded-xl border border-gridline bg-paper-pure p-5 hover:border-peg transition-colors shadow-sheet"
                >
                  <p className="text-xs font-semibold text-ink-muted">{card.label}</p>
                  <p className="font-display text-3xl font-bold text-navy mt-1 tabular-nums">
                    {card.val}
                  </p>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet">
                <h2 className="font-display text-base font-bold text-navy mb-3">
                  Recent Survey Requests
                </h2>
                {requests.length === 0 ? (
                  <p className="text-xs text-ink-muted">
                    No requests submitted yet. Open the <strong>Requests</strong> tab to book a survey.
                  </p>
                ) : (
                  <ul className="divide-y divide-gridline text-xs">
                    {requests.slice(0, 5).map((r) => (
                      <li key={r.id} className="py-2.5 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-navy">{r.surveyType}</p>
                          <p className="text-ink-muted">{r.location} · {r.referenceId}</p>
                        </div>
                        <span className="rounded bg-paper-warm px-2 py-0.5 font-bold uppercase text-[10px] text-navy">
                          {r.status}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet">
                <h2 className="font-display text-base font-bold text-navy mb-3">
                  Quick Actions
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveTab('requests')}
                    className="rounded-lg border border-gridline bg-paper p-3 text-left text-xs font-semibold text-navy hover:border-peg"
                  >
                    + Request New Survey
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('maps')}
                    className="rounded-lg border border-gridline bg-paper p-3 text-left text-xs font-semibold text-navy hover:border-peg"
                  >
                    Open GIS Map Viewer
                  </button>
                  <Link
                    to="/survey-gpt"
                    className="rounded-lg border border-gridline bg-paper p-3 text-left text-xs font-semibold text-navy hover:border-peg"
                  >
                    Ask SurveyGPT AI
                  </Link>
                  <button
                    type="button"
                    onClick={() => setActiveTab('settings')}
                    className="rounded-lg border border-gridline bg-paper p-3 text-left text-xs font-semibold text-navy hover:border-peg"
                  >
                    Theme &amp; Preferences
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SURVEY REQUESTS */}
        {activeTab === 'requests' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <form
              onSubmit={handleSubmitRequest}
              className="lg:col-span-5 rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-3.5"
            >
              <h2 className="font-display text-lg font-bold text-navy">New Survey Request</h2>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-navy mb-1">
                    Survey Type
                  </label>
                  <select
                    value={reqType}
                    onChange={(e) => setReqType(e.target.value)}
                    className="w-full rounded-md border border-gridline px-3 py-2 text-xs text-navy bg-paper"
                  >
                    <option>Boundary &amp; Land Measurement</option>
                    <option>Topographic &amp; Contour Survey</option>
                    <option>Layout Marking</option>
                    <option>Road &amp; Canal Levelling</option>
                    <option>Subdivision Plans</option>
                    <option>Construction Stakeout</option>
                    <option>GPS / DGPS Survey</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-navy mb-1">
                    Urgency
                  </label>
                  <select
                    value={reqUrgency}
                    onChange={(e) => setReqUrgency(e.target.value as 'normal' | 'priority' | 'urgent')}
                    className="w-full rounded-md border border-gridline px-3 py-2 text-xs text-navy bg-paper"
                  >
                    <option value="normal">Normal</option>
                    <option value="priority">Priority (This Week)</option>
                    <option value="urgent">Urgent (48 Hours)</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-navy mb-1">
                    Mobile *
                  </label>
                  <input
                    required
                    value={reqPhone}
                    onChange={(e) => setReqPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-md border border-gridline px-3 py-2 text-xs text-navy bg-paper"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-navy mb-1">
                    Preferred Date
                  </label>
                  <input
                    type="date"
                    value={reqDate}
                    onChange={(e) => setReqDate(e.target.value)}
                    className="w-full rounded-md border border-gridline px-3 py-2 text-xs text-navy bg-paper"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-navy mb-1">
                  Site Location *
                </label>
                <input
                  required
                  value={reqLocation}
                  onChange={(e) => setReqLocation(e.target.value)}
                  placeholder="Village / Gat No. / Taluka"
                  className="w-full rounded-md border border-gridline px-3 py-2 text-xs text-navy bg-paper"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-navy mb-1">
                    Approx. Area
                  </label>
                  <input
                    value={reqArea}
                    onChange={(e) => setReqArea(e.target.value)}
                    placeholder="e.g. 15"
                    className="w-full rounded-md border border-gridline px-3 py-2 text-xs text-navy bg-paper"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-navy mb-1">
                    Unit
                  </label>
                  <select
                    value={reqUnit}
                    onChange={(e) => setReqUnit(e.target.value as AreaUnit)}
                    className="w-full rounded-md border border-gridline px-3 py-2 text-xs text-navy bg-paper"
                  >
                    {AREA_UNITS.map((u) => (
                      <option key={u.id} value={u.id}>{u.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-navy mb-1">
                  Property Description &amp; Required Work
                </label>
                <input
                  value={reqPropertyDesc}
                  onChange={(e) => setReqPropertyDesc(e.target.value)}
                  placeholder="e.g. Agricultural plot / NA layout Gat No. 214"
                  className="w-full rounded-md border border-gridline px-3 py-2 text-xs text-navy bg-paper mb-2"
                />
                <input
                  value={reqRequiredWork}
                  onChange={(e) => setReqRequiredWork(e.target.value)}
                  placeholder="e.g. 0.5m contour + CAD + 8 plot pegs"
                  className="w-full rounded-md border border-gridline px-3 py-2 text-xs text-navy bg-paper"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-navy mb-1">
                  Additional Instructions
                </label>
                <textarea
                  rows={2}
                  value={reqNotes}
                  onChange={(e) => setReqNotes(e.target.value)}
                  placeholder="Site access notes, vegetation, landmark..."
                  className="w-full rounded-md border border-gridline px-3 py-2 text-xs text-navy bg-paper"
                />
              </div>
              {reqLat && reqLng && (
                <p className="text-[11px] text-contour font-semibold tabular-nums">
                  Pinned GPS: {reqLat.toFixed(6)}, {reqLng.toFixed(6)}
                </p>
              )}
              <button
                type="submit"
                disabled={submittingReq}
                className="w-full rounded-md bg-peg px-4 py-2.5 text-xs font-semibold text-white hover:bg-peg-hover disabled:opacity-60"
              >
                {submittingReq ? 'Submitting…' : 'Submit Tracked Request'}
              </button>
            </form>

            <div className="lg:col-span-7 space-y-4">
              <div className="rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet">
                <h2 className="font-display text-lg font-bold text-navy mb-3">My Requests</h2>
                {requests.length === 0 ? (
                  <p className="text-xs text-ink-muted">No survey requests found for your account.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead>
                        <tr className="border-b border-gridline text-ink-subtle">
                          <th className="py-2 pr-3">Ref</th>
                          <th className="py-2 pr-3">Service</th>
                          <th className="py-2 pr-3">Location</th>
                          <th className="py-2">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gridline">
                        {requests.map((r) => (
                          <tr key={r.id}>
                            <td className="py-2.5 pr-3 font-semibold tabular-nums text-navy">{r.referenceId}</td>
                            <td className="py-2.5 pr-3">{r.surveyType}</td>
                            <td className="py-2.5 pr-3 text-ink-muted">{r.location}</td>
                            <td className="py-2.5">
                              <span className="rounded bg-paper-warm px-2 py-0.5 text-[10px] font-bold uppercase text-navy">
                                {r.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <GisMapExplorer
                heightClass="h-[260px]"
                onSelectCoordinate={(lat, lng) => {
                  setReqLat(lat);
                  setReqLng(lng);
                  pushToast(`Selected GPS ${lat}, ${lng} for your survey request.`, 'info');
                }}
              />
            </div>
          </div>
        )}

        {/* PROJECTS + 9-MILESTONE WORKFLOW + DOCUMENTS */}
        {activeTab === 'projects' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-4 rounded-xl border border-gridline bg-paper-pure p-4 shadow-sheet space-y-2">
              <h2 className="font-display text-sm font-bold text-navy mb-2">My Projects</h2>
              {projects.length === 0 ? (
                <p className="text-xs text-ink-muted">
                  Once S.R. Associates converts your request into an active project, it will appear here.
                </p>
              ) : (
                projects.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedProjectId(p.id)}
                    className={`w-full text-left rounded-lg border p-3 transition-colors ${
                      selectedProjectId === p.id
                        ? 'border-peg bg-peg-pale/40'
                        : 'border-gridline bg-paper hover:border-navy/30'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-navy tabular-nums">{p.code}</span>
                      <span className="uppercase font-semibold text-contour">{p.status.replace('_', ' ')}</span>
                    </div>
                    <p className="font-semibold text-sm text-navy mt-1">{p.title}</p>
                    <div className="mt-2 h-1.5 rounded-full bg-gridline overflow-hidden">
                      <div className="h-full bg-contour" style={{ width: `${p.progressPct}%` }} />
                    </div>
                  </button>
                ))
              )}
            </div>

            <div className="lg:col-span-8 space-y-4">
              {selectedProject ? (
                <>
                  <div className="rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-bold uppercase text-peg tabular-nums">{selectedProject.code}</p>
                        <h3 className="font-display text-xl font-bold text-navy">{selectedProject.title}</h3>
                        <p className="text-xs text-ink-muted mt-0.5">{selectedProject.location} · {selectedProject.surveyType}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => exportProjectReportPdf(selectedProject, projectUpdates)}
                          className="inline-flex items-center gap-1.5 rounded-md bg-navy px-3 py-2 text-xs font-semibold text-paper hover:bg-navy-soft"
                        >
                          <Download className="w-3.5 h-3.5" /> PDF Report
                        </button>
                        <button
                          type="button"
                          onClick={() => exportProjectReportJpg(selectedProject, projectUpdates)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-gridline bg-paper px-3 py-2 text-xs font-semibold text-navy hover:border-peg"
                        >
                          <ImageIcon className="w-3.5 h-3.5 text-peg" /> JPG Image
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs border-t border-gridline pt-3">
                      <div><span className="text-ink-subtle block">Surveyor</span><strong className="text-navy">{selectedProject.assignedSurveyorName || 'Assigned by office'}</strong></div>
                      <div><span className="text-ink-subtle block">Equipment</span><strong className="text-navy">{selectedProject.assignedEquipment || 'Trimble R12i / Leica TS16'}</strong></div>
                      <div><span className="text-ink-subtle block">Schedule</span><strong className="text-navy">{selectedProject.scheduledDate || 'Confirmed soon'}</strong></div>
                      <div><span className="text-ink-subtle block">Progress</span><strong className="text-contour tabular-nums">{selectedProject.progressPct}%</strong></div>
                    </div>
                  </div>

                  {/* 9-Milestone Workflow */}
                  {milestones.length > 0 && (
                    <div className="rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet">
                      <h4 className="font-display text-sm font-bold text-navy mb-3">
                        Survey Workflow Milestones ({milestones.filter((m) => m.status === 'completed').length}/{milestones.length})
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                        {milestones.map((ms) => (
                          <div
                            key={ms.id}
                            className={`rounded-lg border p-2.5 ${
                              ms.status === 'completed'
                                ? 'border-contour bg-contour-pale/50'
                                : ms.status === 'in_progress'
                                ? 'border-peg bg-peg-pale/50'
                                : 'border-gridline bg-paper'
                            }`}
                          >
                            <p className="font-semibold text-navy">{ms.title}</p>
                            <span className="text-[10px] font-bold uppercase text-ink-muted">
                              {ms.status.replace('_', ' ')}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Documents Folder */}
                  <div className="rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h4 className="font-display text-sm font-bold text-navy">Project Documents</h4>
                      <div className="flex items-center gap-2">
                        <select
                          value={uploadFolder}
                          onChange={(e) => setUploadFolder(e.target.value as DocFolder)}
                          className="rounded border border-gridline bg-paper px-2 py-1.5 text-xs text-navy"
                        >
                          <option value="land_records">Land Records (7/12)</option>
                          <option value="drawings">Drawings (CAD/PDF)</option>
                          <option value="field_photos">Field Photos</option>
                          <option value="gis_data">GIS Data</option>
                          <option value="reports">Reports</option>
                        </select>
                        <label className="inline-flex items-center gap-1.5 rounded-md bg-peg px-3 py-1.5 text-xs font-semibold text-white cursor-pointer">
                          <Upload className="w-3.5 h-3.5" /> Upload
                          <input
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png,.webp,.csv,.xlsx,.kml,.kmz,.geojson,.txt"
                            onChange={handleClientDocUpload}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>
                    {projectDocs.length === 0 ? (
                      <p className="text-xs text-ink-muted">No documents uploaded yet.</p>
                    ) : (
                      <ul className="divide-y divide-gridline text-xs">
                        {projectDocs.map((d) => (
                          <li key={d.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="font-semibold text-navy">{d.fileName} <span className="text-ink-subtle font-normal">(v{d.version})</span></p>
                              <p className="text-[11px] text-ink-muted">{d.folder.replace('_', ' ')} · {(d.sizeBytes / 1024).toFixed(1)} KB</p>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${d.verified ? 'bg-contour-pale text-contour' : 'bg-paper-warm text-ink-muted'}`}>
                                {d.verified ? 'Verified' : 'Pending Review'}
                              </span>
                              <button
                                type="button"
                                onClick={() => void handleOpenPreview(d.id)}
                                className="inline-flex items-center gap-1 rounded border border-gridline bg-paper px-2 py-1 text-[11px] font-semibold text-navy hover:border-peg"
                              >
                                <Eye className="w-3 h-3" /> Preview
                              </button>
                              <a
                                href={`/api/documents/${encodeURIComponent(d.id)}/download`}
                                className="inline-flex items-center gap-1 rounded border border-gridline bg-paper px-2 py-1 text-[11px] font-semibold text-contour hover:border-contour"
                              >
                                <Download className="w-3 h-3" /> Save
                              </a>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* Updates */}
                  <div className="rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet">
                    <h4 className="font-display text-sm font-bold text-navy mb-2">Progress Timeline</h4>
                    {projectUpdates.length === 0 ? (
                      <p className="text-xs text-ink-muted">No field updates posted yet.</p>
                    ) : (
                      <ul className="space-y-3">
                        {projectUpdates.map((u) => (
                          <li key={u.id} className="border-l-2 border-contour pl-3 text-xs">
                            <p className="font-bold text-navy">{u.stage} — <span className="font-normal text-ink-muted">{u.authorName}</span></p>
                            <p className="text-ink-muted mt-0.5">{u.note}</p>
                            {u.coordinatesNote && (
                              <p className="text-[11px] text-contour tabular-nums mt-0.5">{u.coordinatesNote}</p>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </>
              ) : (
                <div className="rounded-xl border border-gridline bg-paper-pure p-8 text-center text-xs text-ink-muted">
                  Select a project on the left to inspect milestones, documents, and PDF/JPG reports.
                </div>
              )}
            </div>
          </div>
        )}

        {/* QUOTATIONS */}
        {activeTab === 'quotations' && (
          <div className="rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-4">
            <h2 className="font-display text-lg font-bold text-navy">My Quotations</h2>
            {quotations.length === 0 ? (
              <p className="text-xs text-ink-muted">No quotations have been shared with your account yet.</p>
            ) : (
              <div className="space-y-3">
                {quotations.map((q) => (
                  <div key={q.id} className="rounded-lg border border-gridline bg-paper p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display font-bold text-navy tabular-nums">{q.quoteNumber}</span>
                        <span className="rounded bg-paper-warm px-2 py-0.5 text-[10px] font-bold uppercase text-navy">{q.status}</span>
                        {q.humanVerified ? (
                          <span className="rounded bg-contour-pale px-2 py-0.5 text-[10px] font-bold text-contour">Human Verified</span>
                        ) : (
                          <span className="rounded bg-peg-pale px-2 py-0.5 text-[10px] font-bold text-peg">Draft — Verification Pending</span>
                        )}
                      </div>
                      <p className="text-xs text-navy font-medium">{q.surveyType} — {q.location}</p>
                      <p className="text-sm font-bold text-navy tabular-nums">
                        {q.currency} {q.totalAmount.toLocaleString('en-IN')}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => exportQuotationPdf(q)}
                        className="inline-flex items-center gap-1 rounded-md border border-gridline bg-paper-pure px-3 py-1.5 text-xs font-semibold text-navy hover:border-navy"
                      >
                        <Download className="w-3.5 h-3.5" /> PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => exportQuotationJpg(q)}
                        className="inline-flex items-center gap-1 rounded-md border border-gridline bg-paper-pure px-3 py-1.5 text-xs font-semibold text-navy hover:border-peg"
                      >
                        <ImageIcon className="w-3.5 h-3.5 text-peg" /> JPG
                      </button>
                      {q.status === 'sent' && q.humanVerified && (
                        <>
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch(`/api/quotations/${encodeURIComponent(q.id)}/approve`, {
                                method: 'POST',
                                body: JSON.stringify({ action: 'approved' }),
                              });
                              pushToast('Quotation approved!', 'success');
                              await loadPortalData();
                            }}
                            className="inline-flex items-center gap-1 rounded-md bg-contour px-3 py-1.5 text-xs font-semibold text-white"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => setRevisionQuoteId(q.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-navy/30 px-3 py-1.5 text-xs font-semibold text-navy"
                          >
                            <MessageSquarePlus className="w-3.5 h-3.5" /> Revision
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch(`/api/quotations/${encodeURIComponent(q.id)}/approve`, {
                                method: 'POST',
                                body: JSON.stringify({ action: 'rejected' }),
                              });
                              pushToast('Quotation declined.', 'info');
                              await loadPortalData();
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-peg px-3 py-1.5 text-xs font-semibold text-peg"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Decline
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {revisionQuoteId && (
              <div className="rounded-lg border border-peg bg-peg-pale/40 p-4 space-y-2">
                <p className="text-xs font-bold text-navy">Request Quotation Revision</p>
                <div className="flex flex-wrap gap-2">
                  <input
                    value={revisionReason}
                    onChange={(e) => setRevisionReason(e.target.value)}
                    placeholder="Reason for revision (e.g. area updated to 18 guntha)"
                    className="flex-1 min-w-[200px] rounded border border-gridline bg-paper-pure px-3 py-1.5 text-xs text-navy"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/api/quotations/${encodeURIComponent(revisionQuoteId)}/revision`, {
                        method: 'POST',
                        body: JSON.stringify({ reason: revisionReason || 'Client requested revision' }),
                      });
                      setRevisionQuoteId(null);
                      setRevisionReason('');
                      pushToast('Revision request sent to S.R. Associates.', 'success');
                      await loadPortalData();
                    }}
                    className="rounded bg-peg px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Submit Request
                  </button>
                  <button
                    type="button"
                    onClick={() => setRevisionQuoteId(null)}
                    className="rounded border border-gridline px-3 py-1.5 text-xs text-navy"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* GIS & MAPS */}
        {activeTab === 'maps' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-navy">Project GIS &amp; Coordinate Explorer</h2>
                <p className="text-xs text-ink-muted">Upload GeoJSON, KML, KMZ, CSV, or XLSX files to preview boundaries and attach to your project.</p>
              </div>
              {projects.length > 0 && (
                <select
                  value={selectedProjectId}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  className="rounded-md border border-gridline bg-paper-pure px-3 py-2 text-xs font-semibold text-navy"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>{p.code} — {p.title}</option>
                  ))}
                </select>
              )}
            </div>
            <GisMapExplorer
              markers={projectMarkers}
              layers={gisLayers}
              onUploadLayer={selectedProject ? handleGisUpload : undefined}
              heightClass="h-[460px]"
            />
          </div>
        )}

        {/* SCHEDULE */}
        {activeTab === 'schedule' && (
          <div className="rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet">
            <h2 className="font-display text-lg font-bold text-navy mb-3">Site Visit Schedule</h2>
            {schedules.length === 0 ? (
              <p className="text-xs text-ink-muted">No site visits scheduled yet.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {schedules.map((s) => (
                  <div key={s.id} className="rounded-lg border border-gridline bg-paper p-4 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-display font-bold text-navy text-sm">{s.title}</span>
                      <span className="rounded bg-contour-pale px-2 py-0.5 text-[10px] font-bold uppercase text-contour">{s.status}</span>
                    </div>
                    <p className="text-ink-muted">{s.location}</p>
                    <p className="font-semibold text-navy">{s.visitDate} · {s.timeSlot}</p>
                    {s.surveyorName && <p className="text-ink-subtle">Surveyor: {s.surveyorName}</p>}
                    {s.equipmentName && <p className="text-ink-subtle">Equipment: {s.equipmentName}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* PERMANENT SETTINGS (Section 3) */}
        {activeTab === 'settings' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <form
              onSubmit={handleSaveSettings}
              className="lg:col-span-8 rounded-xl border border-gridline bg-paper-pure p-6 shadow-sheet space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold text-navy">
                    Profile &amp; Permanent Preferences
                  </h2>
                  <p className="text-xs text-ink-muted">
                    Saved under your authenticated user ID — restored on login, refresh, and across devices.
                  </p>
                </div>
                {dirtySettings && (
                  <span className="rounded bg-peg-pale px-2.5 py-1 text-[11px] font-bold text-peg">
                    Unsaved changes
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-navy mb-1">Full Name</label>
                  <input
                    value={profName}
                    onChange={(e) => { setProfName(e.target.value); setDirtySettings(true); }}
                    className="w-full rounded-md border border-gridline bg-paper px-3 py-2 text-sm text-navy"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-navy mb-1">Phone Number</label>
                  <input
                    value={profPhone}
                    onChange={(e) => { setProfPhone(e.target.value); setDirtySettings(true); }}
                    className="w-full rounded-md border border-gridline bg-paper px-3 py-2 text-sm text-navy"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-navy mb-1">Village / Company</label>
                  <input
                    value={profVillage}
                    onChange={(e) => { setProfVillage(e.target.value); setDirtySettings(true); }}
                    className="w-full rounded-md border border-gridline bg-paper px-3 py-2 text-sm text-navy"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-navy mb-1">City / Taluka</label>
                  <input
                    value={profCity}
                    onChange={(e) => { setProfCity(e.target.value); setDirtySettings(true); }}
                    placeholder="Daund, Pune"
                    className="w-full rounded-md border border-gridline bg-paper px-3 py-2 text-sm text-navy"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-gridline pt-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-navy mb-1">Language</label>
                  <select
                    value={prefLang}
                    onChange={(e) => { setPrefLang(e.target.value as LocaleCode); setDirtySettings(true); }}
                    className="w-full rounded-md border border-gridline bg-paper px-3 py-2 text-sm text-navy"
                  >
                    <option value="en">English</option>
                    <option value="mr">मराठी (Marathi)</option>
                    <option value="hi">हिन्दी (Hindi)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-navy mb-1">Theme Mode</label>
                  <select
                    value={prefTheme}
                    onChange={(e) => { setPrefTheme(e.target.value as ThemePreference); setDirtySettings(true); }}
                    className="w-full rounded-md border border-gridline bg-paper px-3 py-2 text-sm text-navy"
                  >
                    <option value="light">Light Paper</option>
                    <option value="dark">Dark Blueprint</option>
                    <option value="system">System Default</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-navy mb-1">Default Area Unit</label>
                  <select
                    value={prefUnit}
                    onChange={(e) => { setPrefUnit(e.target.value as AreaUnit); setDirtySettings(true); }}
                    className="w-full rounded-md border border-gridline bg-paper px-3 py-2 text-sm text-navy"
                  >
                    {AREA_UNITS.map((u) => (
                      <option key={u.id} value={u.id}>{u.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Accent Color & Map / Dashboard Layout */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-gridline pt-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-navy mb-2">Accent Color</label>
                  <div className="flex flex-wrap items-center gap-2">
                    {ACCENT_PRESETS.map((preset) => (
                      <button
                        key={preset.hex}
                        type="button"
                        title={preset.name}
                        onClick={() => { setPrefAccent(preset.hex); setDirtySettings(true); }}
                        className={`h-7 w-7 rounded-full border-2 transition-transform ${
                          prefAccent.toLowerCase() === preset.hex.toLowerCase()
                            ? 'border-navy scale-110'
                            : 'border-paper-pure'
                        }`}
                        style={{ backgroundColor: preset.hex }}
                      />
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-navy mb-1">Map Layer</label>
                    <select
                      value={prefMapStyle}
                      onChange={(e) => { setPrefMapStyle(e.target.value as MapStylePreference); setDirtySettings(true); }}
                      className="w-full rounded-md border border-gridline bg-paper px-2.5 py-2 text-xs text-navy"
                    >
                      <option value="street">Street</option>
                      <option value="satellite">Satellite</option>
                      <option value="topo">Topographic</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-navy mb-1">Layout Density</label>
                    <select
                      value={prefLayout}
                      onChange={(e) => {
                        const v = e.target.value as DashboardLayoutPreference;
                        setPrefLayout(v);
                        setPrefCompact(v === 'compact');
                        setDirtySettings(true);
                      }}
                      className="w-full rounded-md border border-gridline bg-paper px-2.5 py-2 text-xs text-navy"
                    >
                      <option value="standard">Standard</option>
                      <option value="compact">Compact</option>
                      <option value="focus">Focus</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="space-y-3 border-t border-gridline pt-4 text-xs">
                {[
                  { label: 'In-app notifications', checked: prefNotif, set: setPrefNotif },
                  { label: 'Play notification alert sound', checked: prefSound, set: setPrefSound },
                  { label: 'Enable two-direction swipe navigation on touch devices', checked: prefSwipe, set: setPrefSwipe },
                ].map((opt) => (
                  <label key={opt.label} className="flex items-center gap-2.5 cursor-pointer text-navy">
                    <input
                      type="checkbox"
                      checked={opt.checked}
                      onChange={(e) => { opt.set(e.target.checked); setDirtySettings(true); }}
                      className="h-4 w-4 accent-peg"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}

                {prefSound && (
                  <div className="max-w-xs pt-1">
                    <label className="flex justify-between text-[11px] font-semibold text-navy mb-1">
                      <span>Notification Volume</span>
                      <span className="tabular-nums">{prefSoundVol}%</span>
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={prefSoundVol}
                      onChange={(e) => { setPrefSoundVol(Number(e.target.value)); setDirtySettings(true); }}
                      className="w-full survey-slider-light"
                    />
                  </div>
                )}

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void requestPushPermission()}
                    className="inline-flex items-center gap-1.5 rounded-md border border-navy/25 px-3 py-2 text-xs font-semibold text-navy hover:border-peg"
                  >
                    <Bell className="w-3.5 h-3.5 text-peg" /> Enable Push Notifications
                  </button>
                  <label className="inline-flex items-center gap-2 text-xs text-navy">
                    <input
                      type="checkbox"
                      checked={prefPush}
                      onChange={(e) => { setPrefPush(e.target.checked); setDirtySettings(true); }}
                      className="h-4 w-4 accent-peg"
                    />
                    Push alerts enabled
                  </label>
                </div>
              </div>

              <button
                type="submit"
                disabled={settingsSaving}
                className="inline-flex items-center gap-2 rounded-md bg-peg px-5 py-2.5 text-sm font-semibold text-white hover:bg-peg-hover disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                {settingsSaving ? 'Saving to Database…' : 'Save Settings Permanently'}
              </button>
            </form>

            {/* Account Security / Password Card */}
            <div className="lg:col-span-4 rounded-xl border border-gridline bg-paper-pure p-5 shadow-sheet space-y-3">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-peg" />
                <h3 className="font-display text-sm font-bold text-navy">Account Password</h3>
              </div>
              <p className="text-xs text-ink-muted leading-relaxed">
                {profile?.hasPassword
                  ? 'Email/password sign-in is active on this account. Update your password anytime below.'
                  : 'Set an account password so you can also sign in with email or verify Super Admin actions.'}
              </p>
              <div className="relative">
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  minLength={8}
                  value={newPasswordInput}
                  onChange={(e) => setNewPasswordInput(e.target.value)}
                  placeholder="New password (min 8 chars)"
                  className="w-full rounded-md border border-gridline bg-paper pl-3 pr-9 py-2 text-xs text-navy"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((prev) => !prev)}
                  aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                  title={showNewPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1.5 rounded p-1 text-ink-muted hover:text-navy"
                >
                  {showNewPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
              <button
                type="button"
                disabled={newPasswordInput.length < 8}
                onClick={async () => {
                  const ok = await setAccountPassword(newPasswordInput);
                  if (ok) setNewPasswordInput('');
                }}
                className="w-full rounded-md bg-navy px-4 py-2 text-xs font-semibold text-paper hover:bg-navy-soft disabled:opacity-50"
              >
                {profile?.hasPassword ? 'Update Password' : 'Set Account Password'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* In-App Document Preview Modal */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-deep/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Document Preview"
        >
          <div className="w-full max-w-3xl max-h-[85vh] rounded-xl border border-gridline bg-paper-pure shadow-instrument flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 bg-navy text-paper">
              <div>
                <p className="font-display text-sm font-bold">{previewDoc.fileName}</p>
                <p className="text-[11px] text-paper/70">{previewDoc.mimeType}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="rounded p-1.5 text-paper/80 hover:bg-paper/10 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-auto p-4 bg-paper">
              {!previewDoc.contentData ? (
                <p className="text-xs text-ink-muted text-center py-8">
                  No inline file content stored for this metadata record.
                </p>
              ) : previewDoc.mimeType.startsWith('image/') && previewDoc.contentData.startsWith('data:') ? (
                <img
                  src={previewDoc.contentData}
                  alt={previewDoc.fileName}
                  className="max-h-[65vh] mx-auto rounded border border-gridline object-contain"
                />
              ) : previewDoc.mimeType === 'application/pdf' && previewDoc.contentData.startsWith('data:') ? (
                <iframe
                  title={previewDoc.fileName}
                  src={previewDoc.contentData}
                  className="w-full h-[65vh] rounded border border-gridline bg-white"
                />
              ) : (
                <pre className="text-xs font-mono text-navy whitespace-pre-wrap break-words bg-paper-pure p-4 rounded border border-gridline">
                  {previewDoc.contentData.slice(0, 20000)}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
