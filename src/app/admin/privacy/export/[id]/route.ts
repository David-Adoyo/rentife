import { adminDb, audit } from "@/lib/admin/db";
import { requireAdmin } from "@/lib/admin/session";

export const dynamic = "force-dynamic";

/** Access request: a JSON copy of everything Rentife holds about the tenant. Audited. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Not found", { status: 404 });
  const sql = adminDb();
  const [r] = await sql`select tenant_id, kind from public.privacy_requests where id = ${id}`;
  if (!r || r.kind !== "access") return new Response("Not found", { status: 404 });
  const [{ data }] = await sql`select public.privacy_export(${r.tenant_id}) as data`;
  await audit(admin.id, "privacy_export_downloaded", "tenant", r.tenant_id, { request: id });
  return new Response(JSON.stringify(data, null, 2), {
    headers: { "content-type": "application/json; charset=utf-8", "content-disposition": `attachment; filename="rentife-data-${id.slice(0, 8)}.json"`, "cache-control": "no-store" },
  });
}
