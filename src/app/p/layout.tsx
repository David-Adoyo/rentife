import type { Metadata, Viewport } from "next";

export const metadata: Metadata = { title: { default: "My rent account", template: "%s · Rent account" }, robots: { index: false, follow: false } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#4a2052" };

/** Tenant portal shell: server-rendered, no app chrome, works without JavaScript (masterplan §10.1). */
export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-cream-100">
      {children}
      {/* Tenants are told how their data is used (Data Protection Act); plain links, no JavaScript needed. */}
      <footer className="mx-auto max-w-xl px-4 pb-8 pt-4 text-center text-xs text-ink-600">
        Your landlord uses Rentife to manage rent. <a href="/legal/privacy" className="underline">Privacy notice</a> · Help: <a href="mailto:support@rentife.co.ke" className="underline">support@rentife.co.ke</a> · <a href="https://wa.me/254706277598" className="underline">WhatsApp +254 706 277 598</a>
      </footer>
    </div>
  );
}
