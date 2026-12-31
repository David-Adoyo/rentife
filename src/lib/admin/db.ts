import "server-only";
import postgres from "postgres";
import { cache } from "react";
import { after } from "next/server";

/**
 * Connection for the `rentife_admin_app` role (see db/002_admin.sql), through the Supabase pooler in session mode
 * (port 5432: transaction mode stalls when postgres.js pipelines queries). One short-lived connection per request, closed when the response is done (D-013: a frozen serverless instance
 * must not keep a pooler slot). React's cache() shares it within a server render or action.
 */
export const adminDb = cache((): postgres.Sql => {
  const url = process.env.DATABASE_ADMIN_URL;
  if (!url) throw new Error("DATABASE_ADMIN_URL is not set");
  const sql = postgres(url, { ssl: "require", prepare: false, max: 1, idle_timeout: 5, max_lifetime: 60, connect_timeout: 10 });
  try { after(() => sql.end({ timeout: 2 }).catch(() => {})); } catch { /* outside a request (scripts): idle_timeout closes it */ }
  return sql;
});

export type Admin = {
  id: string;
  email: string;
  name: string;
  password_hash: string | null;
  totp_secret_enc: string | null;
  totp_enabled: boolean;
  failed_attempts: number;
  locked_until: Date | null;
  session_version: number;
};

/**
 * A separate connection for work that runs after the response (next/server after()): the request's own connection
 * is closed when the response is done, so after() work must not use adminDb(). The caller ends it.
 */
export const standaloneAdminDb = (): postgres.Sql => {
  const url = process.env.DATABASE_ADMIN_URL;
  if (!url) throw new Error("DATABASE_ADMIN_URL is not set");
  return postgres(url, { ssl: "require", prepare: false, max: 1, idle_timeout: 5, max_lifetime: 60, connect_timeout: 10 });
};

export async function audit(adminId: string | null, action: string, entity: string, entityId: string | null, details: object = {}, sql: postgres.Sql = adminDb()) {
  await sql`insert into rentife.audit_log (admin_id, action, entity, entity_id, details)
            values (${adminId}, ${action}, ${entity}, ${entityId}, ${sql.json(details as postgres.JSONValue)})`;
}
