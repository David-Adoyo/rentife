/**
 * The Supabase pooler in session mode allows 15 clients (pool_size). A burst of M-Pesa callbacks (for example
 * many tenants paying on the 1st) can briefly need more. That error (EMAXCONNSESSION, or Postgres 53300
 * too_many_connections) happens while connecting, before any query runs, so waiting and retrying is safe.
 * Up to 6 attempts over ~10 seconds, with jitter so retries don't arrive together. Found by the Stage 13 load test.
 */
export const poolFull = (e: unknown) => {
  const x = e as { code?: string; message?: string } | null;
  return !!x && (x.code === "53300" || /EMAXCONNSESSION|max clients reached|too many (clients|connections)/i.test(x.message ?? ""));
};

export async function withRetry<T>(open: () => Promise<T>, attempts = 6): Promise<T> {
  for (let i = 1; ; i++) {
    try { return await open(); }
    catch (e) {
      if (!poolFull(e) || i >= attempts) throw e;
      const wait = Math.min(4000, 200 * 2 ** (i - 1)) * (0.5 + Math.random());
      await new Promise((r) => setTimeout(r, wait));
    }
  }
}
