import { createElement } from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { portalTenantId } from "@/lib/portal/session";
import { portalLetter } from "@/lib/portal/docs";
import { withJobsDb } from "@/lib/db/short";
import { LetterDocument } from "@/lib/pdf/letter";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Generates a new verifiable rent history letter each time (masterplan §7.14). */
export async function GET() {
  const id = await portalTenantId();
  if (!id) return new Response("Sign in first", { status: 401 });
  const [t] = await withJobsDb((sql) => sql`select id from public.tenancies where tenant_id = ${id} order by (status = 'ended'), start_date desc limit 1`);
  const data = t ? await portalLetter(id, t.id) : null;
  if (!data) return new Response("Not found", { status: 404 });
  const pdf = await renderToBuffer(createElement(LetterDocument, data) as Parameters<typeof renderToBuffer>[0]);
  return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="rent-history-${data.party.unitCode}.pdf"`, "Cache-Control": "no-store" } });
}
