import "server-only";
import postgres from "postgres";
import { withRetry } from "@/lib/db/retry";

type Sql = ReturnType<typeof postgres>;

/**
 * Run `fn` on a short-lived connection as rentife_payments, then close it.
 * Serverless instances are frozen between requests; a connection kept open in a frozen instance still
 * holds one of the pooler's session slots (pool_size 15), so a burst of callbacks used to exhaust them
 * (EMAXCONNSESSION). Opening per request costs ~100 ms and never leaks a slot.
 */
export async function withPaymentsDb<T>(fn: (sql: Sql) => Promise<T>): Promise<T> {
  const url = process.env.DATABASE_PAYMENTS_URL;
  if (!url) throw new Error("DATABASE_PAYMENTS_URL is not set");
  // Only connecting is retried (a full pool fails here, before anything is written); the work itself runs once.
  const sql = await withRetry(async () => {
    const c = postgres(url, { ssl: "require", prepare: false, max: 1, connect_timeout: 10, idle_timeout: 5 });
    try { await c`select 1`; return c; } catch (e) { await c.end({ timeout: 1 }).catch(() => {}); throw e; }
  });
  try {
    return await fn(sql);
  } finally {
    await sql.end({ timeout: 2 }).catch(() => {});
  }
}
