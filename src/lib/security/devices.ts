import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * "New sign-in to your Rentife account" emails (masterplan §13). A device is identified by a random id kept in a
 * long-lived cookie (web) or the app's install id (mobile), hashed before it reaches the database. No IP address or
 * location is stored. The first device a person ever uses doesn't trigger an email.
 */
export const DEVICE_COOKIE = "rentife_device";
export const deviceHash = (id: string) => createHash("sha256").update(`rentife-device:${id}`).digest("hex");

export function describeAgent(ua: string | null): string {
  const u = ua ?? "";
  const browser = /Edg\//.test(u) ? "Edge" : /OPR\//.test(u) ? "Opera" : /Chrome\//.test(u) ? "Chrome" : /Firefox\//.test(u) ? "Firefox" : /Safari\//.test(u) ? "Safari" : /okhttp|Expo|ReactNative/i.test(u) ? "the Rentife app" : "a browser";
  const os = /Android/.test(u) ? "Android" : /iPhone|iPad/.test(u) ? "iOS" : /Windows/.test(u) ? "Windows" : /Mac OS X/.test(u) ? "macOS" : /Linux/.test(u) ? "Linux" : "";
  return os ? `${browser} on ${os}` : browser;
}

/** Record the device for the signed-in user (RLS: their own rows only) and email them if it is new. Never throws. */
export async function noteSignIn(supabase: SupabaseClient, email: string | null | undefined, deviceId: string, label: string) {
  try {
    const { data: isNew } = await supabase.rpc("note_device", { p_hash: deviceHash(deviceId), p_label: label });
    if (isNew && email) await sendNewDeviceEmail(email, label);
    return !!isNew;
  } catch { return false; }
}

async function sendNewDeviceEmail(to: string, label: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key) return;
  const when = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Nairobi", dateStyle: "long", timeStyle: "short" }).format(new Date());
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: "Rentife <no-reply@rentife.co.ke>", to, subject: "New sign-in to your Rentife account",
      html: `<div style="font-family:Helvetica,Arial,sans-serif;max-width:520px;margin:auto;color:#1a1219">
        <div style="background:#4a2052;padding:20px 28px;border-radius:20px 20px 0 0"><img src="https://rentife.co.ke/brand/rentife-wordmark-white.png" alt="Rentife" width="120"></div>
        <div style="background:#fff;padding:28px;border:1px solid #e6dde0;border-top:0;border-radius:0 0 20px 20px">
        <h1 style="font-size:22px;margin:0 0 12px">New sign-in</h1>
        <p style="font-size:16px;line-height:1.6;color:#4a3f48">Your Rentife account was just signed in to from ${esc(label)} on ${esc(when)} (Nairobi time).</p>
        <p style="font-size:16px;line-height:1.6;color:#4a3f48">If this was you, there’s nothing to do. If not, change your password now and check that two-step sign-in is on.</p>
        <p style="margin:24px 0"><a href="https://rentife.co.ke/login" style="background:#4a2052;color:#fff;text-decoration:none;font-weight:600;padding:14px 26px;border-radius:999px;display:inline-block">Open Rentife</a></p></div></div>`,
    }),
    signal: AbortSignal.timeout(8000),
  }).catch(() => {});
}
