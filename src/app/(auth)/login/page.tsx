import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/app/ActionForm";
import { AuthShell, Field, input } from "@/components/app/ui";
import { PasswordInput } from "@/components/app/PasswordInput";
import { safeNext } from "@/lib/app/safe-next";
import { sendMagicLink, signIn } from "../actions";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; reason?: string; error?: string; reset?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  return (
    <AuthShell title="Sign in to Rentife" text={<>New here? <Link href={`/signup?next=${encodeURIComponent(next)}`} className="font-semibold text-pink-700">Create an account</Link></>}>
      {sp.reason === "idle" && <p role="status" className="mb-5 rounded-xl bg-plum-100 px-4 py-3 text-sm text-plum-800">You were signed out after 12 hours without activity, to keep your account safe. Please sign in again.</p>}
      {sp.reset === "done" && <p role="status" className="mb-5 rounded-xl bg-plum-100 px-4 py-3 text-sm text-plum-800">Your password has been changed. Sign in with your new password.</p>}
      {sp.error === "link" && <p role="alert" className="mb-5 rounded-xl bg-pink-50 px-4 py-3 text-sm text-pink-800">That link has expired or was already used. <Link href="/forgot-password" className="font-semibold underline">Request a new one</Link>.</p>}
      <ActionForm action={signIn} submit="Sign in" submitClass="btn btn-primary w-full" resetOnSuccess={false}>
        <input type="hidden" name="next" value={next} />
        <Field label="Email" htmlFor="email"><input id="email" name="email" type="email" autoComplete="email" required className={input} /></Field>
        <div>
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor="password" className="text-sm font-medium">Password</label>
            <Link href="/forgot-password" className="text-sm font-semibold text-pink-700">Forgot password?</Link>
          </div>
          <PasswordInput id="password" name="password" autoComplete="current-password" required className={input} />
        </div>
      </ActionForm>
      <details className="mt-6 border-t border-line pt-5">
        <summary className="cursor-pointer text-sm font-semibold text-pink-700">Email me a sign-in link instead</summary>
        <div className="mt-4">
          <ActionForm action={sendMagicLink} submit="Send link" submitClass="btn btn-outline w-full">
            <input type="hidden" name="next" value={next} />
            <Field label="Email" htmlFor="ml-email"><input id="ml-email" name="email" type="email" autoComplete="email" required className={input} /></Field>
          </ActionForm>
        </div>
      </details>
    </AuthShell>
  );
}
