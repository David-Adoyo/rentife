"use client";

import Link from "next/link";
import { useActionState } from "react";
import { requestPasswordReset, type FormState } from "../../actions";
import { AuthCard, FormError, inputClass } from "@/components/admin/AuthCard";

export default function Forgot() {
  const [state, action, pending] = useActionState<FormState, FormData>(requestPasswordReset, undefined);
  if (state?.ok) {
    return (
      <AuthCard title="Check your email" text="If that email belongs to a Rentife admin, a link to choose a new password is on its way. It works once, for 1 hour.">
        <Link href="/admin/login" className="btn btn-outline w-full">Back to sign in</Link>
      </AuthCard>
    );
  }
  return (
    <AuthCard title="Forgot your password?" text="Enter your admin email and we’ll send you a link to choose a new one.">
      <form action={action} className="space-y-5">
        <div>
          <label htmlFor="email" className="font-medium">Email</label>
          <input id="email" name="email" type="email" autoComplete="username" required className={inputClass} />
        </div>
        <FormError error={state?.error} />
        <button type="submit" disabled={pending} className="btn btn-primary w-full disabled:opacity-70">{pending ? "Sending…" : "Send reset link"}</button>
        <p className="text-center text-sm"><Link href="/admin/login" className="text-plum-800 underline">Back to sign in</Link></p>
      </form>
    </AuthCard>
  );
}
