import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ActionForm } from "@/components/app/ActionForm";
import { PasswordInput } from "@/components/app/PasswordInput";
import { AuthShell, Field, input } from "@/components/app/ui";
import { supabaseServer } from "@/lib/supabase/server";
import { updatePassword } from "../actions";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function ResetPassword() {
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/forgot-password");
  return (
    <AuthShell title="Choose a new password" text={<>For {auth.user.email}. You&rsquo;ll be signed out on all your devices afterwards. <Link href="/app" className="font-semibold text-pink-700">Cancel</Link></>}>
      <ActionForm action={updatePassword} submit="Save new password" submitClass="btn btn-primary w-full" resetOnSuccess={false}>
        <Field label="New password" htmlFor="password" hint="At least 12 characters, with upper and lower case letters and a number.">
          <PasswordInput id="password" name="password" autoComplete="new-password" minLength={12} required className={input} />
        </Field>
        <Field label="Repeat new password" htmlFor="confirm">
          <PasswordInput id="confirm" name="confirm" autoComplete="new-password" minLength={12} required className={input} />
        </Field>
      </ActionForm>
    </AuthShell>
  );
}
