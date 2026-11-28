/** KES with no decimals for whole shillings, e.g. "KSh 15,000". Money arrives as integer cents. */
export const ksh = (cents: number) => {
  const neg = cents < 0, v = Math.abs(cents) / 100;
  const s = v.toLocaleString("en-KE", { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 });
  return `${neg ? "−" : ""}KSh ${s}`;
};
/** "28 Nov, 14:05" in Nairobi time. */
export const when = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Nairobi", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
export const day = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Nairobi", day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));
export const monthName = (period: string) => new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${period}-01T00:00:00Z`));
export const pct = (n: number | null) => (n == null ? "—" : `${n}%`);
