import { sql } from 'drizzle-orm';
import { db } from './index.ts';

let schemaPromise: Promise<void> | null = null;

/**
 * Verifies that newly added quotation receipt, decision, and WhatsApp notification
 * columns exist in PostgreSQL at runtime; attempts idempotent ALTER TABLE only
 * when missing so non-owner runtime roles do not fail on already-migrated schemas.
 */
export async function ensureOperationalSchema(): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      try {
        const probe = await db.execute(sql`
          SELECT count(*)::int AS cnt
          FROM information_schema.columns
          WHERE table_schema = 'public'
            AND (
              (table_name = 'company_settings' AND column_name IN ('whatsapp_admin_number', 'whatsapp_auto_send', 'whatsapp_verified'))
              OR (table_name = 'survey_requests' AND column_name IN ('status_token_hash', 'decision_status', 'whatsapp_status', 'receipt_jpg_url', 'receipt_jpg_path'))
            );
        `);
        const cnt = Number((probe.rows?.[0] as { cnt?: unknown } | undefined)?.cnt || 0);
        if (cnt >= 8) {
          return;
        }

        await db.execute(sql`
          ALTER TABLE company_settings
            ADD COLUMN IF NOT EXISTS whatsapp_admin_number text,
            ADD COLUMN IF NOT EXISTS whatsapp_auto_send boolean NOT NULL DEFAULT true,
            ADD COLUMN IF NOT EXISTS whatsapp_verified boolean NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS whatsapp_last_status text,
            ADD COLUMN IF NOT EXISTS whatsapp_last_error text,
            ADD COLUMN IF NOT EXISTS whatsapp_last_tested_at timestamp;
        `);
        await db.execute(sql`
          ALTER TABLE survey_requests
            ADD COLUMN IF NOT EXISTS status_token_hash text,
            ADD COLUMN IF NOT EXISTS decision_status text NOT NULL DEFAULT 'pending',
            ADD COLUMN IF NOT EXISTS decision_reason text,
            ADD COLUMN IF NOT EXISTS decision_at timestamp,
            ADD COLUMN IF NOT EXISTS decision_by_uid text,
            ADD COLUMN IF NOT EXISTS decision_by_name text,
            ADD COLUMN IF NOT EXISTS receipt_jpg_url text,
            ADD COLUMN IF NOT EXISTS receipt_jpg_path text,
            ADD COLUMN IF NOT EXISTS whatsapp_status text NOT NULL DEFAULT 'pending',
            ADD COLUMN IF NOT EXISTS whatsapp_message_id text,
            ADD COLUMN IF NOT EXISTS whatsapp_error text,
            ADD COLUMN IF NOT EXISTS whatsapp_sent_at timestamp,
            ADD COLUMN IF NOT EXISTS whatsapp_attempts integer NOT NULL DEFAULT 0;
        `);
      } catch (err) {
        schemaPromise = null;
        console.warn('ensureOperationalSchema skipped/deferred:', err instanceof Error ? err.message : err);
      }
    })();
  }
  await schemaPromise;
}
