"use server";

import { cookies, headers } from "next/headers";
import { randomUUID } from "node:crypto";
import { DEVICE_COOKIE, describeAgent, noteSignIn } from "@/lib/security/devices";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { safeNext, siteUrl } from "@/lib/app/safe-next";
import type { ActionResult } from "@/components/app/ActionForm";
import { LEGAL_VERSION } from "@/content/legal";

const emailOk = (e: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);

export async function signUp(_: ActionResult, form: FormData): Promise<ActionResult> {
  const fullName = String(form.get("full_name") ?? "").trim();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const next = safeNext(form.get("next"));
  if (fullName.length < 2) return { error: "Please enter your name." };
  if (!emailOk(email)) return { error: "Enter a valid email address." };
  if (password.length < 12) return { error: "Use at least 12 characters for your password." };
  if (form.get("accept_terms") !== "yes") return { error: "Please accept the Terms of Service and Data Processing Agreement to create an account." };
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName, terms_version: LEGAL_VERSION, terms_accepted_at: new Date().toISOString() }, emailRedirectTo: `${siteUrl()}/auth/confirm?next=${encodeURIComponent(next)}` },
  });
  if (error) return { error: error.message.includes("Password") ? "Use a stronger password: mix upper and lower case letters and numbers." : error.message };
  // Supabase deliberately gives the same answer for new and existing emails.
  return { ok: true, message: `Check ${email} for a link to confirm your account.` };
}

export async function signIn(_: ActionResult, form: FormData): Promise<ActionResult> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: error.message === "Email not confirmed" ? "Confirm your email first: check your inbox for our link." : "That email and password don’t match." };
  await rememberDevice(supabase, email);
  redirect(`/auth/mfa?next=${encodeURIComponent(safeNext(form.get("next")))}`);
}

/** Long-lived random device id (cookie) → "new sign-in" email when it hasn't been seen for this person before. */
async function rememberDevice(supabase: Awaited<ReturnType<typeof supabaseServer>>, email: string) {
  const jar = await cookies();
  let id = jar.get(DEVICE_COOKIE)?.value;
  if (!id || !/^[0-9a-f-]{36}$/.test(id)) {
    id = randomUUID();
    jar.set(DEVICE_COOKIE, id, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 400 });
  }
  await noteSignIn(supabase, email, id, describeAgent((await headers()).get("user-agent")));
}

export async function sendMagicLink(_: ActionResult, form: FormData): Promise<ActionResult> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!emailOk(email)) return { error: "Enter a valid email address." };
  const next = safeNext(form.get("next"));
  const supabase = await supabaseServer();
  await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false, emailRedirectTo: `${siteUrl()}/auth/confirm?next=${encodeURIComponent(`/auth/mfa?next=${next}`)}` },
  });
  // Same reply whether or not an account exists.
  return { ok: true, message: `If ${email} has a Rentife account, a sign-in link is on its way.` };
}

export async function signOut() {
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
  redirect("/login");
}

/** Accepting is a deliberate click: email scanners that open links can't accept for someone. */
export async function acceptInvite(_: ActionResult, form: FormData): Promise<ActionResult> {
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");
  const { data: orgId, error } = await supabase.rpc("accept_invitation", { p_token: String(form.get("token") ?? "") });
  if (error) {
    return { error: error.message.includes("different email")
      ? `This invitation was sent to a different address than ${auth.user.email}. Sign in with the invited address.`
      : "This invitation has expired or was already used. Ask for a new one." };
  }
  (await cookies()).set("rentife_org", orgId as string, { path: "/", httpOnly: true, sameSite: "lax", secure: true, maxAge: 60 * 60 * 24 * 365 });
  redirect("/auth/mfa?next=/app");
}

/** "Forgot password": always the same reply, so the form can't be used to find out who has an account. */
export async function sendPasswordReset(_: ActionResult, form: FormData): Promise<ActionResult> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!emailOk(email)) return { error: "Enter a valid email address." };
  const supabase = await supabaseServer();
  await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${siteUrl()}/auth/confirm?next=/reset-password` });
  return { ok: true, message: `If ${email} has a Rentife account, we've emailed a link to choose a new password. It works once, for one hour.` };
}

/** Second half of the reset: the email link has signed them in (and the two-step code, if they use one). */
export async function updatePassword(_: ActionResult, form: FormData): Promise<ActionResult> {
  const password = String(form.get("password") ?? "");
  if (password.length < 12) return { error: "Use at least 12 characters for your password." };
  if (password !== String(form.get("confirm") ?? "")) return { error: "The two passwords don't match." };
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "This reset link has expired. Request a new one from the sign-in page." };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (/aal2|AAL2/.test(error.message)) redirect("/auth/mfa?next=/reset-password");
    return { error: /same|different from the old/i.test(error.message) ? "Choose a password you haven't used here before."
      : error.message.includes("Password") ? "Use a stronger password: mix upper and lower case letters and numbers." : error.message };
  }
  // Sign out everywhere, so a stolen session can't outlive the new password.
  await supabase.auth.signOut({ scope: "global" });
  redirect("/login?reset=done");
}
