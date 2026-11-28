import { mobileRoute, MobileError, plain, preflight, today, type MobileCtx } from "@/lib/mobile/context";
import { isImage, signed, upload } from "@/lib/storage";
import { itemsOf } from "@/lib/inspections";
import type { Home, InspectionItem, Me, PaymentRow, ReviewItem, Round, TenancyOption, Ticket } from "@/core/mobile-api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

/**
 * API for the Rentife Expo app (landlords and caretakers). Every query runs as the signed-in user, so RLS and the
 * database functions enforce the same rules as the web app; the role checks here only give friendlier messages.
 */
type H = (ctx: MobileCtx, req: Request, id?: string) => Promise<unknown>;

const one = <T,>(x: unknown) => (Array.isArray(x) ? x[0] : x) as T | null;
const needMoney = (c: MobileCtx) => { if (!c.can.seeMoney) throw new MobileError(403, "Payments are only shown to owners, managers and accountants.", "forbidden"); };
const needEdit = (c: MobileCtx) => { if (!c.can.edit) throw new MobileError(403, "Only owners and managers can do this.", "forbidden"); };
const fail = (m: string) => { throw new MobileError(/read-only/i.test(m) ? 402 : 400, plain(m), /read-only/i.test(m) ? "read_only" : undefined); };
const body = async (req: Request) => { try { return (await req.json()) as Record<string, unknown>; } catch { return {}; } };
const uuid = (v: unknown) => { const s = String(v ?? ""); if (!/^[0-9a-f-]{36}$/.test(s)) throw new MobileError(400, "Bad request"); return s; };

async function tenancyLabels(c: MobileCtx) {
  const { data } = await c.supabase.from("tenancies").select("id, status, tenants(full_name, phones), units(unit_code)").eq("org_id", c.org.id);
  return new Map((data ?? []).map((t) => [t.id as string, {
    unit: one<{ unit_code: string }>(t.units)?.unit_code ?? "", tenant: one<{ full_name: string }>(t.tenants)?.full_name ?? "",
    phones: one<{ phones: string[] }>(t.tenants)?.phones ?? [], status: t.status as string }]));
}

async function paymentRows(c: MobileCtx, status: string, limit: number): Promise<PaymentRow[]> {
  let q = c.supabase.from("payments").select("id, amount, payer_name, msisdn_last3, bill_ref, paid_at, channel, match_status, matched_tenancy_id")
    .eq("org_id", c.org.id).order("paid_at", { ascending: false }).limit(limit);
  if (status === "waiting") q = q.in("match_status", ["pending", "suggested", "unmatched"]);
  else if (status === "matched") q = q.in("match_status", ["auto_matched", "manual", "split"]);
  const [{ data }, labels] = await Promise.all([q, tenancyLabels(c)]);
  return (data ?? []).map((p) => { const t = p.matched_tenancy_id ? labels.get(p.matched_tenancy_id) : undefined;
    return { id: p.id, amount: Number(p.amount), payer_name: p.payer_name, msisdn_last3: p.msisdn_last3, bill_ref: p.bill_ref, paid_at: p.paid_at,
      channel: p.channel, match_status: p.match_status, unit: t?.unit ?? null, tenant: t?.tenant ?? null }; });
}

const routes: Record<string, { GET?: H; POST?: H; DELETE?: H }> = {
  me: {
    GET: async (c, req): Promise<Me> => {
      const device = req.headers.get("x-rentife-device");
      if (device && /^[A-Za-z0-9-]{16,64}$/.test(device)) {
        const { noteSignIn } = await import("@/lib/security/devices");
        await noteSignIn(c.supabase, c.user.email, `app:${device}`, "the Rentife app on Android");
      }
      return { user: { id: c.user.id, email: c.user.email ?? null }, org: c.org, orgs: c.orgs, role: c.role, can: c.can };
    },
  },

  home: {
    GET: async (c): Promise<Home> => {
      const period = today().slice(0, 7);
      const [{ data: board }, { data: tickets }, { data: readings }, { data: insp }] = await Promise.all([
        c.supabase.from("unit_board").select("id, status, rent_amount").eq("org_id", c.org.id),
        c.supabase.from("tickets").select("id, status, assigned_to").eq("org_id", c.org.id).in("status", ["new", "assigned", "in_progress"]),
        c.supabase.from("meter_readings").select("unit_id").eq("org_id", c.org.id).eq("period", period),
        c.supabase.from("inspections").select("id").eq("org_id", c.org.id).neq("status", "completed"),
      ]);
      const units = board ?? [];
      const live = units.filter((u) => u.status === "occupied" || u.status === "notice");
      const read = new Set((readings ?? []).map((r) => r.unit_id));
      let money: Home["money"] = null;
      if (c.can.seeMoney) {
        const [{ data: month }, { count: toReview }, { data: balances }, recent, labels] = await Promise.all([
          c.supabase.from("payments").select("amount, match_status").eq("org_id", c.org.id).gte("paid_at", `${period}-01T00:00:00+03:00`),
          c.supabase.from("unmatched_queue").select("payment_id", { count: "exact", head: true }).eq("org_id", c.org.id).is("resolved_at", null),
          c.supabase.from("tenancy_balances").select("tenancy_id, balance").eq("org_id", c.org.id),
          paymentRows(c, "all", 8),
          tenancyLabels(c),
        ]);
        const counted = (month ?? []).filter((p) => !["not_ours", "reversed"].includes(p.match_status));
        const decided = counted.filter((p) => p.match_status !== "pending");
        money = {
          collected: counted.reduce((s, p) => s + Number(p.amount), 0),
          expected: live.reduce((s, u) => s + Number(u.rent_amount ?? 0), 0),
          arrears: (balances ?? []).filter((b) => ["active", "notice"].includes(labels.get(b.tenancy_id)?.status ?? ""))
            .reduce((s, b) => s + Math.max(0, Number(b.balance)), 0),
          toReview: toReview ?? 0,
          autoRate: decided.length ? Math.round((100 * decided.filter((p) => p.match_status === "auto_matched").length) / decided.length) : null,
          recent,
        };
      }
      return {
        money,
        units: { total: units.length, occupied: units.filter((u) => u.status === "occupied").length, vacant: units.filter((u) => u.status === "vacant").length,
          notice: units.filter((u) => u.status === "notice").length },
        today: { repairs: (tickets ?? []).filter((k) => k.status === "new" || k.assigned_to === c.user.id).length,
          metersToRead: units.filter((u) => u.status !== "vacant" && !read.has(u.id)).length, metersTotal: units.filter((u) => u.status !== "vacant").length,
          inspections: (insp ?? []).length },
      };
    },
  },

  payments: {
    GET: async (c, req) => { needMoney(c); const s = new URL(req.url).searchParams.get("status") ?? "all"; return { payments: await paymentRows(c, s, 100) }; },
  },

  review: {
    GET: async (c) => {
      needMoney(c);
      const [{ data }, labels] = await Promise.all([
        c.supabase.from("unmatched_queue").select("payment_id, suggestions, payments(id, amount, payer_name, msisdn_last3, bill_ref, paid_at, provider_ref)")
          .eq("org_id", c.org.id).is("resolved_at", null).order("created_at").limit(50),
        tenancyLabels(c),
      ]);
      const items: ReviewItem[] = (data ?? []).filter((q) => q.payments).map((q) => {
        const p = one<Omit<ReviewItem, "suggestions">>(q.payments)!;
        return { ...p, amount: Number(p.amount), suggestions: (q.suggestions as { tenancy_id: string; unit_code: string; score: number; reasons: string[] }[])
          .slice(0, 3).map((s) => ({ ...s, tenant: labels.get(s.tenancy_id)?.tenant ?? "" })) };
      });
      return { items };
    },
    // { payment_id, action: "assign", tenancy_id } | { payment_id, action: "not_ours", note }
    POST: async (c, req) => {
      needEdit(c);
      const b = await body(req);
      const payment = uuid(b.payment_id);
      if (b.action === "assign") {
        const { data: p } = await c.supabase.from("payments").select("amount").eq("id", payment).eq("org_id", c.org.id).maybeSingle();
        if (!p) throw new MobileError(404, "Payment not found.");
        const { error } = await c.supabase.rpc("assign_payment", { p_payment: payment, p_splits: [{ tenancy_id: uuid(b.tenancy_id), amount: Number(p.amount) }], p_note: "Assigned in the mobile app" });
        if (error) fail(error.message);
        return { ok: true, message: "Assigned and receipted. Rentife will remember this phone next time." };
      }
      if (b.action === "not_ours") {
        const { error } = await c.supabase.rpc("mark_not_ours", { p_payment: payment, p_note: String(b.note ?? "Marked in the mobile app").slice(0, 300) });
        if (error) fail(error.message);
        return { ok: true, message: "Marked as not ours. Arrange the refund with the payer or Safaricom." };
      }
      throw new MobileError(400, "Bad request");
    },
  },

  tenancies: {
    GET: async (c, req) => {
      needMoney(c);
      const q = (new URL(req.url).searchParams.get("q") ?? "").toLowerCase().trim();
      const [labels, { data: balances }] = await Promise.all([tenancyLabels(c), c.supabase.from("tenancy_balances").select("tenancy_id, balance").eq("org_id", c.org.id)]);
      const bal = new Map((balances ?? []).map((b) => [b.tenancy_id as string, Number(b.balance)]));
      const list: TenancyOption[] = [...labels.entries()].filter(([, t]) => t.status === "active" || t.status === "notice")
        .filter(([, t]) => !q || t.unit.toLowerCase().includes(q) || t.tenant.toLowerCase().includes(q))
        .map(([id, t]) => ({ id, unit: t.unit, tenant: t.tenant, balance: bal.get(id) ?? 0, phone_last3: t.phones[0]?.slice(-3) ?? null }))
        .sort((a, b) => b.balance - a.balance || a.unit.localeCompare(b.unit)).slice(0, 60);
      return { tenancies: list };
    },
  },

  // "Request payment": an M-Pesa prompt on the tenant's phone. { tenancy_id, amount (KSh), phone? }
  "request-payment": {
    POST: async (c, req) => {
      needEdit(c);
      const b = await body(req);
      const { data: t } = await c.supabase.from("tenancies").select("id, units(unit_code), tenants(phones)").eq("id", uuid(b.tenancy_id)).eq("org_id", c.org.id).maybeSingle();
      if (!t) throw new MobileError(404, "Tenancy not found.");
      const shillings = Number(String(b.amount ?? "").replace(/[,\s]/g, ""));
      if (!Number.isInteger(shillings) || shillings < 1) throw new MobileError(400, "Enter a whole number of shillings.");
      const { requestStk } = await import("@/lib/payments/stk");
      const r = await requestStk({ orgId: c.org.id, tenancyId: t.id, unitCode: one<{ unit_code: string }>(t.units)!.unit_code,
        phone: String(b.phone ?? "") || (one<{ phones: string[] }>(t.tenants)?.phones?.[0] ?? ""), amountCents: shillings * 100, by: "landlord" });
      if (!r.ok) throw new MobileError(400, /isn’t switched on/.test(r.message)
        ? "M-Pesa prompts need your Daraja passkey. Add it on the website under Payments → Connect M-Pesa, then try again." : r.message);
      return { ok: true, message: r.message.replace("Check your phone", "Prompt sent to the tenant’s phone") };
    },
  },

  // Meter round for the month: every non-vacant unit, this month's readings and last month's for the spike check.
  round: {
    GET: async (c): Promise<Round> => {
      const period = today().slice(0, 7);
      const [{ data: units }, { data: readings }] = await Promise.all([
        c.supabase.from("unit_board").select("id, label, unit_code, status, property_name").eq("org_id", c.org.id).neq("status", "vacant"),
        c.supabase.from("meter_readings").select("unit_id, meter_type, period, reading").eq("org_id", c.org.id).in("status", ["draft", "flagged", "confirmed"]).lte("period", period).order("period", { ascending: false }),
      ]);
      const r = readings ?? [];
      const pick = (u: string, t: string, now: boolean) => { const x = r.find((x) => x.unit_id === u && x.meter_type === t && (now ? x.period === period : x.period < period)); return x ? Number(x.reading) : null; };
      return { period, units: (units ?? []).sort((a, b) => a.property_name.localeCompare(b.property_name) || a.label.localeCompare(b.label, undefined, { numeric: true }))
        .map((u) => ({ unit_id: u.id, unit_code: u.unit_code, label: u.label, property: u.property_name,
          water: pick(u.id, "water", true), electricity: pick(u.id, "electricity", true), last_water: pick(u.id, "water", false), last_electricity: pick(u.id, "electricity", false) })) };
    },
  },

  tickets: {
    GET: async (c) => {
      const { data } = await c.supabase.from("tickets").select("id, number, title, description, status, priority, assigned_to, created_at, photo_paths, after_photo_paths, units(unit_code), properties(name)")
        .eq("org_id", c.org.id).in("status", ["new", "assigned", "in_progress", "awaiting_tenant"]).order("created_at", { ascending: false }).limit(100);
      const urls = await signed("ticket-photos", (data ?? []).flatMap((k) => (k.photo_paths as string[]).slice(0, 1)));
      const tickets: Ticket[] = (data ?? []).map((k) => ({ id: k.id, number: k.number, title: k.title, description: k.description, status: k.status, priority: k.priority,
        unit: one<{ unit_code: string }>(k.units)?.unit_code ?? null, property: one<{ name: string }>(k.properties)?.name ?? "", created_at: k.created_at,
        mine: k.assigned_to === c.user.id, has_after_photo: (k.after_photo_paths as string[]).length > 0,
        photos: (k.photo_paths as string[]).slice(0, 1).map((p) => urls[p]).filter(Boolean) }))
        .sort((a, b) => Number(b.mine) - Number(a.mine) || Number(b.priority === "urgent") - Number(a.priority === "urgent"));
      return { tickets };
    },
    // multipart: status?, note?, after_photo? (closing needs an "after" photo, as on the web)
    POST: async (c, req, id) => {
      const ticket = uuid(id);
      const f = await req.formData();
      const { data: k } = await c.supabase.from("tickets").select("id").eq("id", ticket).eq("org_id", c.org.id).maybeSingle();
      if (!k) throw new MobileError(404, "Repair not found.");
      const photo = f.get("after_photo");
      const after = isImage(photo) ? await upload("ticket-photos", `${c.org.id}/after/${Date.now()}.${photo.type.split("/")[1]}`, photo) : null;
      const status = String(f.get("status") ?? "") || null;
      if (status && !["in_progress", "awaiting_tenant", "done"].includes(status)) throw new MobileError(400, "Bad status");
      const { error } = await c.supabase.rpc("update_ticket", { p_ticket: ticket, p_status: status, p_assigned: null, p_vendor: null, p_cost: null,
        p_note: String(f.get("note") ?? "").slice(0, 1000), p_after_photo: after });
      if (error) fail(error.message);
      return { ok: true, message: status === "done" ? "Closed. The tenant is asked to confirm the repair." : "Updated." };
    },
  },

  inspections: {
    GET: async (c, _req, id) => {
      // inspection_board: unit and property for everyone who may see the property; the tenant's name only for roles that may see tenants.
      const sel = "id, kind, status, scheduled_for, tenancy_id, template, items, unit_code, tenant_name";
      if (!id) {
        const { data } = await c.supabase.from("inspection_board").select(sel).eq("org_id", c.org.id).neq("status", "completed").order("scheduled_for", { nullsFirst: false }).limit(50);
        return { inspections: (data ?? []).map((i) => ({ id: i.id, kind: i.kind, status: i.status, scheduled_for: i.scheduled_for, unit: i.unit_code ?? "", tenant: i.tenant_name ?? "" })) };
      }
      const { data: i } = await c.supabase.from("inspection_board").select(sel).eq("id", uuid(id)).eq("org_id", c.org.id).maybeSingle();
      if (!i) throw new MobileError(404, "Inspection not found.");
      const saved = new Map((i.items as InspectionItem[]).map((x) => [x.key, x]));
      const items: InspectionItem[] = itemsOf(i.template).map((x) => saved.get(x.key) ?? { ...x, condition: "good", note: "", photos: [] });
      return { id: i.id, kind: i.kind, status: i.status, scheduled_for: i.scheduled_for, tenancy_id: i.tenancy_id, unit: i.unit_code ?? "", tenant: i.tenant_name ?? "",
        items, photo_urls: await signed("inspection-photos", items.flatMap((x) => x.photos)) };
    },
    // multipart: items (JSON array of {key, condition, note, photos}), photo_<key> files, complete=1
    POST: async (c, req, id) => {
      const insp = uuid(id);
      const { data: i } = await c.supabase.from("inspections").select("id, tenancy_id, template, items").eq("id", insp).eq("org_id", c.org.id).maybeSingle();
      if (!i) throw new MobileError(404, "Inspection not found.");
      const f = await req.formData();
      let incoming: InspectionItem[];
      try { incoming = JSON.parse(String(f.get("items") ?? "[]")); } catch { throw new MobileError(400, "Bad request"); }
      const known = new Map(itemsOf(i.template).map((x) => [x.key, x]));
      const prior = new Map((i.items as InspectionItem[]).map((x) => [x.key, x]));
      const items: InspectionItem[] = [];
      for (const [key, base] of known) {
        const x = incoming.find((y) => y.key === key) ?? prior.get(key);
        if (!x) continue;
        const photos = (prior.get(key)?.photos ?? []).slice();
        const file = f.get(`photo_${key}`);
        if (isImage(file)) photos.push(await upload("inspection-photos", `${c.org.id}/${insp}/${key}-${Date.now()}.${file.type.split("/")[1]}`, file));
        items.push({ key, room: base.room, item: base.item, condition: (["good", "fair", "poor", "missing"].includes(x.condition) ? x.condition : "good"),
          note: String(x.note ?? "").slice(0, 500), photos });
      }
      const complete = f.get("complete") === "1";
      const { error } = await c.supabase.rpc("save_inspection", { p_inspection: insp, p_tenancy: i.tenancy_id, p_kind: null, p_template: null, p_items: items, p_complete: complete, p_date: null });
      if (error) fail(error.message);
      return { ok: true, message: complete ? "Inspection completed. The tenant is asked to acknowledge the report." : "Saved." };
    },
  },

  "push-token": {
    POST: async (c, req) => {
      const b = await body(req);
      const { error } = await c.supabase.rpc("register_push_token", { p_token: String(b.token ?? ""), p_platform: b.platform === "ios" ? "ios" : "android" });
      if (error) throw new MobileError(400, "Couldn’t turn on notifications for this phone.");
      return { ok: true };
    },
    DELETE: async (c, req) => {
      const b = await body(req);
      await c.supabase.rpc("unregister_push_token", { p_token: String(b.token ?? "") });
      return { ok: true };
    },
  },
};

const handle = (method: "GET" | "POST" | "DELETE") => mobileRoute(async (ctx, req, params) => {
  const path = (params.path as string[] | undefined) ?? [];
  const h = routes[path[0] ?? ""]?.[method];
  if (!h || path.length > 2) throw new MobileError(404, "Not found");
  return h(ctx, req, path[1]);
});
export const GET = handle("GET");
export const POST = handle("POST");
export const DELETE = handle("DELETE");
export const OPTIONS = preflight;
