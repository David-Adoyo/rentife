import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/app/ActionForm";
import { AuthShell, Field, input } from "@/components/app/ui";
import { PasswordInput } from "@/components/app/PasswordInput";
import { safeNext } from "@/lib/app/safe-next";
import { trialLine } from "@/content/pricing";
import { signUp } from "../actions";

export const metadata: Metadata = { title: "Create your account", robots: { index: false } };

export default async function SignUp({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  return (
    <AuthShell title="Create your Rentife account" text={<>Already have one? <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-semibold text-pink-700">Sign in</Link></>}>
      <ActionForm action={signUp} submit="Create account" submitClass="btn btn-primary w-full" successEvent="signup_completed">
        <input type="hidden" name="next" value={next} />
        <Field label="Your name" htmlFor="full_name"><input id="full_name" name="full_name" autoComplete="name" required className={input} /></Field>
        <Field label="Email" htmlFor="email"><input id="email" name="email" type="email" autoComplete="email" required className={input} /></Field>
        <Field label="Password" htmlFor="password" hint="At least 12 characters, with upper and lower case letters and a number.">
          <PasswordInput id="password" name="password" autoComplete="new-password" minLength={12} required className={input} />
        </Field>
        <label className="flex items-start gap-3 text-sm leading-relaxed text-ink-900">
          <input type="checkbox" name="accept_terms" value="yes" required className="mt-1 h-4 w-4 shrink-0 accent-plum-800" />
          <span>I agree to Rentife’s <Link href="/legal/terms" target="_blank" className="font-medium underline">Terms of Service</Link> and <Link href="/legal/dpa" target="_blank" className="font-medium underline">Data Processing Agreement</Link>, for myself and any organisation I set up, and I have read the <Link href="/legal/privacy" target="_blank" className="font-medium underline">Privacy Notice</Link>.</span>
        </label>
      </ActionForm>
      <p className="mt-5 text-sm text-ink-600">{trialLine}. No card needed. Prefer help? <Link href="/book-setup" className="font-semibold text-pink-700">Book a free setup</Link>.</p>
    </AuthShell>
  );
}
