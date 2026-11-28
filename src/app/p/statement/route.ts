import { createElement } from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { portalTenantId } from "@/lib/portal/session";
import { portalStatement } from "@/lib/portal/docs";
import { withJobsDb } from "@/lib/db/short";
import { StatementDocument } from "@/lib/pdf/billing";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const id = await portalTenantId();
  if (!id) return new Response("Sign in first", { status: 401 });
  const [t] = await withJobsDb((sql) => sql`select id from public.tenancies where tenant_id = ${id} order by (status = 'ended'), start_date desc limit 1`);
  const data = t ? await portalStatement(id, t.id) : null;
  if (!data) return new Response("Not found", { status: 404 });
  const pdf = await renderToBuffer(createElement(StatementDocument, data) as Parameters<typeof renderToBuffer>[0]);
  return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="statement-${data.unitCode}.pdf"`, "Cache-Control": "no-store" } });
}
