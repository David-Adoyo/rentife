import Constants from "expo-constants";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { ApiError } from "@core/mobile-api";
import { supabase } from "./supabase";

export const API_URL: string = (Constants.expoConfig?.extra?.apiUrl as string | undefined) ?? "https://rentife.vercel.app";
const ORG_KEY = "rentife.org";

export class ApiFailure extends Error {
  constructor(public status: number, message: string, public code?: ApiError["code"]) { super(message); }
}

let orgId: string | null = null;
export const currentOrg = async () => (orgId ??= await AsyncStorage.getItem(ORG_KEY).catch(() => null));
export const setOrg = async (id: string) => { orgId = id; await AsyncStorage.setItem(ORG_KEY, id).catch(() => {}); };

/** Random install id (not a hardware id): lets the server email "new sign-in" alerts for a new phone. */
const DEVICE_KEY = "rentife.device";
let device: string | null = null;
async function deviceId() {
  if (device) return device;
  device = await AsyncStorage.getItem(DEVICE_KEY).catch(() => null);
  if (!device) {
    device = Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join("");
    await AsyncStorage.setItem(DEVICE_KEY, device).catch(() => {});
  }
  return device;
}

export async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new ApiFailure(401, "Please sign in again.", "signin");
  const org = await currentOrg();
  return { "x-rentife-token": token, "x-rentife-device": await deviceId(), ...(org ? { "x-rentife-org": org } : {}) };
}

/** Call /api/mobile/<path>. Throws ApiFailure with a plain-English message. */
export async function api<T>(path: string, init: { method?: "GET" | "POST" | "DELETE"; json?: unknown; form?: FormData; timeoutMs?: number } = {}): Promise<T> {
  const headers = await authHeaders();
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/${path.startsWith("app/") ? path : `mobile/${path}`}`, {
      method: init.method ?? (init.json || init.form ? "POST" : "GET"),
      headers: { ...headers, ...(init.json ? { "content-type": "application/json" } : {}) },
      body: init.form ?? (init.json ? JSON.stringify(init.json) : undefined),
      signal: AbortSignal.timeout(init.timeoutMs ?? 20_000),
    });
  } catch {
    throw new ApiFailure(0, "No connection. Check your data or Wi-Fi and try again.");
  }
  const body = (await res.json().catch(() => null)) as (T & Partial<ApiError>) | null;
  if (!res.ok) throw new ApiFailure(res.status, body?.error ?? "Something went wrong. Please try again.", body?.code);
  return body as T;
}
