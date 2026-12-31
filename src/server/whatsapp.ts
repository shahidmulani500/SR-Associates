import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

export type WhatsAppDeliveryStatus =
  | 'pending'
  | 'not_configured'
  | 'sent'
  | 'failed'
  | 'skipped';

export interface WhatsAppRuntimeConfig {
  configured: boolean;
  hasAccessToken: boolean;
  hasPhoneNumberId: boolean;
  apiVersion: string;
  defaultAdminNumber: string;
}

export interface WhatsAppSendResult {
  ok: boolean;
  status: WhatsAppDeliveryStatus;
  configured: boolean;
  messageId?: string;
  mediaId?: string;
  error?: string;
}

export function getWhatsAppRuntimeConfig(): WhatsAppRuntimeConfig {
  const accessToken = (process.env.WHATSAPP_ACCESS_TOKEN || '').trim();
  const phoneNumberId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
  const apiVersion = (process.env.WHATSAPP_API_VERSION || 'v21.0').trim() || 'v21.0';
  const defaultAdminNumber = normalizeWhatsAppDigits(
    process.env.WHATSAPP_DEFAULT_ADMIN_NUMBER || '919975765600'
  );
  return {
    configured: Boolean(accessToken && phoneNumberId),
    hasAccessToken: Boolean(accessToken),
    hasPhoneNumberId: Boolean(phoneNumberId),
    apiVersion,
    defaultAdminNumber: defaultAdminNumber || '919975765600',
  };
}

/**
 * Normalizes phone numbers into WhatsApp Graph API recipient digits (no '+').
 * Examples:
 * - "99757 65600" -> "919975765600"
 * - "09975765600" -> "919975765600"
 * - "+91 9975765600" -> "919975765600"
 */
export function normalizeWhatsAppDigits(raw?: string | null): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return `91${digits}`;
  }
  if (digits.length === 11 && digits.startsWith('0') && /^[6-9]/.test(digits.slice(1))) {
    return `91${digits.slice(1)}`;
  }
  if (digits.length >= 10 && digits.length <= 15) {
    return digits;
  }
  return '';
}

export function generateStatusToken(): { token: string; hash: string } {
  const token = randomBytes(24).toString('base64url');
  return { token, hash: hashStatusToken(token) };
}

export function hashStatusToken(token: string): string {
  return createHash('sha256').update(token.trim()).digest('hex');
}

export function verifyStatusToken(token: string, expectedHash?: string | null): boolean {
  if (!token || !expectedHash) return false;
  const candidate = hashStatusToken(token);
  const a = Buffer.from(candidate, 'utf8');
  const b = Buffer.from(expectedHash.trim(), 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function decodeReceiptJpgBase64(dataUrlOrBase64: string): Buffer | null {
  const trimmed = String(dataUrlOrBase64 || '').trim();
  if (!trimmed) return null;
  const commaIdx = trimmed.indexOf(',');
  const base64Part =
    trimmed.startsWith('data:') && commaIdx !== -1
      ? trimmed.slice(commaIdx + 1)
      : trimmed;
  if (!base64Part || base64Part.length > 6_000_000) return null;
  try {
    const buf = Buffer.from(base64Part, 'base64');
    // Verify JPEG magic bytes FF D8 FF
    if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) {
      return null;
    }
    if (buf.length > 4.5 * 1024 * 1024) return null;
    return buf;
  } catch {
    return null;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(
  url: string,
  init: RequestInit,
  maxAttempts = 2
): Promise<globalThis.Response> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(15_000),
      });
      if (res.status !== 429 && res.status < 500) {
        return res;
      }
      if (attempt === maxAttempts) return res;
    } catch (err) {
      lastErr = err;
      if (attempt === maxAttempts) throw err;
    }
    await sleep(450 * attempt);
  }
  throw lastErr instanceof Error ? lastErr : new Error('Network request failed.');
}

function extractGraphError(rawText: string, status: number): string {
  try {
    const parsed = JSON.parse(rawText) as {
      error?: { message?: string; error_user_msg?: string; code?: number };
    };
    const msg = parsed?.error?.error_user_msg || parsed?.error?.message;
    if (msg) {
      return `Meta API (${status}): ${msg}`;
    }
  } catch {
    // ignore JSON parse errors
  }
  return `Meta WhatsApp Cloud API returned HTTP ${status}`;
}

export function formatQuotationWhatsAppCaption(input: {
  referenceId: string;
  clientName: string;
  clientPhone: string;
  surveyService: string;
  location: string;
  plotOrSurveyNumber?: string | null;
  landArea?: string | null;
  preferredDate?: string | null;
  submittedAtIso?: string;
}): string {
  const submittedLabel = input.submittedAtIso
    ? new Date(input.submittedAtIso).toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : new Date().toLocaleString('en-IN');

  const lines = [
    '*S.R. Associates — New Quotation Receipt*',
    `Ref: *${input.referenceId}*`,
    `Client: ${input.clientName}`,
    `Phone: ${input.clientPhone}`,
    `Service: ${input.surveyService}`,
    `Location: ${input.location}`,
  ];
  if (input.plotOrSurveyNumber) lines.push(`Survey/Gat No.: ${input.plotOrSurveyNumber}`);
  if (input.landArea) lines.push(`Approx. Area: ${input.landArea}`);
  if (input.preferredDate) lines.push(`Preferred Date: ${input.preferredDate}`);
  lines.push(`Submitted: ${submittedLabel}`);
  lines.push('');
  lines.push('Review & Accept/Reject in Admin Dashboard → Upcoming Requests.');
  return lines.join('\n').slice(0, 980);
}

/**
 * Sends a genuine JPEG quotation acknowledgement receipt to the registered admin WhatsApp
 * number via Meta WhatsApp Business Cloud API. Never fabricates success if credentials
 * are missing or the Meta API rejects the call.
 */
export async function sendQuotationReceiptViaWhatsApp(input: {
  adminPhoneDigits: string;
  jpgBuffer: Buffer;
  fileName: string;
  referenceId: string;
  clientName: string;
  clientPhone: string;
  surveyService: string;
  location: string;
  plotOrSurveyNumber?: string | null;
  landArea?: string | null;
  preferredDate?: string | null;
  submittedAtIso?: string;
}): Promise<WhatsAppSendResult> {
  const cfg = getWhatsAppRuntimeConfig();
  if (!cfg.configured) {
    return {
      ok: false,
      configured: false,
      status: 'not_configured',
      error:
        'WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID are not set on the server.',
    };
  }

  const recipient = normalizeWhatsAppDigits(input.adminPhoneDigits || cfg.defaultAdminNumber);
  if (!recipient) {
    return {
      ok: false,
      configured: true,
      status: 'failed',
      error: 'Registered Admin WhatsApp number is invalid.',
    };
  }

  const accessToken = (process.env.WHATSAPP_ACCESS_TOKEN || '').trim();
  const phoneNumberId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
  const graphBase = `https://graph.facebook.com/${cfg.apiVersion}/${phoneNumberId}`;

  try {
    // 1. Upload JPEG receipt to Meta Media API
    const form = new FormData();
    form.append('messaging_product', 'whatsapp');
    form.append('type', 'image/jpeg');
    form.append(
      'file',
      new Blob([new Uint8Array(input.jpgBuffer)], { type: 'image/jpeg' }),
      input.fileName || `SR-Receipt-${input.referenceId}.jpg`
    );

    const uploadRes = await fetchWithRetry(`${graphBase}/media`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: form,
    });
    const uploadText = await uploadRes.text();
    if (!uploadRes.ok) {
      return {
        ok: false,
        configured: true,
        status: 'failed',
        error: extractGraphError(uploadText, uploadRes.status),
      };
    }

    const uploadData = JSON.parse(uploadText) as { id?: string };
    const mediaId = uploadData.id;
    if (!mediaId) {
      return {
        ok: false,
        configured: true,
        status: 'failed',
        error: 'Meta media upload did not return a media ID.',
      };
    }

    // 2. Dispatch image message with formatted caption to admin WhatsApp
    const caption = formatQuotationWhatsAppCaption(input);
    const msgRes = await fetchWithRetry(`${graphBase}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: recipient,
        type: 'image',
        image: {
          id: mediaId,
          caption,
        },
      }),
    });
    const msgText = await msgRes.text();
    if (!msgRes.ok) {
      return {
        ok: false,
        configured: true,
        status: 'failed',
        mediaId,
        error: extractGraphError(msgText, msgRes.status),
      };
    }

    const msgData = JSON.parse(msgText) as {
      messages?: Array<{ id?: string }>;
    };
    const messageId = msgData?.messages?.[0]?.id;
    return {
      ok: true,
      configured: true,
      status: 'sent',
      mediaId,
      messageId,
    };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      status: 'failed',
      error: err instanceof Error ? err.message : 'WhatsApp Cloud API request failed.',
    };
  }
}

export async function testWhatsAppCloudConnection(
  adminPhoneDigits: string
): Promise<WhatsAppSendResult> {
  const cfg = getWhatsAppRuntimeConfig();
  if (!cfg.configured) {
    return {
      ok: false,
      configured: false,
      status: 'not_configured',
      error:
        'WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID must be configured in server secrets.',
    };
  }
  const recipient = normalizeWhatsAppDigits(adminPhoneDigits || cfg.defaultAdminNumber);
  if (!recipient) {
    return {
      ok: false,
      configured: true,
      status: 'failed',
      error: 'Enter a valid WhatsApp number including country code (e.g. 919975765600).',
    };
  }

  const accessToken = (process.env.WHATSAPP_ACCESS_TOKEN || '').trim();
  const phoneNumberId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
  const url = `https://graph.facebook.com/${cfg.apiVersion}/${phoneNumberId}/messages`;

  try {
    const res = await fetchWithRetry(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: recipient,
        type: 'text',
        text: {
          preview_url: false,
          body: `S.R. Associates Admin Test: WhatsApp Cloud API receipt delivery is connected (${new Date().toLocaleString('en-IN')}).`,
        },
      }),
    });
    const text = await res.text();
    if (!res.ok) {
      return {
        ok: false,
        configured: true,
        status: 'failed',
        error: extractGraphError(text, res.status),
      };
    }
    const parsed = JSON.parse(text) as { messages?: Array<{ id?: string }> };
    return {
      ok: true,
      configured: true,
      status: 'sent',
      messageId: parsed?.messages?.[0]?.id,
    };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      status: 'failed',
      error: err instanceof Error ? err.message : 'Test request failed.',
    };
  }
}
