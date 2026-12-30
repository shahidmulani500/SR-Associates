import { BUSINESS_CONFIG, buildWhatsAppLink } from '../config/business';

export interface BookingPayload {
  name: string;
  phone: string;
  email: string;
  surveyType: string;
  location: string;
  areaValue: string;
  areaUnit: string;
  preferredDate: string; // dd/mm/yyyy
  notes: string;
  sourcePage: string;
  honeypot: string;
  elapsedMs: number;
}

export interface SubmitResult {
  ok: boolean;
  mode: 'live' | 'unconfigured';
  enquiryId?: string;
  message: string;
}

/**
 * Submits the enquiry to Google Apps Script (backend/Code.gs) as text/plain
 * to avoid CORS preflight, and reads the JSON response before showing success.
 */
export async function submitBookingEnquiry(payload: BookingPayload): Promise<SubmitResult> {
  if (payload.honeypot.trim().length > 0) {
    return { ok: false, mode: 'live', message: 'Submission blocked by spam check.' };
  }
  if (payload.elapsedMs < 1200) {
    return {
      ok: false,
      mode: 'live',
      message: 'Please take a moment to review your details before submitting.',
    };
  }

  saveEnquiryLocally(payload);

  // Primary submission: Cloud SQL PostgreSQL public intake endpoint
  try {
    const dbRes = await fetch('/api/public/enquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    if (dbRes.ok) {
      const dbJson = (await dbRes.json()) as { ok?: boolean; referenceId?: string };
      return {
        ok: true,
        mode: 'live',
        enquiryId: dbJson.referenceId,
        message: `Enquiry saved to S.R. Associates system! Reference ID: ${dbJson.referenceId || ''}`,
      };
    }
  } catch {
    // Fall through cleanly if offline
  }

  const scriptUrl = (import.meta.env.VITE_APPS_SCRIPT_URL || '').trim();
  if (!scriptUrl) {
    return {
      ok: true,
      mode: 'unconfigured',
      enquiryId: `SR-${Date.now().toString().slice(-6)}`,
      message:
        'Saved to local Excel-ready log! You can download the Excel (.csv) file below, or tap "Send on WhatsApp".',
    };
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
      message: data.message || 'Could not save enquiry. Please try WhatsApp or call us.',
    };
  }

  return {
    ok: true,
    mode: 'live',
    enquiryId: data.id,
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

export function saveEnquiryLocally(payload: BookingPayload): void {
  try {
    const existing = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') as Record<string, string>[];
    existing.push({
      id: `SR-${Date.now().toString().slice(-6)}`,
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
    localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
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
