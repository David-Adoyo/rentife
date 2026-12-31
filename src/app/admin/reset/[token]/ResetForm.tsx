"use client";

import { useActionState } from "react";
import { PasswordInput } from "@/components/app/PasswordInput";
import { resetPassword, type FormState } from "../../actions";
import { AuthCard, FormError, inputClass } from "@/components/admin/AuthCard";

export function ResetForm({ token, email }: { token: string; email: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(resetPassword.bind(null, token), undefined);
  return (
    <AuthCard title="Choose a new password" text={<>For <b className="text-ink-900">{email}</b>. Your authenticator app stays connected.</>}>
      <form action={action} className="space-y-5">
        <input type="email" name="username" value={email} autoComplete="username" readOnly hidden />
        <div>
          <label htmlFor="password" className="font-medium">New password</label>
          <PasswordInput id="password" name="password" autoComplete="new-password" minLength={12} required className={inputClass} />
          <p className="mt-1.5 text-sm text-ink-600">At least 12 characters.</p>
        </div>
        <div>
          <label htmlFor="confirm" className="font-medium">Confirm password</label>
          <PasswordInput id="confirm" name="confirm" autoComplete="new-password" minLength={12} required className={inputClass} />
        </div>
        <div>
          <label htmlFor="code" className="font-medium">6-digit code from your authenticator</label>
          <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required className={`${inputClass} num text-center text-2xl tracking-[0.4em]`} />
          <p className="mt-1.5 text-sm text-ink-600">Lost your phone? Ask whoever runs Rentife’s database for a new invite (scripts/admin-invite.mts).</p>
        </div>
        <FormError error={state?.error} />
        <button type="submit" disabled={pending} className="btn btn-primary w-full disabled:opacity-70">{pending ? "Saving…" : "Save new password"}</button>
      </form>
    </AuthCard>
  );
}
