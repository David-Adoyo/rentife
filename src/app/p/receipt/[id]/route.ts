import { createElement } from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { portalTenantId } from "@/lib/portal/session";
import { portalReceipt } from "@/lib/portal/docs";
import { ReceiptDocument } from "@/lib/pdf/receipt";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: rid } = await params;
  const id = await portalTenantId();
  if (!id) return new Response("Sign in first", { status: 401 });
  if (!/^[0-9a-f-]{36}$/.test(rid)) return new Response("Not found", { status: 404 });
  const data = await portalReceipt(id, rid);
  if (!data) return new Response("Not found", { status: 404 });
  const pdf = await renderToBuffer(createElement(ReceiptDocument, data) as Parameters<typeof renderToBuffer>[0]);
  return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${data.number}.pdf"`, "Cache-Control": "no-store" } });
}
