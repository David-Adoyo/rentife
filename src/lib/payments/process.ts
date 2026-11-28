import "server-only";
import { scorePayment, type Candidate, type PayerLink } from "@/core/matching";
import { withPaymentsDb } from "./db";
import { tenantPhoneHashes } from "./phone";

/**
 * Drain the payments_ingest queue: score each new payment, then auto-match it (allocation, receipt and
 * SMS happen in the same database transaction) or put it in the review queue with up to 3 suggestions.
 * Safe to run concurrently: pgmq hides a message while it is being processed, and auto_match/queue only
 * act on payments still "pending".
 */
export async function drainQueue(max = 200): Promise<{ processed: number; auto: number; review: number }> {
  return withPaymentsDb((sql) => drain(sql, max));
}

async function drain(sql: Parameters<Parameters<typeof withPaymentsDb>[0]>[0], max: number) {
  const out = { processed: 0, auto: 0, review: 0 };
  const cache = new Map<string, { candidates: Candidate[]; links: PayerLink[] }>();
  while (out.processed < max) {
    const msgs = await sql<{ msg_id: number; message: { payment_id: string } }[]>`select msg_id, message from pgmq.read('payments_ingest', 60, 25)`;
    if (!msgs.length) break;
    for (const m of msgs) {
      const [p] = await sql`select id, org_id, amount, bill_ref, msisdn_hash, msisdn_last3, payer_name, match_status from public.payments where id = ${m.message.payment_id}`;
      if (p && p.match_status === "pending") {
        // Balances change as payments apply, so reload the organisation after every auto-match.
        let data = cache.get(p.org_id);
        if (!data) { data = await loadCandidates(sql, p.org_id); cache.set(p.org_id, data); }
        const r = scorePayment({ bill_ref: p.bill_ref, msisdn_hash: p.msisdn_hash, msisdn_last3: p.msisdn_last3, payer_name: p.payer_name, amount: Number(p.amount) }, data.candidates, data.links);
        if (r.decision === "auto" && r.winner) {
          await sql`select public.auto_match_payment(${p.id}, ${r.winner.tenancy_id}, ${r.winner.score})`;
          cache.delete(p.org_id);
          out.auto++;
        } else {
          const suggestions = r.ranked.map((s) => ({ tenancy_id: s.tenancy_id, unit_code: s.unit_code, score: s.score, reasons: s.reasons }));
          await sql`select public.queue_payment(${p.id}, ${sql.json(suggestions)})`;
          out.review++;
        }
      }
      await sql`select pgmq.delete('payments_ingest', ${m.msg_id}::bigint)`;
      out.processed++;
    }
  }
  return out;
}

export async function loadCandidates(sql: Parameters<Parameters<typeof withPaymentsDb>[0]>[0], orgId: string): Promise<{ candidates: Candidate[]; links: PayerLink[] }> {
  const rows = await sql`
    select t.id as tenancy_id, u.unit_code, tn.full_name, tn.phones, t.rent_amount, coalesce(b.balance, 0) as balance,
           coalesce((select array_agg(uc.code) from public.unit_codes uc where uc.unit_id = u.id and not uc.is_primary), '{}') as aliases,
           coalesce((select array_agg(distinct p.payer_name) from public.payments p where p.matched_tenancy_id = t.id and p.payer_name <> ''), '{}') as payer_names
    from public.tenancies t
    join public.units u on u.id = t.unit_id
    join public.tenants tn on tn.id = t.tenant_id
    left join public.tenancy_balances b on b.tenancy_id = t.id
    where t.org_id = ${orgId} and (t.status <> 'ended' or coalesce(b.balance, 0) > 0)`;
  const links = await sql<PayerLink[]>`select msisdn_hash, tenancy_id, strength from public.payer_links where org_id = ${orgId}`;
  return {
    candidates: rows.map((r) => ({
      tenancy_id: r.tenancy_id, unit_code: r.unit_code, aliases: r.aliases as string[],
      names: [r.full_name as string, ...(r.payer_names as string[])], phone_hashes: tenantPhoneHashes(r.phones as string[]),
      rent: Number(r.rent_amount), balance: Number(r.balance),
    })),
    links: links.map((l) => ({ ...l, strength: Number(l.strength) })),
  };
}
