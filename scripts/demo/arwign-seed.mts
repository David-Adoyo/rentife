/**
 * Arwign Homes demo: fills the "Arwign Homes" organisation with four months of realistic, made-up data
 * (Sep 2026 → Jan 2027 bills) so every screen of Rentife can be shown end to end: properties, tenants,
 * rent and utility bills, M-Pesa payments, receipts, reminders, maintenance, meter rounds, deposits,
 * listings, an overseas owner with her statement, tax, team and activity.
 *
 * Everything goes through Rentife's own logic: the billing engine (src/core/billing.ts) works out the
 * rent, service and garbage charges; meter readings are saved and confirmed with save_reading and
 * confirm_reading (consumption × tariff); payments are applied with app.apply_payment, which allocates,
 * issues receipts and queues the receipt SMS; the owner statement uses src/core/statements.ts.
 *
 * The organisation is marked as a demo (organisations.is_demo), so no SMS, WhatsApp or email ever leaves
 * Rentife for these made-up tenants: messages are rendered and stored as "Simulated (demo)".
 *
 * Run once on an empty Arwign Homes (it refuses if the organisation already has units):
 *   npx tsx scripts/demo/arwign-seed.mts
 * It talks to the database through the Supabase Management API (SUPABASE_ACCESS_TOKEN, or the session proxy),
 * and creates the demo team logins through the Auth admin API (SUPABASE_SERVICE_ROLE_KEY).
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { chargesFor, type RecurringCharge, type TenancyInput } from "../../src/core/billing.ts";
import { ownerStatement } from "../../src/core/statements.ts";
import { taxForMonth } from "../../src/core/tax.ts";

const PROJECT = "dcqpucaxiuyvloylgjbb";
const ORG = "6bc545ba-1b11-4c7f-867e-a56565aac002"; // Arwign Homes
const P1 = "7ee6a202-4576-4469-8dbb-fffb6ae475b8"; // existing property "Arwign Homes", Westlands
const OWNER_UID = "6fade9a6-0c64-4ea2-a6b5-0bac47a0084c"; // the account owner
const TODAY = "2026-12-28";
const EMAIL_BASE = process.env.DEMO_EMAIL_BASE ?? "adoyodavid6"; // team logins use plus-addressing of the owner's Gmail
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? (process.env.SERVICE_KEY_FILE ? readFileSync(process.env.SERVICE_KEY_FILE, "utf8").trim() : "");

// ── helpers ───────────────────────────────────────────────────────────────────────────────────────
function q<T = Record<string, unknown>>(sql: string): T[] {
  const args = ["-s", "-X", "POST", "-H", "Content-Type: application/json", "--data-binary", "@-", `https://api.supabase.com/v1/projects/${PROJECT}/database/query`];
  if (process.env.SUPABASE_ACCESS_TOKEN) args.splice(5, 0, "-H", `Authorization: Bearer ${process.env.SUPABASE_ACCESS_TOKEN}`);
  const out = execFileSync("curl", args, { input: JSON.stringify({ query: sql }), maxBuffer: 64 << 20 }).toString();
  const res = JSON.parse(out);
  if (!Array.isArray(res)) throw new Error(`SQL failed: ${out.slice(0, 800)}\n--- ${sql.slice(0, 400)}`);
  return res as T[];
}
const lit = (v: unknown): string =>
  v === null || v === undefined ? "null" : typeof v === "number" ? String(v) : typeof v === "boolean" ? String(v) : `'${String(v).replace(/'/g, "''")}'`;
const js = (v: unknown) => `${lit(JSON.stringify(v))}::jsonb`;
const as = (uid: string) => `select set_config('request.jwt.claims', ${lit(JSON.stringify({ sub: uid, role: "authenticated", aal: "aal2" }))}, true);`;
const ksh = (n: number) => Math.round(n * 100); // shillings → cents
let seed = 20261228;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
const code = (len = 10) => Array.from({ length: len }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(rnd() * 32)]).join("");
const hex = () => Array.from({ length: 64 }, () => "0123456789abcdef"[Math.floor(rnd() * 16)]).join("");
let idn = 0;
const uuid = () => { const h = createHash("sha256").update(`arwign-demo:${ORG}:${idn++}`).digest("hex"); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`; };
// Resumable: FROM=<n> skips the database writes of steps before n (everything in memory is rebuilt identically).
const FROM = Number(process.env.FROM ?? 1), TO = Number(process.env.TO ?? 99);
let STEP = 0;
const step = (n: number) => { STEP = n; if (n >= FROM) console.log(`step ${n}`); };
const w = (sql: string) => (STEP < FROM || STEP > TO ? [] : q(sql));
const at = (date: string, hhmm = "09:00") => `${date}T${hhmm}:00+03:00`;

// ── 0. guard ──────────────────────────────────────────────────────────────────────────────────────
const [{ n: existing }] = q<{ n: number }>(`select count(*)::int n from public.units where org_id = ${lit(ORG)}`);
if (existing > 0 && FROM === 1) { console.error("Arwign Homes already has units: the demo has been seeded. Nothing done."); process.exit(1); }
if (!SERVICE_KEY) { console.error("Set SUPABASE_SERVICE_ROLE_KEY (or SERVICE_KEY_FILE) to create the demo team logins."); process.exit(1); }

// ── 1. organisation, second property, overseas owner ──────────────────────────────────────────────
step(1);
const P2 = uuid(), GRACE = uuid();
w(`update public.organisations set is_demo = true, contact_phone = '+254700000100', billing_lead_days = 10, onboarding_step = 7,
     onboarding_completed_at = coalesce(onboarding_completed_at, '2026-09-01T10:00:00+03:00'), statement_day = 5 where id = ${lit(ORG)};
   update public.subscriptions set pricing_version = 'v2' where org_id = ${lit(ORG)};
   update public.properties set address = 'Off Waiyaki Way, Westlands', default_due_day = 5, default_grace_days = 3 where id = ${lit(P1)};
   insert into public.owners (id, org_id, full_name, email, residency, commission_rate_bp, commission_fixed_per_unit, created_at)
     values (${lit(GRACE)}, ${lit(ORG)}, 'Grace Achieng', ${lit(`${EMAIL_BASE}+owner@gmail.com`)}, 'non_resident', 800, 0, '2026-08-20T12:00:00+03:00');
   insert into public.properties (id, org_id, owner_id, name, type, address, estate, county, code_prefix, default_due_day, default_grace_days, created_at)
     values (${lit(P2)}, ${lit(ORG)}, ${lit(GRACE)}, 'Arwign Gardens', 'residential', 'Argwings Kodhek Road, Kilimani', 'Kilimani', 'Nairobi', 'ARG', 5, 3, '2026-08-20T12:10:00+03:00');`);

// ── 2. units and tenants ──────────────────────────────────────────────────────────────────────────
step(2);
type U = { id: string; prop: string; label: string; code: string; type: string; rent: number; tenant?: string; start?: string; notice?: boolean };
const units: U[] = [
  ["A1", "bedsitter", 12000, "Wanjiru Kamau"], ["A2", "bedsitter", 12000, "Brian Otieno"], ["A3", "bedsitter", 12000, "Mercy Achieng"], ["A4", "bedsitter", 12500, "Kevin Mutua"],
  ["B1", "1br", 18000, "Faith Njeri"], ["B2", "1br", 18000, "Dennis Kiprotich"], ["B3", "1br", 18000, "Lucy Wambui"], ["B4", "1br", 18500, "Samuel Omondi"],
  ["C1", "2br", 26000, "Esther Chebet", "2026-11-01"], ["C2", "2br", 26000, "Daniel Kariuki"], ["C3", "2br", 26000, "Ann Muthoni"], ["C4", "2br", 26000, null],
].map(([label, type, rent, tenant, start]) => ({ id: uuid(), prop: P1, label: String(label), code: `ARW-${label}`, type: String(type), rent: Number(rent), tenant: (tenant as string | null) ?? undefined, start: (start as string) ?? "2026-09-01" }))
  .concat([
    ["1", "2br", 30000, "Peter Njoroge"], ["2", "2br", 30000, "Joyce Akinyi"], ["3", "2br", 30000, "Ibrahim Hassan"], ["4", "2br", 30000, "Naomi Wangari", "2026-10-01"],
    ["5", "3br", 40000, "George Ochieng"], ["6", "3br", 40000, "Catherine Moraa"], ["7", "3br", 40000, "Victor Kimani", "2026-11-15"], ["8", "3br", 40000, null],
  ].map(([label, type, rent, tenant, start]) => ({ id: uuid(), prop: P2, label: String(label), code: `ARG-${label}`, type: String(type), rent: Number(rent), tenant: (tenant as string) ?? undefined, start: (start as string) ?? "2026-09-01" })));
units.find((u) => u.code === "ARG-6")!.notice = true;

type T = { id: string; tenancy: string; unit: U; name: string; phone: string; hash: string; last3: string };
const ten: T[] = units.filter((u) => u.tenant).map((u, i) => {
  const phone = `+2547000001${String(i + 1).padStart(2, "0")}`;
  return { id: uuid(), tenancy: uuid(), unit: u, name: u.tenant!, phone, hash: hex(), last3: phone.slice(-3) };
});
const byCode = (c: string) => ten.find((t) => t.unit.code === c)!;

w(units.map((u) => `insert into public.units (id, org_id, property_id, label, unit_code, type, rent_amount, deposit_amount, status, floor, created_at)
   values (${lit(u.id)}, ${lit(ORG)}, ${lit(u.prop)}, ${lit(u.label)}, ${lit(u.code)}, ${lit(u.type)}, ${ksh(u.rent)}, ${ksh(u.rent)},
   ${lit(!u.tenant ? "vacant" : u.notice ? "notice" : "occupied")}, ${lit(u.prop === P1 ? { A: "Ground", B: "1st", C: "2nd" }[u.label[0]] : Number(u.label) <= 4 ? "Ground" : "1st")}, '2026-08-25T10:00:00+03:00');`).join("\n"));

w(ten.map((t) => `insert into public.tenants (id, org_id, full_name, phones, preferred_language, consent_sms, consent_whatsapp, national_id_last4, created_at)
   values (${lit(t.id)}, ${lit(ORG)}, ${lit(t.name)}, array[${lit(t.phone)}], ${lit(t.name.startsWith("Ibrahim") || t.name.startsWith("Catherine") ? "sw" : "en")}, true, false, ${lit(String(pick(1000, 9999)))}, ${lit(at(t.unit.start!, "11:00"))});
   insert into public.tenancies (id, org_id, unit_id, tenant_id, start_date, end_date, rent_amount, deposit_amount, due_day, grace_days, billing_frequency, status, billing_from, notice_given_at, created_at)
   values (${lit(t.tenancy)}, ${lit(ORG)}, ${lit(t.unit.id)}, ${lit(t.id)}, ${lit(t.unit.start)}, ${t.unit.notice ? "'2027-01-31'" : "null"}, ${ksh(t.unit.rent)}, ${ksh(t.unit.rent)}, 5, 3, 'monthly',
     ${lit(t.unit.notice ? "notice" : "active")}, ${lit(t.unit.start)}, ${t.unit.notice ? "'2026-12-10T10:00:00+03:00'" : "null"}, ${lit(at(t.unit.start!, "11:05"))});
   insert into public.payer_links (org_id, msisdn_hash, tenancy_id, strength, last_used_at) values (${lit(ORG)}, ${lit(t.hash)}, ${lit(t.tenancy)}, 3, now());`).join("\n"));

// ── 3. how rent is collected, reminders, recurring charges, meter tariffs ─────────────────────────
step(3);
const INTEGRATION = uuid(), GARBAGE = uuid(), SERVICE = uuid();
w(`insert into public.payment_settings (org_id, method, shortcode, status) values (${lit(ORG)}, 'mpesa_paybill', '600123', 'connected')
     on conflict (org_id) do update set method = excluded.method, shortcode = excluded.shortcode, status = excluded.status;
   insert into public.payment_integrations (id, org_id, provider, shortcode, environment, hook_hash, hook_hint, status, c2b_registered_at, last_verified_at)
     values (${lit(INTEGRATION)}, ${lit(ORG)}, 'mpesa_paybill', '600123', 'sandbox', ${lit(hex())}, 'dEmO', 'registered', '2026-08-28T10:00:00+03:00', '2026-08-28T10:00:00+03:00');
   insert into public.reminder_rules (org_id, offsets, tone, channels, active) values (${lit(ORG)}, '{-3,0,3,7}', 'standard', '{sms}', true);
   insert into public.recurring_charges (id, org_id, property_id, charge_type, amount, description, starts_on, active) values
     (${lit(GARBAGE)}, ${lit(ORG)}, ${lit(P1)}, 'garbage', ${ksh(300)}, 'Garbage collection', '2026-09-01', true),
     (${lit(SERVICE)}, ${lit(ORG)}, ${lit(P2)}, 'service_charge', ${ksh(2500)}, 'Service charge (security, cleaning, common lights)', '2026-09-01', true);
   insert into public.tariffs (org_id, property_id, meter_type, rate_per_unit, fixed_fee, spike_pct, effective_from) values
     (${lit(ORG)}, ${lit(P1)}, 'water', ${ksh(150)}, 0, 60, '2026-09-01'),
     (${lit(ORG)}, ${lit(P1)}, 'electricity', ${ksh(25)}, 0, 60, '2026-09-01'),
     (${lit(ORG)}, ${lit(P2)}, 'water', ${ksh(180)}, ${ksh(100)}, 60, '2026-09-01');`);

// ── 4. team: manager, caretaker, overseas owner (logins via plus-addressing) ───────────────────────
step(4);
async function authUser(email: string, name: string): Promise<string> {
  const h = { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, "Content-Type": "application/json" };
  const r = await fetch(`https://${PROJECT}.supabase.co/auth/v1/admin/users`, { method: "POST", headers: h, body: JSON.stringify({ email, email_confirm: true, user_metadata: { full_name: name } }) });
  const j = await r.json();
  if (r.ok) return j.id as string;
  const [row] = q<{ id: string }>(`select id from auth.users where email = ${lit(email)}`);
  if (row) return row.id;
  throw new Error(`Could not create ${email}: ${JSON.stringify(j)}`);
}
const MANAGER = await authUser(`${EMAIL_BASE}+manager@gmail.com`, "Peter Mwangi");
const CARETAKER = await authUser(`${EMAIL_BASE}+caretaker@gmail.com`, "Joseph Kamau");
const OWNER_LOGIN = await authUser(`${EMAIL_BASE}+owner@gmail.com`, "Grace Achieng");
w(`insert into public.memberships (org_id, user_id, role, property_scope, owner_id, two_factor_required, created_at) values
     (${lit(ORG)}, ${lit(MANAGER)}, 'manager', null, null, true, '2026-08-26T10:00:00+03:00'),
     (${lit(ORG)}, ${lit(CARETAKER)}, 'caretaker', array[${lit(P1)}, ${lit(P2)}]::uuid[], null, false, '2026-08-26T10:05:00+03:00'),
     (${lit(ORG)}, ${lit(OWNER_LOGIN)}, 'passive_owner', null, ${lit(GRACE)}, false, '2026-08-26T10:10:00+03:00')
   on conflict do nothing;
   insert into public.vendors (org_id, name, phone, trade) values
     (${lit(ORG)}, 'Mwangi Plumbing', '+254700000201', 'Plumber'), (${lit(ORG)}, 'Otieno Glass & Aluminium', '+254700000202', 'Glazier'),
     (${lit(ORG)}, 'Sparks Electrical', '+254700000203', 'Electrician'), (${lit(ORG)}, 'Gatekeeper Automation', '+254700000204', 'Gates and access');`);
const vendor = (name: string) => `(select id from public.vendors where org_id = ${lit(ORG)} and name = ${lit(name)})`;

// ── 5. rent, service and garbage charges: the billing engine, month by month ──────────────────────
step(5);
const tin: TenancyInput[] = ten.map((t) => ({ id: t.tenancy, start_date: t.unit.start!, end_date: t.unit.notice ? "2027-01-31" : null, billing_from: t.unit.start!,
  rent_amount: ksh(t.unit.rent), due_day: 5, billing_frequency: "monthly", status: t.unit.notice ? "notice" : "active", unit_id: t.unit.id, property_id: t.unit.prop }));
const rec: RecurringCharge[] = [
  { id: GARBAGE, property_id: P1, unit_id: null, charge_type: "garbage", amount: ksh(300), description: "Garbage collection", starts_on: "2026-09-01", ends_on: null, active: true },
  { id: SERVICE, property_id: P2, unit_id: null, charge_type: "service_charge", amount: ksh(2500), description: "Service charge", starts_on: "2026-09-01", ends_on: null, active: true },
];
for (const asOf of ["2026-08-26", "2026-09-26", "2026-10-26", "2026-11-25", TODAY]) {
  const charges = tin.flatMap((t) => chargesFor(t, { today: asOf, leadDays: 10, reviews: [], recurring: rec }));
  w(`${as(OWNER_UID)} select public.post_charges(${lit(ORG)}, ${lit(asOf)}::date, 'cron', ${js(charges)});
     update public.charges set created_at = ${lit(at(asOf, "03:15"))} where org_id = ${lit(ORG)} and created_at > now() - interval '5 minutes';
     update public.invoices set issued_on = ${lit(asOf)}, created_at = ${lit(at(asOf, "03:15"))} where org_id = ${lit(ORG)} and created_at > now() - interval '5 minutes';`);
}

// ── 6. meter rounds: the caretaker reads, the manager confirms (units × rate per unit) ────────────
step(6);
const metered = ten.filter((t) => true);
const water0: Record<string, number> = {}, power0: Record<string, number> = {};
const waterUse = (u: U) => ({ bedsitter: [4, 6], "1br": [6, 9], "2br": [9, 13], "3br": [12, 17] } as Record<string, number[]>)[u.type];
const readings: { t: T; type: "water" | "electricity"; period: string; reading: number }[] = [];
for (const t of metered) {
  water0[t.unit.code] = pick(120, 640);
  if (t.unit.prop === P1) power0[t.unit.code] = pick(800, 4200);
  let w = water0[t.unit.code], p = power0[t.unit.code] ?? 0;
  readings.push({ t, type: "water", period: "2026-10", reading: w });
  if (t.unit.prop === P1) readings.push({ t, type: "electricity", period: "2026-10", reading: p });
  for (const period of ["2026-11", "2026-12"]) {
    const [a, b] = waterUse(t.unit);
    w += t.unit.code === "ARW-B2" && period === "2026-12" ? 24 : pick(a, b); // B2: a leaking cistern → spike, flagged for review
    readings.push({ t, type: "water", period, reading: w });
    if (t.unit.prop === P1 && !(t.unit.code === "ARW-A4" && period === "2026-12")) { p += pick(45, 130); readings.push({ t, type: "electricity", period, reading: p }); }
  }
}
const ROUND_DATES: Record<string, string> = { "2026-10": "2026-10-30", "2026-11": "2026-11-29", "2026-12": "2026-12-27" };
for (const period of ["2026-10", "2026-11", "2026-12"]) {
  const rows = readings.filter((r) => r.period === period);
  w(`${as(CARETAKER)} ${rows.map((r) => `select public.save_reading(${lit(r.t.unit.id)}, ${lit(r.type)}, ${lit(period)}, ${r.reading}, null, null, null);`).join("\n")}`);
  // The manager confirms each reading (Dec: all but the flagged spike and one still waiting to be checked).
  const toConfirm = rows.filter((r) => !(period === "2026-12" && ((r.t.unit.code === "ARW-B2" && r.type === "water") || (r.t.unit.code === "ARG-3" && r.type === "water"))));
  w(`${as(MANAGER)} ${toConfirm.map((r) => `select public.confirm_reading((select id from public.meter_readings where unit_id = ${lit(r.t.unit.id)} and meter_type = ${lit(r.type)} and period = ${lit(period)}), null, null);`).join("\n")}`);
  const d = ROUND_DATES[period];
  w(`update public.meter_readings set created_at = ${lit(at(d, "08:30"))}, updated_at = ${lit(at(d, "08:30"))}, entered_by = ${lit(CARETAKER)},
       confirmed_at = case when status = 'confirmed' then ${lit(at(d, "17:10"))}::timestamptz end where org_id = ${lit(ORG)} and period = ${lit(period)};
     update public.meter_rounds set started_by = ${lit(CARETAKER)}, started_at = ${lit(at(d, "08:00"))}, completed_at = ${period === "2026-12" ? "null" : lit(at(d, "11:40"))} where org_id = ${lit(ORG)} and period = ${lit(period)};
     update public.charges set created_at = ${lit(at(d, "17:10"))} where org_id = ${lit(ORG)} and source = 'meter' and period = ${lit(period)};`);
}
// Meter bill SMS from before December's round were sent at the time: keep them as sent (simulated), with their text.
w(`update public.message_outbox m set status = 'simulated', lang = 'en', to_last3 = right(tn.phones[1], 3), created_at = c.created_at, sent_at = c.created_at + interval '40 seconds',
     body = initcap(u.unit_code) || ' ' || (m.vars ->> 'meter') || ' reading: ' || (m.vars ->> 'reading') || ' (' || (m.vars ->> 'consumption') || ' units) = KSh ' || (m.vars ->> 'amount') || ', added to your ' || (m.vars ->> 'period') || ' bill.'
   from public.charges c, public.tenancies t, public.units u, public.tenants tn
   where m.org_id = ${lit(ORG)} and m.template = 'meter_bill' and m.dedupe_key = 'meter:' || c.id and c.period < '2026-12'
     and t.id = m.tenancy_id and u.id = t.unit_id and tn.id = t.tenant_id;
   update public.message_outbox set body = replace(body, initcap(split_part(body, ' ', 1)), upper(split_part(body, ' ', 1))) where org_id = ${lit(ORG)} and template = 'meter_bill' and status = 'simulated';`);

// ── 7. payments: M-Pesa into the landlord's own Paybill, matched automatically ────────────────────
step(7);
const owed = q<{ tenancy_id: string; month: string; amount: number }>(`select tenancy_id, to_char(due_date, 'YYYY-MM') as month, sum(amount)::bigint as amount
  from public.charges where org_id = ${lit(ORG)} group by 1, 2 order by 2`).map((r) => ({ ...r, amount: Number(r.amount) }));
const bill = (t: T, month: string) => owed.find((o) => o.tenancy_id === t.tenancy && o.month === month)?.amount ?? 0;
type Pay = { t: T; amount: number; date: string; time: string; channel: "c2b" | "bank" | "manual_cash"; ref?: string; billRef?: string; unmatched?: boolean; note?: string };
const pays: Pay[] = [];
for (const t of ten) for (const month of ["2026-09", "2026-10", "2026-11", "2026-12"]) {
  let amount = bill(t, month);
  if (!amount) continue;
  const late = t.unit.code === "ARW-A3";
  let day = late ? pick(9, 12) : pick(1, 5);
  const channel: Pay["channel"] = t.unit.code === "ARG-5" ? "bank" : t.unit.code === "ARW-A1" && month === "2026-12" ? "manual_cash" : "c2b";
  if (month === "2026-12") {
    if (t.unit.code === "ARW-C3") continue; // Ann hasn't paid December: overdue
    if (t.unit.code === "ARW-B2") continue; // Dennis is on a payment plan (below)
    if (t.unit.code === "ARW-A3") { amount = ksh(8000); day = 11; } // Mercy paid part
    if (t.unit.code === "ARW-B3") { pays.push({ t, amount, date: "2026-12-04", time: "19:42", channel: "c2b", billRef: "B3 RENT DEC", unmatched: true }); continue; } // paid from her husband's phone, odd reference
  }
  if (t.unit.code === "ARW-C2" && month === "2026-11") amount += ksh(1000); // paid KSh 1,000 extra: kept as credit
  pays.push({ t, amount, date: `${month}-${String(day).padStart(2, "0")}`, time: `${String(pick(7, 20)).padStart(2, "0")}:${String(pick(0, 59)).padStart(2, "0")}`, channel,
    billRef: channel === "c2b" ? (rnd() < 0.8 ? t.unit.code : t.unit.label) : "", note: channel === "manual_cash" ? "Cash received by the caretaker, banked the same day" : undefined });
}
// Payment plan instalment, January paid early, and today's payments (their receipts go out through the live sender).
pays.push({ t: byCode("ARW-B2"), amount: ksh(10000), date: "2026-12-15", time: "18:05", channel: "c2b", billRef: "ARW-B2" });
pays.push({ t: byCode("ARG-2"), amount: bill(byCode("ARG-2"), "2027-01"), date: "2026-12-27", time: "10:12", channel: "c2b", billRef: "ARG-2" });
pays.push({ t: byCode("ARW-B1"), amount: bill(byCode("ARW-B1"), "2027-01"), date: TODAY, time: "08:20", channel: "c2b", billRef: "ARW-B1" });
pays.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

for (const p of pays) {
  const id = uuid(), ref = p.channel === "bank" ? `BNK${code(8)}` : p.channel === "manual_cash" ? `CASH${code(6)}` : `T${String.fromCharCode(65 + Number(p.date.slice(5, 7)) % 12)}${code(8)}`;
  const paid = at(p.date, p.time);
  w(`insert into public.payments (id, org_id, integration_id, provider_ref, amount, msisdn_hash, msisdn_last3, payer_name, bill_ref, paid_at, channel, match_status, received_at, note)
     values (${lit(id)}, ${lit(ORG)}, ${p.channel === "c2b" ? lit(INTEGRATION) : "null"}, ${lit(ref)}, ${p.amount}, ${p.channel === "c2b" ? lit(p.unmatched ? hex() : p.t.hash) : "null"},
       ${p.channel === "c2b" ? lit(p.unmatched ? "477" : p.t.last3) : "null"}, ${lit(p.unmatched ? "JOHN WAMBUI" : p.t.name.toUpperCase())}, ${lit(p.billRef ?? "")}, ${lit(paid)}, ${lit(p.channel)}, 'pending',
       ${lit(paid)}::timestamptz + interval '4 seconds', ${lit(p.note ?? "")});
     ${p.unmatched
       ? `insert into public.unmatched_queue (payment_id, org_id, suggestions, created_at) values (${lit(id)}, ${lit(ORG)}, ${js([
           { score: 72, reasons: ["Reference “B3 RENT DEC” mentions B3", `Amount equals the KSh ${(p.amount / 100).toLocaleString("en-KE")} owed`], unit_code: "ARW-B3", tenancy_id: p.t.tenancy },
           { score: 35, reasons: ["Reference mentions B3", "Payer name “WAMBUI” matches Lucy Wambui"], unit_code: "ARG-3", tenancy_id: byCode("ARG-3").tenancy }])}, ${lit(paid)}::timestamptz + interval '5 seconds');
          update public.payments set match_status = 'suggested', match_confidence = 72, processed_at = ${lit(paid)}::timestamptz + interval '5 seconds' where id = ${lit(id)};`
       : `select app.apply_payment(${lit(id)}, ${js([{ tenancy_id: p.t.tenancy, amount: p.amount }])}, ${lit(p.channel === "c2b" ? "auto_matched" : "manual")}, ${p.channel === "c2b" ? 98 : 100}, ${p.channel === "c2b" ? "null" : lit(MANAGER)});
          update public.payments set processed_at = ${lit(paid)}::timestamptz + interval '6 seconds' where id = ${lit(id)};
          update public.receipts set created_at = ${lit(paid)}::timestamptz + interval '6 seconds' where payment_id = ${lit(id)};`}`);
}
// Receipts sent before today were delivered at the time (simulated): store their text as the sender would have rendered it.
w(`update public.message_outbox m set kind = 'receipt', status = 'simulated', lang = 'en', to_last3 = right(tn.phones[1], 3), created_at = r.created_at, sent_at = r.created_at + interval '9 seconds',
     body = case when m.template = 'overpayment'
       then 'Received KSh ' || to_char((m.vars ->> 'amount')::bigint / 100.0, 'FM999,999,990') || ' for ' || (m.vars ->> 'unit') || '. KSh ' || to_char((m.vars ->> 'credit')::bigint / 100.0, 'FM999,999,990') || ' has been kept as credit for your next rent. Receipt ' || (m.vars ->> 'receipt_no') || '.'
       else 'Received KSh ' || to_char((m.vars ->> 'amount')::bigint / 100.0, 'FM999,999,990') || ' for ' || (m.vars ->> 'unit') || '. Receipt ' || (m.vars ->> 'receipt_no') || '. Balance: KSh ' || to_char((m.vars ->> 'balance')::bigint / 100.0, 'FM999,999,990') || '. Thank you! rentife.co.ke/r/' || (m.vars ->> 'verify_code') end
   from public.receipts r, public.tenancies t, public.tenants tn
   where m.org_id = ${lit(ORG)} and m.receipt_id = r.id and r.created_at < '2026-12-26' and t.id = m.tenancy_id and tn.id = t.tenant_id;`);

// ── 8. payment plan for Dennis (ARW-B2) ───────────────────────────────────────────────────────────
step(8);
const b2 = byCode("ARW-B2"), b2Dec = bill(b2, "2026-12");
w(`${as(MANAGER)} select public.create_payment_plan(${lit(b2.tenancy)}, ${js([{ due_date: TODAY, amount: ksh(10000) }, { due_date: "2027-01-10", amount: b2Dec - ksh(10000) }])}, 'Lost a contract in November; agreed two instalments on the phone.');
   update public.plan_instalments set due_date = '2026-12-15' where n = 1 and plan_id = (select id from public.payment_plans where tenancy_id = ${lit(b2.tenancy)});
   update public.payment_plans set status = 'active', accepted_at = '2026-12-08T19:30:00+03:00', created_at = '2026-12-08T11:00:00+03:00' where tenancy_id = ${lit(b2.tenancy)};
   update public.message_outbox set status = 'simulated', lang = 'en', created_at = '2026-12-08T11:00:00+03:00', sent_at = '2026-12-08T11:00:30+03:00', to_last3 = ${lit(b2.last3)},
     body = 'Arwign Homes: your payment plan for ARW-B2: KSh 10,000 on 15 Dec, KSh ' || ${lit((b2Dec / 100 - 10000).toLocaleString("en-KE"))} || ' on 10 Jan. Accept here: rentife.co.ke/p/…'
   where org_id = ${lit(ORG)} and template = 'plan_created';`);

// ── 9. maintenance, expenses and the owner's approval ─────────────────────────────────────────────
step(9);
const tk = (unit: string, title: string, text: string, prio: string, who: string) => {
  const found = `select number n from public.tickets where org_id = ${lit(ORG)} and title = ${lit(title)}`;
  if (STEP < FROM || STEP > TO || q(found).length) return found;
  return `${as(who)} select public.create_ticket(${lit(byCode(unit).unit.id)}, ${lit(title)}, ${lit(text)}, null, ${lit(prio)}) n;`;
};
const [t1] = q<{ n: number }>(tk("ARW-B1", "Kitchen tap leaking", "Tap drips all night, water collecting under the sink.", "normal", CARETAKER));
const [t2] = q<{ n: number }>(tk("ARG-2", "Bedroom window won't close", "The sliding window in the main bedroom is off its track and won't lock.", "normal", MANAGER));
const [t3] = q<{ n: number }>(tk("ARW-A2", "Socket in the living room sparks", "Sparks when I plug in the iron. I've stopped using it.", "urgent", MANAGER));
w(`update public.tickets set source = 'portal' where org_id = ${lit(ORG)} and number = ${t3.n};
   update public.tickets set status = 'done', vendor_id = ${vendor("Mwangi Plumbing")}, cost = ${ksh(1500)}, created_at = '2026-12-02T08:40:00+03:00', updated_at = '2026-12-03T16:20:00+03:00',
     closed_at = '2026-12-03T16:20:00+03:00', tenant_confirmed_at = '2026-12-04T07:55:00+03:00' where org_id = ${lit(ORG)} and number = ${t1.n};
   update public.tickets set status = 'in_progress', vendor_id = ${vendor("Otieno Glass & Aluminium")}, created_at = '2026-12-21T10:15:00+03:00', updated_at = '2026-12-23T09:00:00+03:00' where org_id = ${lit(ORG)} and number = ${t2.n};
   update public.tickets set created_at = '2026-12-27T20:31:00+03:00', updated_at = '2026-12-27T20:31:00+03:00' where org_id = ${lit(ORG)} and number = ${t3.n};
   insert into public.ticket_events (org_id, ticket_id, kind, from_status, to_status, note, by_user, by_tenant, at)
   select ${lit(ORG)}, k.id, e.kind, e.f, e.t, coalesce(e.note, ''), e.by_user::uuid, e.by_tenant, e.at::timestamptz from public.tickets k,
   (values (${t1.n}, 'assigned', 'new', 'assigned', null, ${lit(MANAGER)}, false, '2026-12-02T09:05:00+03:00'),
           (${t1.n}, 'cost', null, null, 'KSh 1500', ${lit(MANAGER)}, false, '2026-12-03T16:10:00+03:00'),
           (${t1.n}, 'status', 'assigned', 'done', 'Washer replaced, no more leak.', ${lit(CARETAKER)}, false, '2026-12-03T16:20:00+03:00'),
           (${t1.n}, 'tenant_confirmed', null, null, 'Tenant confirmed the fix', null, true, '2026-12-04T07:55:00+03:00'),
           (${t2.n}, 'assigned', 'new', 'assigned', null, ${lit(MANAGER)}, false, '2026-12-21T10:30:00+03:00'),
           (${t2.n}, 'status', 'assigned', 'in_progress', 'Glazier coming back with a new roller on the 29th.', ${lit(MANAGER)}, false, '2026-12-23T09:00:00+03:00'))
     as e(n, kind, f, t, note, by_user, by_tenant, at) where k.org_id = ${lit(ORG)} and k.number = e.n;
   update public.ticket_events set at = (select created_at from public.tickets where id = ticket_id) where org_id = ${lit(ORG)} and kind = 'created';
   delete from public.message_outbox where org_id = ${lit(ORG)} and template = 'ticket_update';
   insert into public.tickets (org_id, number, property_id, title, description, source, status, priority, vendor_id, cost, created_at, updated_at)
   values (${lit(ORG)}, app.next_ticket_number(${lit(ORG)}), ${lit(P2)}, 'Gate motor not working', 'Main gate has to be opened by hand since Friday. Quote: KSh 18,000 for a new control board.',
     'caretaker', 'assigned', 'urgent', ${vendor("Gatekeeper Automation")}, null, '2026-12-19T07:10:00+03:00', '2026-12-20T12:00:00+03:00');
   update public.tickets set cost = ${ksh(18000)} where org_id = ${lit(ORG)} and title = 'Gate motor not working';`);
// Repair costs became expenses automatically (approved under the owner's approval limit; the gate needs Grace's OK).
w(`${as(MANAGER)} select public.create_expense(${lit(P2)}, 'cleaning', 'Deep clean of stairs and common areas', ${ksh(3000)}, '2026-11-15');
   update public.expenses set spent_on = '2026-12-03', created_by = ${lit(MANAGER)} where org_id = ${lit(ORG)} and ticket_id = (select id from public.tickets where org_id = ${lit(ORG)} and number = ${t1.n});
   update public.expenses set spent_on = '2026-12-20', created_by = ${lit(MANAGER)} where org_id = ${lit(ORG)} and ticket_id = (select id from public.tickets where org_id = ${lit(ORG)} and title = 'Gate motor not working');
   update public.expenses set created_at = spent_on::timestamptz + interval '15 hours', decided_at = case when status <> 'pending' then spent_on::timestamptz + interval '15 hours' end where org_id = ${lit(ORG)};`);

// ── 10. deposits, inspections, notice to move out, listings, notices ──────────────────────────────
step(10);
w(`${as(OWNER_UID)} ${ten.map((t) => `select public.deposit_entry(${lit(t.tenancy)}, 'held', ${ksh(t.unit.rent)}, 'Deposit paid at move-in', null, null, null);`).join("\n")}`);
const c1 = byCode("ARW-C1"), g6 = byCode("ARG-6");
const rooms: [string, string[]][] = [["Living room", ["Walls and paint", "Floor", "Windows and glass", "Front door and lock", "Lights and sockets"]], ["Bedroom 1", ["Walls and paint", "Floor", "Wardrobe"]],
  ["Bedroom 2", ["Walls and paint", "Floor", "Windows"]], ["Kitchen", ["Sink and tap", "Cabinets", "Cooker point"]], ["Bathroom", ["Toilet", "Shower", "Tiles", "Water heater"]], ["General", ["Keys handed over", "Meters (note readings)"]]];
const items = rooms.flatMap(([room, list]) => list.map((item) => ({ key: `${room}-${item}`.toLowerCase().replace(/[^a-z0-9]+/g, "-"), room, item, condition: item === "Tiles" ? "fair" : "good",
  note: item === "Tiles" ? "Two cracked tiles behind the toilet (already there at move-in)" : item === "Meters (note readings)" ? `Water ${water0["ARW-C1"]}, electricity ${power0["ARW-C1"]}` : "", photos: [] })));
w(`${as(CARETAKER)}
   select public.save_inspection(null, ${lit(c1.tenancy)}, 'move_in', '2br', null, false, '2026-11-01');
   select public.save_inspection((select id from public.inspections where tenancy_id = ${lit(c1.tenancy)}), ${lit(c1.tenancy)}, 'move_in', '2br', ${js(items)}, true, '2026-11-01');
   select public.save_inspection(null, ${lit(g6.tenancy)}, 'move_out', '3br', null, false, '2027-01-31');
   update public.inspections set created_at = '2026-11-01T10:00:00+03:00', completed_at = '2026-11-01T10:40:00+03:00', tenant_ack_at = '2026-11-01T18:02:00+03:00' where tenancy_id = ${lit(c1.tenancy)};
   update public.inspections set created_at = '2026-12-10T10:20:00+03:00' where tenancy_id = ${lit(g6.tenancy)};
   update public.message_outbox set status = 'simulated', lang = 'en', created_at = '2026-11-01T10:40:00+03:00', sent_at = '2026-11-01T10:40:20+03:00', to_last3 = ${lit(c1.last3)},
     body = 'Arwign Homes notice: Your move-in inspection report is ready. Please check and acknowledge it in your rent account.' where org_id = ${lit(ORG)} and dedupe_key like 'insp:%';
   insert into public.listings (org_id, unit_id, slug, title, description, rent, amenities, contact_phone, published, created_at) values
   (${lit(ORG)}, ${lit(units.find((u) => u.code === "ARW-C4")!.id)}, 'arwign-homes-westlands-2-bedroom-c4', '2-bedroom to let at Arwign Homes, Westlands',
    'Bright second-floor 2-bedroom off Waiyaki Way. Water metered (KSh 150 per unit), electricity sub-metered (KSh 25 per unit), garbage KSh 300 a month. Deposit: one month.', ${ksh(26000)},
    array['Water 24/7', 'Parking', 'Borehole backup', 'Caretaker on site'], '+254700000100', true, '2026-12-01T09:00:00+03:00'),
   (${lit(ORG)}, ${lit(units.find((u) => u.code === "ARG-8")!.id)}, 'arwign-gardens-kilimani-3-bedroom-8', '3-bedroom to let at Arwign Gardens, Kilimani',
    'Spacious 3-bedroom on the first floor in a gated compound. Service charge KSh 2,500 a month covers security, cleaning and common lights. Water KSh 180 per unit.', ${ksh(40000)},
    array['Gated', '24h security', 'Parking for 2', 'Backup generator'], '+254700000100', true, '2026-12-01T09:05:00+03:00');`);
w(`${as(MANAGER)} select public.create_notice(${lit(ORG)}, ${lit(P1)}, null, 'Water interruption on Saturday',
     'Water will be off on Saturday 2 January from 9am to 1pm while the tank is cleaned. Please store some water on Friday. Thank you.',
     'Maji yatakatika Jumamosi tarehe 2 Januari kuanzia saa tatu asubuhi hadi saa saba mchana tanki likisafishwa. Tafadhali hifadhi maji Ijumaa. Asante.', null);`);

// ── 11. owner statement for Grace (November, remitted) and tax filings for the landlord's own block ─
step(11);
const nov = q<{ name: string; kind: string; credit: number; debit: number }>(`select pr.name, l.kind, l.credit, l.debit from public.ledger_entries l join public.tenancies t on t.id = l.tenancy_id
  join public.units u on u.id = t.unit_id join public.properties pr on pr.id = u.property_id
  where l.org_id = ${lit(ORG)} and pr.owner_id = ${lit(GRACE)} and l.kind in ('payment', 'reversal') and l.effective_date >= '2026-11-01' and l.effective_date < '2026-12-01'`);
const novExp = q<{ description: string; category: string; amount: number; status: string; spent_on: string }>(`select description, category, amount, status, spent_on::text from public.expenses where property_id = ${lit(P2)} and spent_on >= '2026-11-01' and spent_on < '2026-12-01'`);
const rule = { rate_bp: 800, fixed_per_unit: 0 };
const occ = ten.filter((t) => t.unit.prop === P2).length;
const st = ownerStatement({ received: nov.filter((c) => c.kind === "payment").map((c) => Number(c.credit)), reversed: [], expenses: novExp.map((e) => ({ amount: Number(e.amount), approved: e.status === "approved" })), occupiedUnits: occ, rule, carriedIn: 0 });
const lines = { byProperty: [{ name: "Arwign Gardens", units: 8, occupied: occ, received: st.gross }], expenses: novExp.map((e) => ({ ...e, amount: Number(e.amount) })) };
w(`${as(MANAGER)} select public.save_owner_statement(${lit(ORG)}, ${lit(GRACE)}, '2026-11', ${js({ ...st, rule, lines })});
   update public.owner_statements set generated_at = '2026-12-05T06:00:00+03:00', emailed_at = '2026-12-05T06:01:00+03:00', remitted_at = '2026-12-06T11:30:00+03:00', remit_ref = 'TL6RXK29QM'
   where org_id = ${lit(ORG)} and period = '2026-11';`);
for (const period of ["2026-10", "2026-11"]) {
  const next = period === "2026-10" ? "2026-11" : "2026-12";
  const [{ gross }] = q<{ gross: number }>(`select coalesce(sum(a.amount), 0)::bigint gross from public.allocations a join public.ledger_entries l on l.id = a.ledger_entry_id join public.charges ch on ch.id = a.charge_id
    join public.tenancies t on t.id = ch.tenancy_id join public.units u on u.id = t.unit_id where u.property_id = ${lit(P1)} and ch.charge_type = 'rent' and l.kind = 'payment'
    and l.effective_date >= '${period}-01' and l.effective_date < '${next}-01'`);
  const tax = taxForMonth(period, Number(gross), { rate_bp: 750, due_day: 20, band_min: 28800000, band_max: 1500000000, non_resident_rate_bp: 3000 });
  w(`${as(OWNER_UID)} select public.mark_tax_filed(${lit(ORG)}, null, ${lit(period)}, ${Number(gross)}, ${tax.tax}, ${lit(`KRA-MRI-${period.replace("-", "")}-${code(6)}`)});
     update public.tax_filings set filed_at = ${lit(at(`${next}-${period === "2026-10" ? "18" : "19"}`, "14:00"))} where org_id = ${lit(ORG)} and period = ${lit(period)};`);
}

// ── 12. Rentife plan: 30-day trial started by the first matched payment ───────────────────────────
step(12);
w(`update public.subscriptions set status = 'trial', first_match_at = '2026-12-27T10:12:00+03:00', trial_ends_on = '2027-01-26' where org_id = ${lit(ORG)};`);

// ── 13. activity log: write-once, so it shows when this demo was entered (no changes made here) ─
step(13);

// ── 14. January bills: the itemised SMS (rent + water units × rate + electricity + garbage/service) ─
step(14);
// Queued now as the "3 days before" reminder; the live sender renders each tenant's own itemised bill.
w(`insert into public.message_outbox (org_id, tenancy_id, tenant_id, kind, template, vars, scheduled_for, dedupe_key)
   select t.org_id, t.id, t.tenant_id, 'reminder', 'reminder_t_minus_3', jsonb_build_object('amount', b.balance, 'due_date', '2027-01-05'), now(), 'demo-jan-bill:' || t.id
   from public.tenancies t join public.tenancy_balances b on b.tenancy_id = t.id where t.org_id = ${lit(ORG)} and b.balance > 0
   on conflict do nothing;`);

const summary = q(`select (select count(*) from public.units where org_id = ${lit(ORG)}) units, (select count(*) from public.tenancies where org_id = ${lit(ORG)}) tenancies,
  (select count(*) from public.charges where org_id = ${lit(ORG)}) charges, (select count(*) from public.payments where org_id = ${lit(ORG)}) payments,
  (select count(*) from public.receipts where org_id = ${lit(ORG)}) receipts, (select count(*) from public.meter_readings where org_id = ${lit(ORG)}) readings,
  (select count(*) from public.message_outbox where org_id = ${lit(ORG)}) messages`);
console.log("Arwign Homes demo seeded:", JSON.stringify(summary[0]));
console.log("Team logins (no password yet: use “Forgot password?” on the sign-in page):", { manager: `${EMAIL_BASE}+manager@gmail.com`, caretaker: `${EMAIL_BASE}+caretaker@gmail.com`, owner: `${EMAIL_BASE}+owner@gmail.com` });
