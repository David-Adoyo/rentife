import "server-only";
import { createHash } from "node:crypto";
import { msisdn12 } from "@/core/matching";

/**
 * Phones are stored hashed (masterplan §6.5): sha256 of the 12-digit "2547XXXXXXXX" form, the same form
 * Safaricom hashes in C2B notifications, plus the last 3 digits for display ("***678").
 */
export const hashPhone = (digits12: string) => createHash("sha256").update(digits12).digest("hex");

/** M-Pesa MSISDN field → { hash, last3 }. Accepts a plain number or an already-hashed value. */
export function msisdnFromMpesa(raw: unknown): { msisdn_hash: string | null; msisdn_last3: string | null } {
  const s = String(raw ?? "").trim();
  if (!s) return { msisdn_hash: null, msisdn_last3: null };
  const n = msisdn12(s);
  if (n) return { msisdn_hash: hashPhone(n), msisdn_last3: n.slice(-3) };
  if (/^[0-9a-f]{64}$/i.test(s)) return { msisdn_hash: s.toLowerCase(), msisdn_last3: null };
  const tail = s.match(/(\d{3})\D*$/);
  return { msisdn_hash: createHash("sha256").update(s).digest("hex"), msisdn_last3: tail ? tail[1] : null };
}

/** Tenants' phones ("+2547…") → hashes comparable with payments. */
export const tenantPhoneHashes = (phones: string[] | null | undefined) =>
  (phones ?? []).map((p) => msisdn12(p)).filter((x): x is string => !!x).map(hashPhone);
