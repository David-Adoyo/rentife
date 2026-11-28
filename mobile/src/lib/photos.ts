import { Platform } from "react-native";
import { Directory, File, Paths } from "expo-file-system";

/**
 * Photos queued with offline meter readings must outlive the app being closed: the camera's cache file can be
 * cleared by Android, and a browser blob: address dies with the page. So a copy is kept in the app's documents
 * folder (or as a data: URI in the web preview) until the reading reaches the server, then deleted.
 */
export async function keepPhoto(uri: string): Promise<string> {
  if (Platform.OS === "web") {
    if (uri.startsWith("data:")) return uri;
    const blob = await (await fetch(uri)).blob();
    return await new Promise<string>((ok, fail) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => fail(r.error); r.readAsDataURL(blob); });
  }
  const dir = new Directory(Paths.document, "meter-photos");
  if (!dir.exists) dir.create({ idempotent: true, intermediates: true });
  const dest = new File(dir, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`);
  await new File(uri).copy(dest);
  return dest.uri;
}

export function photoExists(uri: string): boolean {
  if (Platform.OS === "web") return uri.startsWith("data:") || uri.startsWith("blob:");
  try { return new File(uri).exists; } catch { return false; }
}

export function dropPhoto(uri: string | null | undefined) {
  if (!uri || Platform.OS === "web") return;
  try { const f = new File(uri); if (f.exists) f.delete(); } catch { /* already gone */ }
}
