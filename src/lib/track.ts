/** GA4 measurement ID, or null when analytics is off for this build. */
export const GA_ID = /^G-[A-Z0-9]{4,20}$/.test(process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? "") ? process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID! : null;

type W = { dataLayer?: unknown[] } & Record<string, unknown>;

/** gtag's queue: calls made before Google's script loads are kept, in order. Set up once, before any event. */
function gtag(..._args: unknown[]) {
  const w = window as unknown as W;
  // eslint-disable-next-line prefer-rest-params -- gtag needs the Arguments object itself
  (w.dataLayer ??= []).push(arguments);
}
let ready = false;

/** Send a GA4 event from client code, e.g. track("calculator_used"). Never pass names, phones, emails or amounts owed. */
export function track(event: string, params: Record<string, string | number> = {}) {
  if (!GA_ID || typeof window === "undefined") return;
  if (!ready) {
    ready = true;
    gtag("consent", "default", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "granted" });
    gtag("js", new Date());
    gtag("config", GA_ID, { send_page_view: false }); // page views are sent by Analytics, without private query strings
  }
  gtag("event", event, params);
}

/** Stop (or resume) all measurement: used on private pages reached without a full page load. */
export function setAnalyticsOff(off: boolean) {
  if (GA_ID && typeof window !== "undefined") (window as unknown as W)[`ga-disable-${GA_ID}`] = off;
}
