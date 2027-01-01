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
          SELECT
            (SELECT count(*)::int FROM information_schema.tables
              WHERE table_schema = 'public' AND table_name = 'public_survey_projects') AS has_projects,
            (SELECT count(*)::int FROM information_schema.columns
              WHERE table_schema = 'public'
                AND (
                  (table_name = 'company_settings' AND column_name IN ('whatsapp_admin_number', 'whatsapp_auto_send', 'whatsapp_verified'))
                  OR (table_name = 'survey_requests' AND column_name IN ('status_token_hash', 'decision_status', 'whatsapp_status', 'receipt_jpg_url', 'receipt_jpg_path'))
                )) AS col_cnt;
        `);
        const row = probe.rows?.[0] as { has_projects?: unknown; col_cnt?: unknown } | undefined;
        const hasProjects = Number(row?.has_projects || 0) >= 1;
        const colCnt = Number(row?.col_cnt || 0);

        if (hasProjects && colCnt >= 8) {
          return;
        }

        if (!hasProjects) {
          await db.execute(sql`
            CREATE TABLE IF NOT EXISTS public_survey_projects (
              id serial PRIMARY KEY,
              title text NOT NULL,
              project_type text NOT NULL DEFAULT 'Boundary & Land Measurement',
              location text NOT NULL DEFAULT '',
              description text NOT NULL DEFAULT '',
              site_images_json text NOT NULL DEFAULT '[]',
              published boolean NOT NULL DEFAULT true,
              sort_order integer NOT NULL DEFAULT 0,
              created_at timestamp NOT NULL DEFAULT now(),
              updated_at timestamp NOT NULL DEFAULT now()
            );
          `);
        }

        if (colCnt < 8) {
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
        }
      } catch (err) {
        schemaPromise = null;
        console.warn('ensureOperationalSchema skipped/deferred:', err instanceof Error ? err.message : err);
      }
    })();
  }
  await schemaPromise;
}
