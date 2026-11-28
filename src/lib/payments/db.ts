import "server-only";
import postgres from "postgres";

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
  const sql = postgres(url, { ssl: "require", prepare: false, max: 1, connect_timeout: 10, idle_timeout: 5 });
  try {
    return await fn(sql);
  } finally {
    await sql.end({ timeout: 2 }).catch(() => {});
  }
}
