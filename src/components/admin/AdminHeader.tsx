import Image from "next/image";
import Link from "next/link";
import { SignOut } from "@phosphor-icons/react/dist/ssr";
import { signOut } from "@/app/admin/actions";

const LINKS = [["/admin", "Leads"], ["/admin/orgs", "Organisations"], ["/admin/invoicing", "Invoicing"], ["/admin/referrals", "Referrals"], ["/admin/settings", "Settings"], ["/admin/webhooks", "Webhooks"], ["/admin/privacy", "Data requests"]] as const;
export function AdminHeader({ email, active }: { email: string; active: string }) {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur">
      <div className="mx-auto flex min-h-16 max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-8">
        <Link href="/admin" className="flex items-center gap-2">
          <Image src="/brand/rentife-mark.png" alt="" width={491} height={502} className="h-7 w-auto" />
          <span className="rounded-full bg-plum-800 px-2.5 py-0.5 text-xs font-semibold text-white">Admin</span>
        </Link>
        <nav aria-label="Admin" className="flex flex-wrap gap-1 text-sm">
          {LINKS.map(([href, label]) => <Link key={href} href={href} aria-current={active === href ? "page" : undefined}
            className={`rounded-full px-3 py-1.5 ${active === href ? "bg-plum-800 text-white" : "hover:bg-cream-100"}`}>{label}</Link>)}
        </nav>
        <div className="flex items-center gap-2 text-sm"><span className="hidden text-ink-600 lg:inline">{email}</span>
          <form action={signOut}><button className="btn btn-outline h-9 min-h-9 px-3"><SignOut size={16} /> Sign out</button></form></div>
      </div>
    </header>
  );
}
