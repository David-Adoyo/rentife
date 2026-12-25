"use client";

import { useId, useState } from "react";
import { monthlyPrice, planFor, plans } from "@/content/pricing";

/**
 * Pricing calculator: what Rentife costs for the visitor's occupied units, worked out in the open.
 * Every figure comes from the published plans and the visitor's own inputs. It makes no claim
 * about rent recovered or tenants paying faster: Rentife tracks and matches payments; it can't make anyone pay.
 */
export function CostCalculator() {
  const [units, setUnits] = useState(12);
  const [minutes, setMinutes] = useState(3);

  const n = Math.min(Math.max(Math.round(units) || 1, 1), 2000);
  const plan = planFor(n);
  const byUnits = plan.perUnit * n;
  const cost = monthlyPrice(n);
  const minimumApplies = cost > byUnits;
  const perUnitActual = cost / n;
  const vat = Math.round(cost * 0.16);
  const handHours = (n * minutes) / 60;
  const ksh = (v: number) => v.toLocaleString("en-KE", { maximumFractionDigits: 0 });
  const unitsId = useId();

  return (
    <div className="grid overflow-hidden rounded-2xl border border-line bg-white shadow-card lg:grid-cols-[1fr_1.05fr]">
      <form className="space-y-8 p-6 sm:p-10" onSubmit={(e) => e.preventDefault()} aria-label="Pricing calculator">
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
          <p className="mt-2 text-sm text-ink-600">Count only units with a tenant. Vacant units are free. More than 300? Type the number.</p>
        </div>

        <ol className="grid grid-cols-3 gap-2 text-center text-sm" aria-label="Plans by number of units">
          {plans.map((p) => (
            <li key={p.id} className={`rounded-xl px-2 py-3 ring-1 ${p.id === plan.id ? "bg-plum-800 text-white ring-plum-800" : "bg-cream-50 text-ink-600 ring-line"}`}>
              <span className="block font-semibold">{p.name}</span>
              <span className="num block text-xs opacity-90">{p.maxUnits ? `${p.minUnits}–${p.maxUnits}` : `${p.minUnits}+`} units</span>
              <span className="num block text-xs opacity-90">KSh {p.perUnit} each</span>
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
          <p className="num mt-2 text-5xl font-medium tracking-tight sm:text-6xl">
            <span className="mr-2 text-2xl text-white/70">KSh</span>
            {ksh(cost)}
            <span className="ml-2 text-lg text-white/70">/ month</span>
          </p>
          <p className="mt-2 text-white/80">{plan.name} plan, excluding VAT.</p>
        </div>

        <dl className="num space-y-2.5 border-t border-white/20 pt-6 text-[0.9375rem]">
          <div className="flex justify-between gap-4"><dt className="text-white/75">{n} occupied {n === 1 ? "unit" : "units"} × KSh {plan.perUnit}</dt><dd>KSh {ksh(byUnits)}</dd></div>
          {minimumApplies && (
            <div className="flex justify-between gap-4"><dt className="text-white/75">{plan.name} monthly minimum applies</dt><dd>KSh {ksh(plan.minimum)}</dd></div>
          )}
          <div className="flex justify-between gap-4"><dt className="text-white/75">Works out per occupied unit</dt><dd>KSh {perUnitActual.toLocaleString("en-KE", { maximumFractionDigits: 2 })}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-white/75">With 16% VAT, where it applies</dt><dd>KSh {ksh(cost + vat)}</dd></div>
          <div className="flex justify-between gap-4 border-t border-white/20 pt-2.5"><dt className="text-white/75">Time spent matching payments by hand today</dt><dd>{handHours.toLocaleString("en-KE", { maximumFractionDigits: 1 })} h / month</dd></div>
        </dl>

        <p className="mt-auto text-xs leading-relaxed text-white/65">
          Free until your first payment is matched automatically, then a 30-day trial. The time figure is only your own estimate: Rentife matches most payments by itself, and the few it isn&rsquo;t sure of wait for you in a short review list. It doesn&rsquo;t change whether or when tenants pay.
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
