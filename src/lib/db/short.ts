import "server-only";
import postgres from "postgres";
import { withRetry } from "./retry";

export type Sql = ReturnType<typeof postgres>;

/** Short-lived connection for a service role; always closed (see D-013: frozen instances must not hold pool slots). */
export async function withDb<T>(envName: "DATABASE_JOBS_URL" | "DATABASE_PAYMENTS_URL", fn: (sql: Sql) => Promise<T>): Promise<T> {
  const url = process.env[envName];
  if (!url) throw new Error(`${envName} is not set`);
  // Only connecting is retried (a full pool fails before anything runs); the work itself runs once.
  const sql = await withRetry(async () => {
    const c = postgres(url, { ssl: "require", prepare: false, max: 1, connect_timeout: 10, idle_timeout: 5 });
    try { await c`select 1`; return c; } catch (e) { await c.end({ timeout: 1 }).catch(() => {}); throw e; }
  });
  try { return await fn(sql); } finally { await sql.end({ timeout: 2 }).catch(() => {}); }
}
export const withJobsDb = <T>(fn: (sql: Sql) => Promise<T>) => withDb("DATABASE_JOBS_URL", fn);
