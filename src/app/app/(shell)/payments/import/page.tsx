import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { appContext } from "@/lib/app/context";
import { Card } from "@/components/app/ui";
import { StatementImport } from "@/components/app/StatementImport";
import { importStatement, previewStatement } from "../../../payment-actions";

export const metadata: Metadata = { title: "Import a statement" };

export default async function ImportPage() {
  const { can } = await appContext();
  if (!can.edit) redirect("/app/payments");
  return (
    <div className="space-y-8">
      <div>
        <Link href="/app/payments" className="text-sm text-ink-600 hover:text-plum-800">‹ Payments</Link>
        <h1 className="mt-2 text-3xl font-medium tracking-tight sm:text-4xl">Import a statement</h1>
        <p className="mt-2 max-w-3xl text-ink-600">No Daraja connection yet, or catching up on old payments? Download your statement from the M-PESA business portal (or your bank) and upload it. Rentife skips anything it already has, matches the rest the same way as live payments, and sends receipts.</p>
      </div>
      <Card><StatementImport preview={previewStatement} commit={importStatement} /></Card>
    </div>
  );
}
