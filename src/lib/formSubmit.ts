import { BUSINESS_CONFIG, buildWhatsAppLink } from '../config/business';

export interface BookingPayload {
  name: string;
  phone: string;
  email: string;
  surveyType: string;
  location: string;
  cityDistrict?: string;
  preferredContact?: string;
  propertyType?: string;
  plotOrSurveyNumber?: string;
  areaValue: string;
  areaUnit: string;
  preferredDate: string; // dd/mm/yyyy
  notes: string;
  additionalRequirements?: string;
  attachments?: Array<{ name: string; sizeBytes?: number; mimeType?: string; storagePath?: string }>;
  idempotencyKey?: string;
  sourcePage: string;
  honeypot: string;
  elapsedMs: number;
}

export interface SubmitResult {
  ok: boolean;
  mode: 'live' | 'unconfigured';
  id?: number;
  enquiryId?: string;
  statusToken?: string;
  submittedAt?: string;
  status?: string;
  decisionStatus?: 'pending' | 'accepted' | 'rejected';
  whatsappStatus?: 'pending' | 'not_configured' | 'sent' | 'failed' | 'skipped';
  whatsappConfigured?: boolean;
  duplicate?: boolean;
  message: string;
}

/**
 * Submits the quotation request to the backend PostgreSQL database (Cloud SQL)
 * with idempotency protection and returns the confirmed reference number + timestamp.
 * Does NOT fabricate success if the backend returns an error.
 */
export async function submitBookingEnquiry(payload: BookingPayload): Promise<SubmitResult> {
  if (payload.honeypot.trim().length > 0) {
    return { ok: false, mode: 'live', message: 'Submission blocked by spam check.' };
  }
  if (payload.elapsedMs < 900) {
    return {
      ok: false,
      mode: 'live',
      message: 'Please take a moment to review your details before submitting.',
    };
  }

  // Primary submission: Cloud SQL PostgreSQL public intake endpoint
  const dbRes = await fetch('/api/public/enquiries', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(payload),
  });

  if (dbRes.ok) {
    const dbJson = (await dbRes.json()) as {
      ok?: boolean;
      id?: number;
      referenceId?: string;
      statusToken?: string;
      submittedAt?: string;
      status?: string;
      decisionStatus?: 'pending' | 'accepted' | 'rejected';
      whatsappStatus?: 'pending' | 'not_configured' | 'sent' | 'failed' | 'skipped';
      whatsappConfigured?: boolean;
      duplicate?: boolean;
    };
    if (!dbJson.referenceId) {
      throw new Error('Server did not return a reference number.');
    }
    saveEnquiryLocally(payload, dbJson.referenceId);
    return {
      ok: true,
      mode: 'live',
      id: dbJson.id,
      enquiryId: dbJson.referenceId,
      statusToken: dbJson.statusToken,
      submittedAt: dbJson.submittedAt || new Date().toISOString(),
      status: dbJson.status || 'new_request',
      decisionStatus: dbJson.decisionStatus || 'pending',
      whatsappStatus: dbJson.whatsappStatus,
      whatsappConfigured: dbJson.whatsappConfigured,
      duplicate: Boolean(dbJson.duplicate),
      message: dbJson.duplicate
        ? `Your quotation request is already saved (${dbJson.referenceId}). Showing your existing receipt.`
        : `Quotation request submitted! Reference ID: ${dbJson.referenceId}`,
    };
  }

  let serverMsg = '';
  try {
    const errJson = (await dbRes.json()) as { error?: string };
    serverMsg = errJson.error || '';
  } catch {
    serverMsg = '';
  }

  const scriptUrl = (import.meta.env.VITE_APPS_SCRIPT_URL || '').trim();
  if (!scriptUrl) {
    throw new Error(serverMsg || `Request could not be saved (HTTP ${dbRes.status}). Please try again.`);
  }

  const res = await fetch(scriptUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      name: payload.name,
      mobile: payload.phone,
      email: payload.email,
      surveyType: payload.surveyType,
      location: payload.location,
      area: `${payload.areaValue} ${payload.areaUnit}`.trim(),
      preferredDate: payload.preferredDate,
      message: payload.notes,
      sourcePage: payload.sourcePage,
      honeypot: payload.honeypot,
    }),
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }

  const data = (await res.json()) as { ok?: boolean; id?: string; message?: string };
  if (!data.ok) {
    return {
      ok: false,
      mode: 'live',
      message: data.message || 'Could not save enquiry. Please try again or call us.',
    };
  }

  return {
    ok: true,
    mode: 'live',
    enquiryId: data.id,
    submittedAt: new Date().toISOString(),
    message: data.message || `Enquiry saved! Reference ID: ${data.id || ''}`,
  };
}

export function buildFormWhatsAppUrl(payload: Partial<BookingPayload>): string {
  const lines = [
    `${BUSINESS_CONFIG.whatsappPrefill}${payload.location || '[Not specified]'}`,
    payload.name ? `Name: ${payload.name}` : '',
    payload.phone ? `Mobile: ${payload.phone}` : '',
    payload.email ? `Email: ${payload.email}` : '',
    payload.surveyType ? `Survey type: ${payload.surveyType}` : '',
    payload.areaValue ? `Approx. area: ${payload.areaValue} ${payload.areaUnit || ''}`.trim() : '',
    payload.preferredDate ? `Preferred date: ${payload.preferredDate}` : '',
    payload.notes ? `Message: ${payload.notes}` : '',
  ].filter(Boolean);

  return buildWhatsAppLink(BUSINESS_CONFIG.owner.whatsappDigits, lines.join('\n'));
}

const STORAGE_KEY = 'sr_associates_enquiries';

export function saveEnquiryLocally(payload: BookingPayload, referenceId?: string): void {
  try {
    const existing = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') as Record<string, string>[];
    const finalId = referenceId || `SR-${Date.now().toString().slice(-6)}`;
    const deduped = existing.filter((r) => r.id !== finalId);
    deduped.unshift({
      id: finalId,
      timestamp: new Date().toLocaleString('en-IN'),
      name: payload.name,
      mobile: payload.phone,
      email: payload.email || '',
      surveyType: payload.surveyType,
      location: payload.location,
      area: `${payload.areaValue} ${payload.areaUnit}`.trim(),
      preferredDate: payload.preferredDate || '',
      message: payload.notes || '',
    });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(deduped.slice(0, 25)));
  } catch {
    // Ignore storage quota errors
  }
}

export function downloadEnquiriesCsv(): boolean {
  try {
    const rows = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') as Record<string, string>[];
    if (rows.length === 0) return false;
    const headers = ['ID', 'Timestamp', 'Name', 'Mobile', 'Email', 'Survey Type', 'Location', 'Area', 'Preferred Date', 'Message'];
    const csvLines = [
      headers.join(','),
      ...rows.map((r) =>
        [r.id, r.timestamp, r.name, r.mobile, r.email, r.surveyType, r.location, r.area, r.preferredDate, r.message]
          .map((v) => `"${String(v || '').replace(/"/g, '""')}"`)
          .join(',')
      ),
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SR_Associates_Enquiries_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}
