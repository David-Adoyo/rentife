"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CheckCircle, SpinnerGap, WhatsappLogo } from "@phosphor-icons/react";
import { placeholders } from "@/content/site";
import { track } from "@/lib/track";

type Errors = Partial<Record<"name" | "phone" | "units" | "area" | "time" | "form", string>>;

export function BookSetupForm({ source = "book-setup" }: { source?: string }) {
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [errors, setErrors] = useState<Errors>({});
  const [sent, setSent] = useState<{ name: string; time: string } | null>(null);
  const started = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);
  // Take the visitor to what needs them: the first field with a problem, or the confirmation.
  useEffect(() => { if (Object.keys(errors).length) formRef.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(); }, [errors]);
  useEffect(() => { if (state === "done") doneRef.current?.focus(); }, [state]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setState("sending");
    setErrors({});
    const data: Record<string, unknown> = Object.fromEntries(new FormData(e.currentTarget));
    // Where the request came from: the page, plus any campaign tag in the link (utm_source / utm_campaign).
    const q = new URLSearchParams(window.location.search);
    data.source = [source, q.get("for"), q.get("utm_source"), q.get("utm_campaign")].filter(Boolean).join(" / ").slice(0, 120);
    try {
      const res = await fetch("/api/book-setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const body = await res.json();
      if (!res.ok) {
        setErrors(body.errors ?? { form: "Something went wrong. Please try again." });
        setState("idle");
        return;
      }
      setSent({ name: String(data.name).trim().split(/\s+/)[0], time: String(data.time) });
      setState("done");
      track("setup_form_submitted", { form: source });
      track("generate_lead", { form: source });
    } catch {
      setErrors({ form: "We couldn’t reach the server. Check your connection and try again: what you typed is still here." });
      setState("idle");
    }
  }

  if (state === "done") {
    return (
      <div className="flex flex-col items-start justify-center rounded-2xl bg-white p-8 shadow-soft sm:p-12" role="status">
        <CheckCircle size={48} weight="fill" className="text-paid" aria-hidden />
        <h2 ref={doneRef} tabIndex={-1} className="display-3 mt-5 outline-none">Thank you{sent ? `, ${sent.name}` : ""}. We’ve got your request</h2>
        <p className="mt-3 text-ink-600">Our team will call you {sent ? `in the ${sent.time}` : "at the time you chose"} (Nairobi time) to plan your setup.</p>
        <p className="mt-5 font-medium">Worth having ready, if you can:</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-ink-600">
          <li>Your units, tenants and rents, in Excel or on paper</li>
          <li>Your Paybill or Till number</li>
        </ul>
        <div className="mt-7 flex flex-wrap gap-3">
          <a href={placeholders.SUPPORT_WHATSAPP_LINK} target="_blank" rel="noopener" className="btn btn-outline"><WhatsappLogo size={18} aria-hidden /> Message us on WhatsApp</a>
          <Link href="/demo" className="btn btn-outline">See the demo</Link>
        </div>
      </div>
    );
  }

  const field = "mt-2 block h-12 w-full rounded-[6px] border border-line bg-white px-4 text-base outline-none focus:border-plum-800 focus:ring-2 focus:ring-pink-500/30";
  const Err = ({ k }: { k: keyof Errors }) =>
    errors[k] ? <p id={`${k}-error`} className="mt-1.5 text-sm text-overdue">{errors[k]}</p> : null;

  return (
    <form ref={formRef} onSubmit={onSubmit} onFocus={() => { if (!started.current) { started.current = true; track("setup_form_started", { form: source }); } }} noValidate className="relative space-y-5 rounded-2xl bg-white p-6 shadow-soft sm:p-10">
      {/* Honeypot for bots: hidden from people and screen readers. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="company">Company</label>
        <input id="company" name="company" tabIndex={-1} autoComplete="off" />
      </div>
      <div>
        <label htmlFor="name" className="font-medium">Your name</label>
        <input id="name" name="name" autoComplete="name" required className={field} aria-invalid={!!errors.name} aria-describedby={errors.name ? "name-error" : undefined} />
        <Err k="name" />
      </div>
      <div>
        <label htmlFor="phone" className="font-medium">Phone number</label>
        <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="0712 345 678" required className={field} aria-invalid={!!errors.phone} aria-describedby={errors.phone ? "phone-error phone-hint" : "phone-hint"} />
        <p id="phone-hint" className="mt-1.5 text-sm text-ink-600">Outside Kenya? Start with your country code, like +44.</p>
        <Err k="phone" />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="units" className="font-medium">Units you own or manage</label>
          <input id="units" name="units" type="number" inputMode="numeric" min={1} required className={field} aria-invalid={!!errors.units} aria-describedby={errors.units ? "units-error" : undefined} />
          <Err k="units" />
        </div>
        <div>
          <label htmlFor="area" className="font-medium">Where they are</label>
          <input id="area" name="area" placeholder="e.g. Kasarani" required className={field} aria-invalid={!!errors.area} aria-describedby={errors.area ? "area-error" : undefined} />
          <Err k="area" />
        </div>
      </div>
      <div>
        <label htmlFor="time" className="font-medium">Best time to call (Nairobi time)</label>
        <select id="time" name="time" required defaultValue="" className={field} aria-invalid={!!errors.time} aria-describedby={errors.time ? "time-error" : undefined}>
          <option value="" disabled>Choose a time</option>
          <option value="morning">Morning (8am – 12pm)</option>
          <option value="afternoon">Afternoon (12pm – 4pm)</option>
          <option value="evening">Evening (4pm – 7pm)</option>
        </select>
        <Err k="time" />
      </div>
      {errors.form && <p className="rounded-xl bg-overdue/10 px-4 py-3 text-sm text-overdue" role="alert">{errors.form}</p>}
      <button type="submit" disabled={state === "sending"} className="btn btn-primary w-full disabled:opacity-70">
        {state === "sending" ? <><SpinnerGap size={18} className="animate-spin" /> Sending…</> : "Book my free setup"}
      </button>
      <p className="text-sm text-ink-600">We’ll only use these details to arrange your setup. See our <Link href="/legal/privacy" className="font-medium text-plum-800 underline">privacy notice</Link>.</p>
      <p className="border-t border-line pt-5 text-sm text-ink-600">Rather chat? <a href={placeholders.SUPPORT_WHATSAPP_LINK} target="_blank" rel="noopener" className="font-semibold text-plum-800 underline underline-offset-4">WhatsApp us on {placeholders.SUPPORT_WHATSAPP}</a>.</p>
    </form>
  );
}
