import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { appContext } from "@/lib/app/context";
import { ActionForm } from "@/components/app/ActionForm";
import { Card, Empty, Field, PageHeader, StatusPill, input } from "@/components/app/ui";
import { ksh } from "@/lib/money";
import { siteUrl } from "@/lib/app/safe-next";
import { publishListing, unpublishListing } from "../../ops-actions";

export const metadata: Metadata = { title: "Listings" };

/** Vacancy hook (masterplan §7.15): a shareable page per vacant unit plus WhatsApp-ready text. */
export default async function Listings() {
  const { supabase, org, can } = await appContext();
  if (!can.edit) redirect("/app");
  const [{ data: units }, { data: listings }, { data: o }] = await Promise.all([
    supabase.from("unit_board").select("id, unit_code, label, property_name, status, rent_amount, type").eq("org_id", org.id).in("status", ["vacant", "notice"]).order("unit_code"),
    supabase.from("listings").select("id, unit_id, slug, title, rent, published, created_at").eq("org_id", org.id).order("created_at", { ascending: false }),
    supabase.from("organisations").select("contact_phone").eq("id", org.id).single(),
  ]);
  const site = siteUrl().replace(/^https?:\/\//, "");
  return (
    <div className="space-y-8">
      <PageHeader eyebrow={org.name} title="Listings" />
      <p className="max-w-3xl text-ink-600">Publish a vacant unit as a simple web page you can share on WhatsApp, Facebook or a notice board. Listing portals can be connected later.</p>
      {!units?.length && <Empty title="No vacant units" text="Units that are vacant or on notice appear here, ready to list." />}
      <div className="grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
        {(units ?? []).map((u) => {
          const live = (listings ?? []).filter((l) => l.unit_id === u.id && l.published);
          return (
            <Card key={u.id}>
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-medium"><span className="num">{u.unit_code}</span> · {u.property_name}</h2>
                <StatusPill status={u.status} />
              </div>
              {live.map((l) => {
                const url = `${site}/l/${l.slug}`;
                const share = `${l.title} · ${ksh(l.rent)}/month. Details and contact: https://${url}`;
                return (
                  <div key={l.id} className="mt-3 rounded-xl bg-cream-100 p-3 text-sm">
                    <p className="font-medium">Live: <a className="text-plum-800 underline [overflow-wrap:anywhere]" href={`https://${url}`} target="_blank" rel="noopener">{url}</a></p>
                    <p className="mt-1 text-ink-600 [overflow-wrap:anywhere]">WhatsApp text: <span className="select-all">{share}</span></p>
                    <div className="mt-2 flex gap-2">
                      <a className="btn btn-outline h-9 min-h-9" href={`https://wa.me/?text=${encodeURIComponent(share)}`} target="_blank" rel="noopener">Share on WhatsApp</a>
                      <ActionForm action={unpublishListing} submit="Take down" submitClass="btn btn-outline h-9 min-h-9"><input type="hidden" name="id" value={l.id} /></ActionForm>
                    </div>
                  </div>
                );
              })}
              {!live.length && (
                <ActionForm action={publishListing} submit="Publish listing" className="mt-3 space-y-2">
                  <input type="hidden" name="unit_id" value={u.id} />
                  <Field label="Title" htmlFor={`t-${u.id}`}><input id={`t-${u.id}`} name="title" required defaultValue={`${u.type === "bedsitter" ? "Bedsitter" : u.type.toUpperCase().replace("BR", "-bedroom")} to let at ${u.property_name}`} className={input} /></Field>
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="Rent (KSh)" htmlFor={`r-${u.id}`}><input id={`r-${u.id}`} name="rent" inputMode="numeric" defaultValue={String(u.rent_amount / 100)} className={input} /></Field>
                    <Field label="Contact phone" htmlFor={`p-${u.id}`}><input id={`p-${u.id}`} name="phone" type="tel" required defaultValue={o?.contact_phone ?? ""} placeholder="0712 345 678" className={input} /></Field>
                  </div>
                  <Field label="Amenities (comma separated)" htmlFor={`a-${u.id}`}><input id={`a-${u.id}`} name="amenities" placeholder="Water 24/7, Parking, Borehole" className={input} /></Field>
                  <Field label="Description" htmlFor={`d-${u.id}`}><textarea id={`d-${u.id}`} name="description" rows={2} className={`${input} h-auto py-2`} /></Field>
                </ActionForm>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
