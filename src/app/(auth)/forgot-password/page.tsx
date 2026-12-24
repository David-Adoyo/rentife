import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/app/ActionForm";
import { AuthShell, Field, input } from "@/components/app/ui";
import { sendPasswordReset } from "../actions";

export const metadata: Metadata = { title: "Reset your password", robots: { index: false } };

export default function ForgotPassword() {
  return (
    <AuthShell title="Reset your password" text={<>Enter the email you use for Rentife and we&rsquo;ll send you a link to choose a new password. <Link href="/login" className="font-semibold text-pink-700">Back to sign in</Link></>}>
      <ActionForm action={sendPasswordReset} submit="Email me a reset link" submitClass="btn btn-primary w-full">
        <Field label="Email" htmlFor="email"><input id="email" name="email" type="email" autoComplete="email" required className={input} /></Field>
      </ActionForm>
    </AuthShell>
  );
}
