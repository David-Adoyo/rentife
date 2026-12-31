/**
 * Phone numbers on the setup request form, as E.164 (+254712345678), or null if they can't be right.
 * Kenyan mobiles can be typed any usual way (0712…, 712…, 254712…). Owners abroad must include the country code
 * (+44…, 0044…): without it we can't tell which country to call.
 */
export function leadPhone(raw: string): string | null {
  const s = raw.replace(/[\s().-]/g, "").replace(/^00/, "+");
  const ke = s.match(/^(?:\+?254|0)?([17]\d{8})$/);
  if (ke) return `+254${ke[1]}`;
  if (s.startsWith("+254")) return null; // Kenyan, but not a mobile number
  return /^\+[1-9]\d{7,14}$/.test(s) ? s : null;
}
