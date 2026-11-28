/**
 * Owner statement maths (masterplan §7.11). Pure; money in cents.
 *   gross      = rent and charges actually received for the owner's units in the month (cash basis, net of reversals)
 *   commission = gross × rate (basis points), rounded to the nearest shilling, plus any fixed fee per occupied unit
 *   expenses   = approved expenses dated in the month
 *   due        = gross − commission − expenses + carried (a negative carry from earlier months)
 * If `due` is negative nothing is remitted and the shortfall carries to next month.
 */
export type CommissionRule = { rate_bp: number; fixed_per_unit: number };
export type StatementInput = { received: number[]; reversed: number[]; expenses: { amount: number; approved: boolean }[]; occupiedUnits: number; rule: CommissionRule; carriedIn: number };
export type StatementOut = { gross: number; commission: number; expenses: number; carriedIn: number; due: number; remit: number; carryOut: number };

export const roundShilling = (cents: number) => Math.round(cents / 100) * 100;

export function ownerStatement(i: StatementInput): StatementOut {
  const gross = i.received.reduce((s, x) => s + x, 0) - i.reversed.reduce((s, x) => s + x, 0);
  const commission = Math.max(0, roundShilling((gross * i.rule.rate_bp) / 10000)) + i.rule.fixed_per_unit * i.occupiedUnits;
  const expenses = i.expenses.filter((e) => e.approved).reduce((s, e) => s + e.amount, 0);
  const due = gross - commission - expenses + i.carriedIn;
  return { gross, commission, expenses, carriedIn: i.carriedIn, due, remit: Math.max(0, due), carryOut: Math.min(0, due) };
}
