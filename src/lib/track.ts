/** Send a GA4 event from client code, e.g. track("generate_lead"). Does nothing when GA isn't loaded. */
export function track(event: string, params: Record<string, string | number> = {}) {
  const g = (globalThis as unknown as { gtag?: (...a: unknown[]) => void }).gtag;
  if (typeof g === "function") g("event", event, params);
}
