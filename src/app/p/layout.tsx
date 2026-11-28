import type { Metadata, Viewport } from "next";

export const metadata: Metadata = { title: { default: "My rent account", template: "%s · Rent account" }, robots: { index: false, follow: false } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#4a2052" };

/** Tenant portal shell: server-rendered, no app chrome, works without JavaScript (masterplan §10.1). */
export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-dvh bg-cream-100">{children}</div>;
}
