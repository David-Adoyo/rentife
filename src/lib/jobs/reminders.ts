import "server-only";
import { remindersFor, LANDLORD_OFFSETS, iso } from "@/core/reminders";
import { withJobsDb } from "@/lib/db/short";
import { todayKE } from "@/core/billing";

const DEFAULT_OFFSETS = [-3, 0, 3, 7];

/**
 * Daily reminder run (09:00 Nairobi): for every organisation, queue today's reminders (deduplicated, so a
 * second run the same day adds nothing), landlord alerts, plan instalment reminders and plan checks.
 */
export async function runReminders(today = todayKE()) {
  return withJobsDb(async (sql) => {
    const orgs = await sql`select id, quiet_start::text qs, quiet_end::text qe from public.organisations where archived_at is null`;
    const holidays = new Set((await sql`select day::text from public.public_holidays`).map((h) => h.day as string));
    const summary = { orgs: orgs.length, tenant: 0, landlord: 0, plans: 0 };
    for (const o of orgs) {
      const [rule] = await sql`select offsets, active from public.reminder_rules where org_id = ${o.id} and property_id is null order by created_at limit 1`;
      if (rule && !rule.active) continue;
      const offsets = (rule?.offsets as number[] | undefined) ?? DEFAULT_OFFSETS;
      const charges = await sql`select cb.id charge_id, cb.tenancy_id, cb.due_date::text due_date, cb.outstanding, cb.period
        from public.charge_balances cb join public.tenancies t on t.id = cb.tenancy_id
        where cb.org_id = ${o.id} and cb.charge_type = 'rent' and cb.outstanding > 0 and t.status <> 'ended'
          and cb.due_date between ${today}::date - 31 and ${today}::date + 3`;
      const tenancies = await sql`select t.id tenancy_id, t.tenant_id, coalesce(b.balance, 0) balance, u.unit_code,
          exists (select 1 from public.payment_plans p where p.tenancy_id = t.id and p.status = 'active') plan_active
        from public.tenancies t join public.units u on u.id = t.unit_id left join public.tenancy_balances b on b.tenancy_id = t.id
        where t.org_id = ${o.id} and t.status <> 'ended'`;
      const tenantOf = new Map(tenancies.map((t) => [t.tenancy_id as string, t.tenant_id as string]));
      const quiet = { start: String(o.qs).slice(0, 5), end: String(o.qe).slice(0, 5) };
      const r = remindersFor({
        today, offsets, quiet, holidays,
        charges: charges.map((c) => ({ charge_id: c.charge_id, tenancy_id: c.tenancy_id, due_date: c.due_date, outstanding: Number(c.outstanding), period: c.period })),
        tenancies: tenancies.map((t) => ({ tenancy_id: t.tenancy_id, balance: Number(t.balance), plan_active: !!t.plan_active, unit_code: t.unit_code, tenant_name: "" })),
      });
      const rows: Record<string, unknown>[] = r.tenant.map((m) => ({ org_id: o.id, tenancy_id: m.tenancy_id, tenant_id: tenantOf.get(m.tenancy_id), kind: "reminder",
        template: m.template, vars: { amount: m.amount, due_date: m.due_date }, scheduled_for: m.scheduled_for, dedupe_key: m.dedupe_key }));
      for (const a of r.landlord.filter((x) => LANDLORD_OFFSETS.includes(x.days))) {
        rows.push({ org_id: o.id, kind: "alert", audience: "landlord", template: a.days === 7 ? "landlord_t_plus_7_alert" : "landlord_overdue_summary",
          vars: { days: a.days, count: a.count, total: a.total }, scheduled_for: a.scheduled_for, dedupe_key: a.dedupe_key });
      }
      // Payment plans: remind the day before and on each instalment; mark missed or completed.
      const plans = await sql`select p.id, p.tenancy_id, p.created_at, t.tenant_id, coalesce(b.balance, 0) balance,
          (select coalesce(sum(l.credit), 0) from public.ledger_entries l where l.tenancy_id = p.tenancy_id and l.kind = 'payment' and l.created_at >= p.created_at) paid
        from public.payment_plans p join public.tenancies t on t.id = p.tenancy_id left join public.tenancy_balances b on b.tenancy_id = p.tenancy_id
        where p.org_id = ${o.id} and p.status = 'active'`;
      for (const p of plans) {
        const ins = await sql`select n, due_date::text d, amount from public.plan_instalments where plan_id = ${p.id} order by n`;
        let cumulative = 0;
        for (const i of ins) {
          if (i.d < today) cumulative += Number(i.amount);
          for (const [off, tpl] of [[-1, "reminder_t_minus_3"], [0, "reminder_t0"]] as const) {
            const d = new Date(`${i.d}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + off);
            if (d.toISOString().slice(0, 10) === today) rows.push({ org_id: o.id, tenancy_id: p.tenancy_id, tenant_id: p.tenant_id, kind: "reminder", plan_id: p.id,
              template: tpl, vars: { amount: Number(i.amount), due_date: i.d }, scheduled_for: iso(today, "09:00"), dedupe_key: `plan:${p.id}:${i.n}:${off}` });
          }
        }
        if (Number(p.balance) <= 0) { await sql`select public.set_plan_status(${p.id}, 'completed')`; summary.plans++; }
        else if (Number(p.paid) < cumulative) {
          await sql`select public.set_plan_status(${p.id}, 'missed')`; summary.plans++;
          rows.push({ org_id: o.id, kind: "alert", audience: "landlord", template: "landlord_overdue_summary", vars: { days: 0, count: 1, total: cumulative - Number(p.paid) },
            dedupe_key: `planmiss:${p.id}` });
        }
      }
      if (rows.length) {
        const tenantRows = rows.filter((x) => x.audience !== "landlord"), landlordRows = rows.filter((x) => x.audience === "landlord");
        const [{ n: a }] = await sql`select public.queue_messages(${sql.json(tenantRows as never)}) as n`;
        const [{ n: b }] = await sql`select public.queue_messages(${sql.json(landlordRows as never)}) as n`;
        summary.tenant += Number(a); summary.landlord += Number(b); // newly queued (duplicates are ignored)
      }
    }
    return summary;
  });
}
