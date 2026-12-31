"use client";

import Link from "next/link";
import { use, useActionState } from "react";
import { signIn, type FormState } from "../actions";
import { AuthCard, FormError, inputClass } from "@/components/admin/AuthCard";
import { PasswordInput } from "@/components/app/PasswordInput";

export default function Login({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  const [state, action, pending] = useActionState<FormState, FormData>(signIn, undefined);
  const reset = use(searchParams).reset === "1";
  return (
    <AuthCard title="Sign in" text="Rentife staff only.">
      <form action={action} className="space-y-5">
        {reset && <p role="status" className="rounded-xl bg-paid/10 px-4 py-3 text-sm text-paid">Password changed. Sign in with your new password.</p>}
        <div>
          <label htmlFor="email" className="font-medium">Email</label>
          <input id="email" name="email" type="email" autoComplete="username" required className={inputClass} />
        </div>
        <div>
          <label htmlFor="password" className="font-medium">Password</label>
          <PasswordInput id="password" name="password" autoComplete="current-password" required className={inputClass} />
          <p className="mt-1.5 text-right text-sm"><Link href="/admin/login/forgot" className="text-plum-800 underline">Forgot password?</Link></p>
        </div>
        <FormError error={state?.error} />
        <button type="submit" disabled={pending} className="btn btn-primary w-full disabled:opacity-70">
          {pending ? "Checking…" : "Continue"}
        </button>
      </form>
    </AuthCard>
  );
}
