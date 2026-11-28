import { cookies } from "next/headers";
import type { Lang } from "@/lib/portal/i18n";
/** Portal language: the EN/SW toggle (cookie) wins, else the tenant's saved preference. */
export async function portalLang(saved?: string | null): Promise<Lang> {
  const c = (await cookies()).get("rentife_tl")?.value;
  return (c === "sw" || c === "en" ? c : saved === "sw" ? "sw" : "en") as Lang;
}
