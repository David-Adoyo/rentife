import { appContext } from "@/lib/app/context";
import { Sidebar } from "@/components/app/Sidebar";
import { roleLabel } from "@/components/app/ui";
import { signOut } from "@/app/(auth)/actions";
import { switchOrg } from "../actions";

export default async function Shell({ children }: { children: React.ReactNode }) {
  const ctx = await appContext();
  const { data: profile } = await ctx.supabase.from("profiles").select("full_name").eq("user_id", ctx.user.id).maybeSingle();
  const items = [
    { href: "/app", label: "Home", icon: "home" as const },
    { href: "/app/properties", label: "Properties", icon: "properties" as const },
    ...(ctx.can.seeTenants ? [{ href: "/app/tenants", label: "Tenants", icon: "tenants" as const }] : []),
    ...(ctx.can.seeMoney ? [{ href: "/app/payments", label: "Payments", icon: "payments" as const }] : []),
    ...(ctx.can.seeMoney ? [{ href: "/app/billing", label: "Billing", icon: "billing" as const }] : []),
    ...(ctx.can.edit ? [{ href: "/app/messages", label: "Messages", icon: "messages" as const }] : []),
    ...(ctx.role !== "accountant" && ctx.role !== "passive_owner" ? [{ href: "/app/maintenance", label: "Maintenance", icon: "maintenance" as const }] : []),
    ...(ctx.role !== "accountant" && ctx.role !== "passive_owner" ? [{ href: "/app/utilities", label: "Utilities", icon: "utilities" as const }] : []),
    ...(ctx.can.edit ? [{ href: "/app/listings", label: "Listings", icon: "listings" as const }] : []),
    ...(ctx.role === "passive_owner" ? [{ href: "/app/owner", label: "My properties", icon: "owners" as const }] : []),
    ...(ctx.can.edit || ctx.role === "accountant" ? [{ href: "/app/owners", label: "Owners", icon: "owners" as const }] : []),
    ...(ctx.can.seeMoney ? [{ href: "/app/reports", label: "Reports", icon: "reports" as const }] : []),
    ...(["owner", "accountant", "passive_owner"].includes(ctx.role) ? [{ href: "/app/tax", label: "Tax centre", icon: "tax" as const }] : []),
    { href: "/app/team", label: "Team", icon: "team" as const },
    ...(ctx.can.seeAudit ? [{ href: "/app/activity", label: "Activity", icon: "activity" as const }] : []),
  ];
  return (
    <>
      <Sidebar items={items} orgs={ctx.orgs} currentOrg={ctx.org.id} userLabel={profile?.full_name || ctx.user.email || ""}
        roleLabel={roleLabel[ctx.role]} switchOrg={switchOrg} signOut={signOut} />
      <main id="main" className="px-4 py-6 sm:px-8 sm:py-10 lg:ml-64">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </>
  );
}
