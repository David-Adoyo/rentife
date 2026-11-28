import { writeFileSync } from "node:fs";
import { addDays, blockedWord, inQuiet, nextAllowed, remindersFor, type ChargeDue, type TenancyState } from "../src/core/reminders";

let pass = 0, fail = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  ok ? pass++ : fail++;
  if (!ok) console.log("✘", name, "\n   got ", JSON.stringify(got), "\n   want", JSON.stringify(want));
};
const Q = { start: "21:00", end: "07:00" };
const H = new Set(["2026-12-12", "2026-12-25", "2026-12-26"]);

/* Quiet hours, Sundays, holidays */
eq("22:30 is quiet", inQuiet("22:30", Q), true);
eq("06:59 is quiet", inQuiet("06:59", Q), true);
eq("07:00 is not quiet", inQuiet("07:00", Q), false);
eq("daytime window (13:00–14:00) works too", [inQuiet("13:30", { start: "13:00", end: "14:00" }), inQuiet("14:00", { start: "13:00", end: "14:00" })], [true, false]);
eq("evening → next morning 07:00", nextAllowed("2026-12-01", "22:15", Q, new Set()), { date: "2026-12-02", time: "07:00" });
eq("early morning → same morning 07:00", nextAllowed("2026-12-02", "05:00", Q, new Set()), { date: "2026-12-02", time: "07:00" });
eq("Sunday 09:00 → Sunday 12:00", nextAllowed("2026-12-06", "09:00", Q, new Set()), { date: "2026-12-06", time: "12:00" });
eq("Holiday (Sat 12 Dec) → Sunday, after 12:00", nextAllowed("2026-12-12", "09:00", Q, H), { date: "2026-12-13", time: "12:00" });
eq("Christmas and Boxing Day → 27 Dec (Sunday) 12:00", nextAllowed("2026-12-25", "09:00", Q, H), { date: "2026-12-27", time: "12:00" });
eq("Saturday 22:00 → Sunday 12:00 (quiet, then Sunday rule)", nextAllowed("2026-12-05", "22:00", Q, new Set()), { date: "2026-12-06", time: "12:00" });
eq("Ordinary weekday stays", nextAllowed("2026-12-02", "09:00", Q, H), { date: "2026-12-02", time: "09:00" });

/* Engine rules */
const ch = (id: string, t: string, due: string, out = 1500000): ChargeDue => ({ charge_id: id, tenancy_id: t, due_date: due, outstanding: out, period: due.slice(0, 7) });
const st = (t: string, balance = 1500000, plan = false): TenancyState => ({ tenancy_id: t, balance, plan_active: plan, unit_code: t, tenant_name: t });
let r = remindersFor({ today: "2026-12-02", offsets: [-3, 0, 3, 7], charges: [ch("c1", "t1", "2026-12-05")], tenancies: [st("t1")], quiet: Q, holidays: H });
eq("T−3 produced on the right day", r.tenant.map((x) => [x.template, x.scheduled_for, x.dedupe_key]), [["reminder_t_minus_3", "2026-12-02T09:00:00+03:00", "rem:c1:-3"]]);
r = remindersFor({ today: "2026-12-03", offsets: [-3, 0, 3, 7], charges: [ch("c1", "t1", "2026-12-05")], tenancies: [st("t1")], quiet: Q, holidays: H });
eq("nothing on a day with no offset", r.tenant.length, 0);
r = remindersFor({ today: "2026-12-05", offsets: [-3, 0, 3, 7], charges: [ch("c1", "t1", "2026-12-05")], tenancies: [st("t1", 0)], quiet: Q, holidays: H });
eq("stop-on-paid: balance 0 → nothing", r.tenant.length, 0);
r = remindersFor({ today: "2026-12-05", offsets: [-3, 0, 3, 7], charges: [ch("c1", "t1", "2026-12-05", 0)], tenancies: [st("t1", 500)], quiet: Q, holidays: H });
eq("stop when this charge is settled even if other money owed", r.tenant.length, 0);
r = remindersFor({ today: "2026-12-05", offsets: [-3, 0, 3, 7], charges: [ch("c1", "t1", "2026-12-05")], tenancies: [st("t1", 1500000, true)], quiet: Q, holidays: H });
eq("payment plan active → no standard reminders", r.tenant.length, 0);
r = remindersFor({ today: "2026-12-12", offsets: [7, 14], charges: [ch("c1", "t1", "2026-12-05"), ch("c2", "t2", "2026-12-05", 700000)], tenancies: [st("t1"), st("t2", 900000)], quiet: Q, holidays: H });
eq("T+7: tenants reminded (moved off the holiday) and landlord alerted once", [r.tenant.map((x) => x.scheduled_for), r.landlord.map((x) => [x.days, x.count, x.total])],
  [["2026-12-13T12:00:00+03:00", "2026-12-13T12:00:00+03:00"], [[7, 2, 2400000]]]);
r = remindersFor({ today: "2026-12-19", offsets: [-3, 0, 3, 7, 14], charges: [ch("c1", "t1", "2026-12-05")], tenancies: [st("t1")], quiet: Q, holidays: H });
eq("T+14 is landlord-only", [r.tenant.length, r.landlord.map((x) => x.days)], [0, [14]]);
r = remindersFor({ today: "2026-12-02", offsets: [0, 3], charges: [ch("c1", "t1", "2026-12-05")], tenancies: [st("t1")], quiet: Q, holidays: H });
eq("gentle/firm schedules respected (no T−3 when not chosen)", r.tenant.length, 0);
eq("block-list catches threats", [blockedWord("Pay or we call the police"), blockedWord("Water off on Tuesday 9am–1pm")], ["police", null]);

/* Acceptance: a simulated month for 5 tenants (masterplan §17 Stage 7). Rent due 15 Dec 2026. */
type T = { id: string; name: string; story: string; payments: Record<string, number>; plan?: boolean };
const RENT = 1500000, DUE = "2026-12-15";
const tenants: T[] = [
  { id: "A", name: "Wanjiru (pays early)", story: "Pays in full on 14 Dec, the day before rent is due.", payments: { "2026-12-14": RENT } },
  { id: "B", name: "Otieno (doesn't pay)", story: "Hasn't paid by the end of the month.", payments: {} },
  { id: "C", name: "Achieng (payment plan)", story: "On an agreed payment plan, so standard reminders stay off.", payments: { "2026-12-20": 750000 }, plan: true },
  { id: "D", name: "Mutua (pays in two parts)", story: "Pays half on 17 Dec, the rest on 20 Dec.", payments: { "2026-12-17": 750000, "2026-12-20": 750000 } },
  { id: "E", name: "Chebet (due on Jamhuri Day)", story: "Rent due 15 Dec; T−3 falls on Jamhuri Day (Sat 12 Dec), then Sunday morning.", payments: { "2026-12-16": RENT } },
];
const bal = new Map(tenants.map((t) => [t.id, RENT]));
const timeline: { tenant: string; at: string; what: string }[] = [];
for (let day = "2026-12-01"; day <= "2026-12-31"; day = addDays(day, 1)) {
  // payments land at 08:00, before the 09:00 send time
  for (const t of tenants) if (t.payments[day]) bal.set(t.id, (bal.get(t.id) ?? 0) - t.payments[day]);
  const out = remindersFor({
    today: day, offsets: [-3, 0, 3, 7, 14], quiet: Q, holidays: H,
    charges: tenants.map((t) => ({ charge_id: `rent-${t.id}`, tenancy_id: t.id, due_date: DUE, outstanding: Math.max(0, bal.get(t.id)!), period: "2026-12" })),
    tenancies: tenants.map((t) => ({ tenancy_id: t.id, balance: bal.get(t.id)!, plan_active: !!t.plan, unit_code: t.id, tenant_name: t.name })),
  });
  for (const m of out.tenant) timeline.push({ tenant: m.tenancy_id, at: m.scheduled_for, what: `${m.template} (KSh ${(m.amount / 100).toLocaleString("en-KE")})` });
  for (const a of out.landlord) timeline.push({ tenant: "Landlord", at: a.scheduled_for, what: `${a.days}+ days overdue: ${a.count} tenant(s), KSh ${(a.total / 100).toLocaleString("en-KE")}` });
}
const of = (id: string) => timeline.filter((x) => x.tenant === id).map((x) => `${x.at.slice(5, 16).replace("T", " ")} ${x.what.split(" ")[0]}`);
eq("A: one friendly reminder, nothing after paying", of("A"), ["12-12 09:00 reminder_t_minus_3".replace("12-12 09:00", "12-13 12:00")]);
eq("B: all four reminders", of("B").map((x) => x.split(" ").pop()), ["reminder_t_minus_3", "reminder_t0", "reminder_t_plus_3", "reminder_t_plus_7"]);
eq("C: nothing (payment plan)", of("C"), []);
eq("D: T−3, T0, T+3 (still owed half), no T+7 (paid by then)", of("D").map((x) => x.split(" ").pop()), ["reminder_t_minus_3", "reminder_t0", "reminder_t_plus_3"]);
eq("E: T−3 moved from Jamhuri Day to Sunday 12:00, T0, then stops", of("E"), ["12-13 12:00 reminder_t_minus_3", "12-15 09:00 reminder_t0"]);
eq("No tenant message in quiet hours or on a Sunday morning", timeline.filter((x) => x.tenant !== "Landlord").every((x) => {
  const time = x.at.slice(11, 16), d = x.at.slice(0, 10);
  return !inQuiet(time, Q) && !(new Date(`${d}T00:00:00Z`).getUTCDay() === 0 && time < "12:00") && !H.has(d);
}), true);
eq("Landlord alerted at T+7 and T+14 for Otieno (and Achieng, on a plan)", timeline.filter((x) => x.tenant === "Landlord").map((x) => x.what.split(":")[0]), ["7+ days overdue", "14+ days overdue"]);
const lines = [
  "# Simulated month: reminders for 5 tenants (rent due Tue 15 Dec 2026)",
  "Quiet hours 21:00–07:00, no tenant messages on Sunday before 12:00, holidays 12, 25, 26 Dec. Schedule T−3, T0, T+3, T+7 (+T+14 to the landlord).",
  "",
  ...tenants.flatMap((t) => [`## ${t.name}`, t.story, ...(of(t.id).length ? of(t.id).map((x) => `- ${x}`) : ["- (no reminders)"]), ""]),
  "## Landlord", ...timeline.filter((x) => x.tenant === "Landlord").map((x) => `- ${x.at.slice(5, 16).replace("T", " ")} ${x.what}`),
];
writeFileSync("docs/test-reports/stage7/reminder-timeline.md", lines.join("\n") + "\n");

console.log(`reminders: ${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
