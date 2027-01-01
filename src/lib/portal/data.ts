import "server-only";
import { withJobsDb } from "@/lib/db/short";

/** Everything the portal home shows, for one tenant. Read with the service connection, scoped by tenant id. */
export async function portalData(tenantId: string) {
  return withJobsDb(async (sql) => {
    const [tenant] = await sql`select id, org_id, full_name, phones, email, preferred_language::text lang, consent_sms, consent_whatsapp, email_opt_out_at, portal_link_version from public.tenants where id = ${tenantId}`;
    if (!tenant) return null;
    const tenancies = await sql`select t.id, t.status, t.start_date::text, t.end_date::text, t.rent_amount, t.due_day, u.unit_code, u.label, u.property_id, p.name property, p.logo_path, p.brand_color,
        coalesce(b.balance, 0)::bigint balance
      from public.tenancies t join public.units u on u.id = t.unit_id join public.properties p on p.id = u.property_id
      left join public.tenancy_balances b on b.tenancy_id = t.id where t.tenant_id = ${tenantId}
      order by (t.status = 'ended'), t.start_date desc`;
    const tenancy = tenancies[0] ?? null;
    const [org] = await sql`select o.name, o.contact_phone, ps.method, ps.shortcode, ps.bank_account_hint,
        (select i.id from public.payment_integrations i where i.org_id = o.id and i.passkey_id is not null and i.status in ('connected', 'registered')) stk_integration
      from public.organisations o left join public.payment_settings ps on ps.org_id = o.id where o.id = ${tenant.org_id}`;
    if (!tenancy) return { tenant, tenancy: null, tenancies, org, receipts: [], notices: [], plan: null, nextDue: null, tickets: [], stk: null, meters: [], inspections: [] };
    const [receipts, notices, [plan], [nextDue], tickets, [stk]] = await Promise.all([
      sql`select r.id, r.number, r.amount, r.created_at, r.voided_at, p.paid_at from public.receipts r join public.payments p on p.id = r.payment_id
          where r.tenancy_id = ${tenancy.id} order by r.created_at desc limit 24`,
      sql`select n.id, n.title, n.body_en, n.body_sw, n.scheduled_for from public.notices n
          where n.org_id = ${tenant.org_id} and n.scheduled_for <= now() and (n.property_id is null or n.property_id = ${tenancy.property_id})
            and n.created_at > now() - interval '90 days' order by n.scheduled_for desc limit 10`,
      sql`select p.id, p.status, p.total, (select json_agg(json_build_object('due_date', i.due_date, 'amount', i.amount) order by i.n) from public.plan_instalments i where i.plan_id = p.id) instalments
          from public.payment_plans p where p.tenancy_id = ${tenancy.id} and p.status in ('proposed', 'active') limit 1`,
      sql`select due_date::text, outstanding from public.charge_balances where tenancy_id = ${tenancy.id} and outstanding > 0 order by due_date limit 1`,
      sql`select number, title, status, created_at, closed_at, tenant_confirmed_at, (status = 'done' and closed_at > now() - interval '72 hours' and tenant_confirmed_at is null) can_feedback
          from public.tickets where tenancy_id = ${tenancy.id} order by created_at desc limit 5`,
      sql`select status, result_desc, created_at from public.stk_requests where tenancy_id = ${tenancy.id} order by created_at desc limit 1`,
    ]);
    const [meters, inspections] = await Promise.all([
      sql`select c.id, c.description, c.amount, c.period, c.evidence_path from public.charges c where c.tenancy_id = ${tenancy.id} and c.source = 'meter' order by c.created_at desc limit 6`,
      sql`select id, kind, completed_at, tenant_ack_at from public.inspections where tenancy_id = ${tenancy.id} and status = 'completed' order by completed_at desc limit 3`,
    ]);
    return { tenant, tenancy, tenancies, org, receipts, notices, plan: plan ?? null, nextDue: nextDue ?? null, tickets, stk: stk ?? null, meters, inspections };
  });
}
export type PortalData = NonNullable<Awaited<ReturnType<typeof portalData>>>;
