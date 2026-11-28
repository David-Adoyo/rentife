/**
 * Reminder engine (masterplan §7.5). Pure and deterministic.
 *
 * - Schedule: offsets in days from each rent charge's due date. T−3, T0, T+3, T+7 go to the tenant;
 *   T+7 also alerts the landlord; T+14 and T+30 are landlord-only summaries.
 * - Stops as soon as the tenancy balance is ≤ 0 or the charge is settled, and while a payment plan is active.
 * - Only today's reminders are produced: a missed day is skipped, never sent late out of order.
 * - Timing: 09:00 Nairobi, moved out of quiet hours (default 21:00–07:00), never on Sunday before 12:00,
 *   and not on a public holiday (moved to the next allowed day).
 * Times are handled as Nairobi wall-clock (UTC+3, no daylight saving) and returned as ISO strings with +03:00.
 */

export type ReminderTemplate = "reminder_t_minus_3" | "reminder_t0" | "reminder_t_plus_3" | "reminder_t_plus_7";
export type ChargeDue = { charge_id: string; tenancy_id: string; due_date: string; outstanding: number; period: string };
export type TenancyState = { tenancy_id: string; balance: number; plan_active: boolean; unit_code: string; tenant_name: string };
export type ReminderOut = { dedupe_key: string; tenancy_id: string; charge_id: string; offset: number; template: ReminderTemplate; scheduled_for: string; amount: number; due_date: string };
export type LandlordAlert = { dedupe_key: string; days: number; count: number; total: number; scheduled_for: string };
export type Quiet = { start: string; end: string }; // "21:00", "07:00"

export const TENANT_OFFSETS: Record<number, ReminderTemplate> = { [-3]: "reminder_t_minus_3", 0: "reminder_t0", 3: "reminder_t_plus_3", 7: "reminder_t_plus_7" };
export const LANDLORD_OFFSETS = [7, 14, 30];
export const SEND_HOUR = "09:00";

const pad = (n: number) => String(n).padStart(2, "0");
export function addDays(d: string, n: number) { const t = new Date(`${d}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }
const minutes = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
const weekday = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay(); // 0 = Sunday

/** Is a Nairobi wall-clock moment inside quiet hours? Handles windows that cross midnight. */
export function inQuiet(time: string, q: Quiet) {
  const t = minutes(time), s = minutes(q.start), e = minutes(q.end);
  return s > e ? t >= s || t < e : t >= s && t < e;
}

/**
 * The first moment at or after (date, time) when a tenant message may go out:
 * not in quiet hours, not Sunday before 12:00, not on a public holiday.
 */
export function nextAllowed(date: string, time: string, q: Quiet, holidays: Set<string>): { date: string; time: string } {
  let d = date, t = time;
  for (let i = 0; i < 14; i++) {
    if (holidays.has(d)) { d = addDays(d, 1); t = q.end; continue; }
    if (inQuiet(t, q)) {
      // after the start (evening) → next morning; before the end (early morning) → this morning
      if (minutes(t) >= minutes(q.start) && minutes(q.start) > minutes(q.end)) d = addDays(d, 1);
      t = q.end; continue;
    }
    if (weekday(d) === 0 && minutes(t) < 12 * 60) { t = "12:00"; continue; }
    return { date: d, time: t };
  }
  return { date: d, time: t };
}
export const iso = (date: string, time: string) => `${date}T${time.length === 5 ? `${time}:00` : time}+03:00`;

/** Nairobi wall-clock now. */
export const nowKE = (now = new Date()) => {
  const k = new Date(now.getTime() + 3 * 3600e3);
  return { date: k.toISOString().slice(0, 10), time: `${pad(k.getUTCHours())}:${pad(k.getUTCMinutes())}` };
};

export function remindersFor(opts: {
  today: string; offsets: number[]; charges: ChargeDue[]; tenancies: TenancyState[]; quiet: Quiet; holidays: Set<string>;
}): { tenant: ReminderOut[]; landlord: LandlordAlert[] } {
  const { today, offsets, quiet, holidays } = opts;
  const state = new Map(opts.tenancies.map((t) => [t.tenancy_id, t]));
  const when = nextAllowed(today, SEND_HOUR, quiet, holidays);
  const tenant: ReminderOut[] = [];
  const overdue = new Map<number, Map<string, number>>(); // days → tenancy → owed
  for (const c of opts.charges) {
    const t = state.get(c.tenancy_id);
    if (!t || c.outstanding <= 0 || t.balance <= 0) continue; // stop-on-paid
    for (const off of offsets) {
      if (addDays(c.due_date, off) !== today) continue;
      if (TENANT_OFFSETS[off] && !t.plan_active) {
        tenant.push({ dedupe_key: `rem:${c.charge_id}:${off}`, tenancy_id: c.tenancy_id, charge_id: c.charge_id, offset: off, template: TENANT_OFFSETS[off],
          scheduled_for: iso(when.date, when.time), amount: c.outstanding, due_date: c.due_date });
      }
      if (LANDLORD_OFFSETS.includes(off)) {
        const m = overdue.get(off) ?? new Map<string, number>();
        m.set(c.tenancy_id, Math.max(m.get(c.tenancy_id) ?? 0, t.balance));
        overdue.set(off, m);
      }
    }
  }
  // Landlord alerts are not subject to Sunday/holiday rules, only quiet hours.
  const lw = inQuiet(SEND_HOUR, quiet) ? quiet.end : SEND_HOUR;
  const landlord: LandlordAlert[] = [...overdue.entries()].map(([days, m]) => ({
    dedupe_key: `alert:${today}:${days}`, days, count: m.size, total: [...m.values()].reduce((s, x) => s + x, 0), scheduled_for: iso(today, lw),
  }));
  return { tenant, landlord };
}

/** Words never allowed in custom notices (masterplan §13: no threatening language). */
export const BLOCKED_WORDS = ["evict", "eviction", "auction", "auctioneer", "police", "arrest", "jail", "shame", "lock you out", "kufukuza", "polisi", "mnada", "aibu"];
export const blockedWord = (text: string) => BLOCKED_WORDS.find((w) => text.toLowerCase().includes(w)) ?? null;
