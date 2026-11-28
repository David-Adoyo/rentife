/**
 * Offline queue for meter rounds in the mobile app (masterplan Stage 12: "offline meter round syncs correctly").
 * Pure functions over a plain array, so the app can keep it in AsyncStorage and the rules are unit-tested here.
 *
 * Rules:
 *  - One entry per unit + meter + month: re-reading a meter replaces the queued value (the last reading wins).
 *  - Entries survive app restarts (the array is JSON) and are sent oldest first.
 *  - Network errors and 5xx/429 retry with backoff (15 s doubling, capped at 10 minutes), never dropped.
 *  - 401 (signed out) pauses the whole queue until the person signs in again; nothing is lost.
 *  - A reading the server needs typed (photo couldn't be read) waits for the caretaker, as does a permanent 4xx.
 *  - The server is idempotent for unit + meter + month (save_reading upserts), so a retry after a lost reply is safe.
 */
export type MeterType = "water" | "electricity";
export type QueueState = "queued" | "needs_reading" | "failed";
export type QueuedReading = {
  key: string;             // unit_id:meter_type:period
  unit_id: string; unit_code: string; meter_type: MeterType; period: string;
  reading: string | null;  // as typed ("12,345.5" allowed); null when only a photo was taken
  photo_uri: string | null;
  queued_at: number; attempts: number; next_at: number;
  state: QueueState; message: string | null;
};
export type SendOutcome =
  | { kind: "ok" }
  | { kind: "needs_reading"; message: string }
  | { kind: "http"; status: number; message: string }
  | { kind: "network"; message: string };

export const BASE_DELAY = 15_000;
export const MAX_DELAY = 600_000;
export const keyOf = (unit: string, type: MeterType, period: string) => `${unit}:${type}:${period}`;
export const backoff = (attempts: number) => Math.min(MAX_DELAY, BASE_DELAY * 2 ** Math.max(0, attempts - 1));

/** Normalise what was typed; null if it isn't a non-negative number. */
export function parseReading(s: string | null | undefined): number | null {
  if (s == null) return null;
  const t = String(s).replace(/[,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  return Number(t);
}

export function enqueue(q: QueuedReading[], r: { unit_id: string; unit_code: string; meter_type: MeterType; period: string; reading: string | null; photo_uri: string | null }, now: number): QueuedReading[] {
  if (r.reading != null && r.reading.trim() !== "" && parseReading(r.reading) == null) throw new Error("Type the reading as a number, like 12345 or 12345.5");
  if ((r.reading == null || r.reading.trim() === "") && !r.photo_uri) throw new Error("Type the reading or take a photo of the meter");
  const key = keyOf(r.unit_id, r.meter_type, r.period);
  const prev = q.find((x) => x.key === key);
  const entry: QueuedReading = { key, ...r, reading: r.reading?.trim() || null,
    // keep the photo from an earlier attempt if this one only adds the typed number
    photo_uri: r.photo_uri ?? prev?.photo_uri ?? null,
    queued_at: prev?.queued_at ?? now, attempts: 0, next_at: now, state: "queued", message: null };
  return [...q.filter((x) => x.key !== key), entry].sort((a, b) => a.queued_at - b.queued_at);
}

/** Entries to send now, oldest first. Nothing is sent while signed out. */
export function due(q: QueuedReading[], now: number, signedOut = false, limit = 10): QueuedReading[] {
  if (signedOut) return [];
  return q.filter((x) => x.state === "queued" && x.next_at <= now).sort((a, b) => a.queued_at - b.queued_at).slice(0, limit);
}

/** Apply a send result. Returns the new queue and whether the person must sign in again. */
export function applyOutcome(q: QueuedReading[], key: string, o: SendOutcome, now: number): { queue: QueuedReading[]; signedOut: boolean } {
  const x = q.find((e) => e.key === key);
  if (!x) return { queue: q, signedOut: false };
  const rest = q.filter((e) => e.key !== key);
  if (o.kind === "ok") return { queue: rest, signedOut: false };
  if (o.kind === "needs_reading") return { queue: [...rest, { ...x, state: "needs_reading" as const, message: o.message, attempts: x.attempts + 1 }].sort((a, b) => a.queued_at - b.queued_at), signedOut: false };
  const retry = o.kind === "network" || o.status >= 500 || o.status === 429 || o.status === 408;
  if (o.kind === "http" && o.status === 401) return { queue: q, signedOut: true };
  const attempts = x.attempts + 1;
  const next: QueuedReading = retry ? { ...x, attempts, next_at: now + backoff(attempts), message: o.message }
                                    : { ...x, attempts, state: "failed", message: o.message };
  return { queue: [...rest, next].sort((a, b) => a.queued_at - b.queued_at), signedOut: false };
}

/** After signing in again, or when the person taps "Try now": everything queued becomes due at once. */
export const retryAll = (q: QueuedReading[], now: number) => q.map((x) => (x.state === "queued" ? { ...x, next_at: now } : x));

export const summary = (q: QueuedReading[]) => ({
  waiting: q.filter((x) => x.state === "queued").length,
  needsReading: q.filter((x) => x.state === "needs_reading").length,
  failed: q.filter((x) => x.state === "failed").length,
});

/** Safe load from storage: anything malformed is dropped rather than crashing the round. */
export function load(json: string | null): QueuedReading[] {
  if (!json) return [];
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v.filter((x) => x && typeof x.key === "string" && typeof x.unit_id === "string" && ["water", "electricity"].includes(x.meter_type)) : [];
  } catch { return []; }
}

/** Classify a fetch result from POST /api/app/readings. */
export function outcomeOf(status: number, json: { ok?: boolean; needsReading?: boolean; note?: string; error?: string } | null): SendOutcome {
  if (status === 200 && json?.ok) return { kind: "ok" };
  if (status === 200 && json?.needsReading) return { kind: "needs_reading", message: json.note || "Type the reading shown on the meter." };
  return { kind: "http", status, message: json?.error || `The server answered ${status}.` };
}
