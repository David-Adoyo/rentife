/** Property branding: an optional logo and brand colour, with Rentife's own as the fallback. */
export const DEFAULT_BRAND = "#4a2052";
export const BRAND_PRESETS = ["#4a2052", "#1f4e79", "#0f6b5c", "#2f6b2f", "#8a4b0f", "#9b2335", "#3d3d3d", "#6b4fa0"] as const;

export const logoUrl = (path: string | null | undefined) =>
  path ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/property-logos/${path}` : null;

export const brandColor = (c: string | null | undefined) => (c && /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : DEFAULT_BRAND);

/** White or near-black text, whichever reads better on the brand colour (WCAG relative luminance). */
export function onBrand(hex: string) {
  const ch = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const L = 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  return (1.05 / (L + 0.05)) >= ((L + 0.05) / 0.05) ? "#ffffff" : "#1a1219";
}
