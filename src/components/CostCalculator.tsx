"use client";

import { useId, useRef, useState } from "react";
import { track } from "@/lib/track";
import { minimum, quote, tiers, trialLine, vatPercent } from "@/content/pricing";

/**
 * Pricing calculator: what Rentife costs for the visitor's occupied units, worked out in the open.
 * Every figure comes from src/core/pricing.ts (the same engine billing uses) and the visitor's own inputs. It makes no claim
 * about rent recovered or tenants paying faster: Rentife tracks and matches payments; it can't make anyone pay.
 */
export function CostCalculator() {
  const [units, setUnits] = useState(12);
  const [minutes, setMinutes] = useState(3);
  const used = useRef(false);
  const onUse = () => { if (!used.current) { used.current = true; track("calculator_used"); } };

  const n = Math.min(Math.max(Math.round(units) || 1, 1), 2000);
  const q = quote(n);
  const cost = q.monthly; // null: 200+ units need a quotation
  const vat = cost == null ? 0 : Math.round(cost * (vatPercent / 100));
  const handHours = (n * minutes) / 60;
  const ksh = (v: number) => v.toLocaleString("en-KE", { maximumFractionDigits: 0 });
  const unitsId = useId();

  return (
    <div className="grid overflow-hidden rounded-2xl border border-line bg-white shadow-card lg:grid-cols-[1fr_1.05fr]">
      <form onChange={onUse} className="space-y-8 p-6 sm:p-10" onSubmit={(e) => e.preventDefault()} aria-label="Pricing calculator">
        <div>
          <div className="flex items-baseline justify-between gap-4">
            <label htmlFor={unitsId} className="font-medium">Occupied units</label>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={2000}
              value={units}
              onChange={(e) => setUnits(Number(e.target.value))}
              aria-label="Occupied units (type a number)"
              className="num h-11 w-24 rounded-xl border border-line bg-cream-50 px-3 text-right text-lg font-semibold text-plum-800 focus:border-plum-600 focus:outline-none"
            />
          </div>
          <input
            id={unitsId}
            type="range"
            min={1}
            max={300}
            step={1}
            value={Math.min(n, 300)}
            onChange={(e) => setUnits(Number(e.target.value))}
            className="range mt-3"
            style={{ ["--p" as string]: `${((Math.min(n, 300) - 1) / 299) * 100}%` }}
          />
          <p className="mt-2 text-sm text-ink-600">Count only units with a tenant, across all your properties. Vacant units are free. More than 300? Type the number.</p>
        </div>

        <ol className="grid grid-cols-2 gap-2 text-center text-sm sm:grid-cols-4" aria-label="Rate by number of occupied units">
          {tiers.map((t) => (
            <li key={t.id} aria-current={t.id === q.tier.id ? "true" : undefined} className={`rounded-xl px-2 py-3 ring-1 ${t.id === q.tier.id ? "bg-plum-800 text-white ring-plum-800" : "bg-cream-50 text-ink-600 ring-line"}`}>
              <span className="num block font-semibold">{t.maxUnits ? `${t.minUnits}–${t.maxUnits}` : `${t.minUnits}+`} units</span>
              <span className="num block text-xs opacity-90">{t.rate == null ? "Custom quote" : `KSh ${t.rate} each`}</span>
            </li>
          ))}
        </ol>

        <Slider
          label="Minutes you spend checking each payment by hand today"
          hint="Finding the M-Pesa message, working out who paid, writing the receipt."
          value={minutes}
          min={1}
          max={15}
          step={1}
          onChange={setMinutes}
          format={(v) => `${v} min`}
        />
      </form>

      <div className="flex flex-col gap-7 bg-plum-800 p-6 text-white sm:p-10" aria-live="polite">
        <div>
          <p className="text-sm font-semibold text-pink-300">Your Rentife cost</p>
          {cost == null ? (
            <>
              <p className="mt-2 text-5xl font-medium tracking-tight sm:text-6xl">Custom quote</p>
              <p className="mt-2 text-white/80">Portfolios of {q.tier.minUnits}+ occupied units get a quotation. <a href="/book-setup" className="font-semibold text-white underline underline-offset-4">Talk to us</a>.</p>
            </>
          ) : (
            <>
              <p className="num mt-2 text-5xl font-medium tracking-tight sm:text-6xl">
                <span className="mr-2 text-2xl text-white/70">KSh</span>
                {ksh(cost)}
                <span className="ml-2 text-lg text-white/70">/ month</span>
              </p>
              <p className="mt-2 text-white/80">{q.tier.label} band, excluding VAT.</p>
            </>
          )}
        </div>

        <dl className="num space-y-2.5 border-t border-white/20 pt-6 text-[0.9375rem]">
          {cost != null && (
            <>
              <div className="flex justify-between gap-4"><dt className="text-white/75">{n} occupied {n === 1 ? "unit" : "units"} × KSh {q.rate}</dt><dd>KSh {ksh(q.byUnits ?? 0)}</dd></div>
              {q.minimumApplied && <div className="flex justify-between gap-4"><dt className="text-white/75">Monthly minimum applies</dt><dd>KSh {ksh(minimum)}</dd></div>}
              <div className="flex justify-between gap-4"><dt className="text-white/75">Works out per occupied unit</dt><dd>KSh {(q.effectivePerUnit ?? 0).toLocaleString("en-KE", { maximumFractionDigits: 2 })}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-white/75">With {vatPercent}% VAT, where it applies</dt><dd>KSh {ksh(cost + vat)}</dd></div>
            </>
          )}
          <div className="flex justify-between gap-4"><dt className="text-white/75">Vacant units</dt><dd>Free</dd></div>
          <div className={`flex justify-between gap-4 ${cost != null ? "border-t border-white/20 pt-2.5" : ""}`}><dt className="text-white/75">Time spent matching payments by hand today</dt><dd>{handHours.toLocaleString("en-KE", { maximumFractionDigits: 1 })} h / month</dd></div>
        </dl>

        <p className="mt-auto text-xs leading-relaxed text-white/65">
          Your band&rsquo;s rate applies to every occupied unit, so crossing into a bigger band lowers your bill. {trialLine}. Setup is free. The time figure is only your own estimate: Rentife matches most payments by itself, and the few it isn&rsquo;t sure of wait for you in a short review list. It doesn&rsquo;t change whether or when tenants pay.
        </p>
      </div>
    </div>
  );
}

function Slider({
  label,
  hint,
  value,
  min,
  max,
  step,
  onChange,
  format,
}: {
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  format: (v: number) => string;
}) {
  const id = useId();
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor={id} className="font-medium">{label}</label>
        <output htmlFor={id} className="num shrink-0 text-lg font-semibold text-plum-800">{format(value)}</output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="range mt-3"
        style={{ ["--p" as string]: `${pct}%` }}
      />
      {hint && <p className="mt-2 text-sm text-ink-600">{hint}</p>}
    </div>
  );
}
