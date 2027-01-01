/**
 * Which channels a tenant message may use, in order: WhatsApp (only if the tenant agreed), then email (unless they
 * turned it off), then SMS. Pure: the sender, the Messages page and the tests share it.
 */
export type Channel = "whatsapp" | "email" | "sms";
export type Contact = { phone: string | null; email: string | null; whatsappOk: boolean; emailOff: boolean; smsOk: boolean };
export type Configured = Record<Channel, boolean>;

/** @param own the tenant asked for this message themselves just now (a sign-in code), so an email opt-out doesn't block it. */
export function channelsFor(c: Contact, on: Configured, opts: { tried?: string[]; own?: boolean } = {}): Channel[] {
  const out: Channel[] = [];
  if (on.whatsapp && c.phone && c.whatsappOk) out.push("whatsapp");
  if (on.email && c.email && (!c.emailOff || opts.own)) out.push("email");
  if (on.sms && c.phone && c.smsOk) out.push("sms");
  return out.filter((x) => !opts.tried?.includes(x));
}

/** Why a tenant can't be reached right now, in words for the landlord; null when at least one channel works. */
export function unreachable(c: Contact, on: Configured): string | null {
  if (channelsFor(c, on).length) return null;
  if (c.email && c.emailOff) return "Turned emails off";
  return c.email ? "Email isn’t switched on" : "No email address";
}
