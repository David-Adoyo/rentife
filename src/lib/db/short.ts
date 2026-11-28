import "server-only";
import postgres from "postgres";

export type Sql = ReturnType<typeof postgres>;

/** Short-lived connection for a service role; always closed (see D-013: frozen instances must not hold pool slots). */
export async function withDb<T>(envName: "DATABASE_JOBS_URL" | "DATABASE_PAYMENTS_URL", fn: (sql: Sql) => Promise<T>): Promise<T> {
  const url = process.env[envName];
  if (!url) throw new Error(`${envName} is not set`);
  const sql = postgres(url, { ssl: "require", prepare: false, max: 1, connect_timeout: 10, idle_timeout: 5 });
  try { return await fn(sql); } finally { await sql.end({ timeout: 2 }).catch(() => {}); }
}
export const withJobsDb = <T>(fn: (sql: Sql) => Promise<T>) => withDb("DATABASE_JOBS_URL", fn);
