import "server-only";
import { createElement } from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { portalReceipt } from "@/lib/portal/docs";
import { ReceiptDocument } from "./receipt";

/** A tenant's receipt as an email attachment, or null if it isn't theirs or was cancelled. */
export async function receiptPdf(tenantId: string, receiptId: string): Promise<{ filename: string; content: string } | null> {
  const data = await portalReceipt(tenantId, receiptId);
  if (!data || data.voided) return null;
  const pdf = await renderToBuffer(createElement(ReceiptDocument, data) as Parameters<typeof renderToBuffer>[0]);
  return { filename: `${data.number}.pdf`, content: Buffer.from(pdf).toString("base64") };
}
