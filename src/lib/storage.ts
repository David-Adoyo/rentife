import "server-only";
import { createClient } from "@supabase/supabase-js";

/** Private buckets: uploads and short-lived signed URLs from the server only (masterplan §13). */
const admin = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

export async function upload(bucket: string, path: string, file: File) {
  const { error } = await admin().storage.from(bucket).upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type });
  if (error) throw new Error("upload failed");
  return path;
}
/** Signed URLs, valid 10 minutes. Call only after RLS confirmed the viewer may see the record. */
export async function signed(bucket: string, paths: (string | null | undefined)[]): Promise<Record<string, string>> {
  const list = paths.filter((p): p is string => !!p);
  if (!list.length) return {};
  const { data } = await admin().storage.from(bucket).createSignedUrls(list, 600);
  // Some storage-js versions return `signedURL` (relative to /storage/v1) instead of `signedUrl` (absolute).
  const abs = (d: { signedUrl?: string | null; signedURL?: string | null }) =>
    d.signedUrl ?? (d.signedURL ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1${d.signedURL}` : null);
  return Object.fromEntries(((data ?? []) as { path: string | null; signedUrl?: string | null; signedURL?: string | null }[])
    .map((d) => [d.path, abs(d)] as const).filter((x): x is readonly [string, string] => !!x[0] && !!x[1]));
}
export const isImage = (f: unknown): f is File => f instanceof File && f.size > 0 && f.size <= 10_000_000 && /^image\/(jpeg|png|webp|heic)$/.test(f.type);
