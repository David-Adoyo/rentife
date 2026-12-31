"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { GA_ID, setAnalyticsOff, track } from "@/lib/track";

/**
 * Google Analytics 4, loaded only when NEXT_PUBLIC_GA_MEASUREMENT_ID is set, and only on public pages: never in the
 * app, admin console, tenant portal, receipt checks or invite/reset links, whose addresses can hold private tokens.
 * Page addresses are sent without their query string, except utm_ campaign tags. Ads storage stays denied.
 *
 * Events: page_view, pricing_view, calculator_used, demo_clicked, get_started (links to the setup form),
 * setup_form_started, setup_form_submitted (+ GA's own generate_lead), signup_started, signup_completed, whatsapp_clicked.
 */
const PRIVATE = /^\/(admin|app|p|r|v|l|auth|invite|login|forgot-password|reset-password)(\/|$)/;

export function Analytics() {
  const pathname = usePathname();
  const on = !!GA_ID && !PRIVATE.test(pathname);

  useEffect(() => {
    setAnalyticsOff(!on);
    if (!on) return;
    const utm = new URLSearchParams([...new URLSearchParams(location.search)].filter(([k]) => k.startsWith("utm_"))).toString();
    track("page_view", { page_location: `${location.origin}${pathname}${utm ? `?${utm}` : ""}`, page_title: document.title });
    if (pathname === "/pricing") track("pricing_view");
    if (pathname === "/signup") track("signup_started");
    const onClick = (e: MouseEvent) => {
      const href = (e.target as Element | null)?.closest?.("a[href]")?.getAttribute("href") ?? "";
      const from = { link_location: pathname };
      if (href.startsWith("/book-setup")) track("get_started", from);
      else if (href.startsWith("/demo") || href.endsWith("#tour")) track("demo_clicked", from);
      else if (href.startsWith("https://wa.me/")) track("whatsapp_clicked", from);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [on, pathname]);

  return on ? <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" /> : null;
}
