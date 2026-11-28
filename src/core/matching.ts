/**
 * Matching engine (masterplan §7.3). Pure and deterministic: given one payment and the organisation's
 * candidate tenancies, return every candidate's score (0–100) with the reasons, and a decision.
 *
 * Signals (combined, capped at 100):
 *   exact unit code or alias in the account number ........ 100
 *   learned phone (a person assigned this phone before) .... 90 (+5 if the amount equals the balance)
 *   tenant's own phone on record ........................... 90 (+5 if the amount equals the balance)
 *   unit code one character off (codes of 4+ characters) ... 70 (never auto-applied alone)
 *   payer name similar to the tenant or a known payer ...... up to 60
 *   amount equals the open balance (30) or the rent (20) .... up to 30
 * Auto-match: top score ≥ threshold (default 90), a margin of ≥ 15 over the next candidate, and the
 * winner has a strong signal (code or phone) or at least two independent signals.
 */

export type Candidate = {
  tenancy_id: string;
  unit_code: string;
  aliases: string[];
  names: string[]; // tenant's name plus payer names seen before for this tenancy
  phone_hashes: string[]; // tenant's own phones, hashed the same way as payments
  rent: number; // cents
  balance: number; // cents owed now (negative = in credit)
};
export type PayerLink = { msisdn_hash: string; tenancy_id: string; strength: number };
export type PaymentIn = { bill_ref: string; msisdn_hash: string | null; msisdn_last3?: string | null; payer_name: string; amount: number };
export type Scored = { tenancy_id: string; unit_code: string; score: number; reasons: string[]; strong: boolean; signals: number };
export type MatchResult = { decision: "auto" | "review"; winner: Scored | null; ranked: Scored[]; margin: number };

export const AUTO_MATCH_THRESHOLD = 90;
export const AUTO_MATCH_MARGIN = 15;

const shillings = (c: number) => `KSh ${(c / 100).toLocaleString("en-KE", { maximumFractionDigits: 0 })}`;

/* ── Text helpers ─────────────────────────────────────────────────────────── */
export const normCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** Optimal string alignment distance (Levenshtein plus adjacent transpositions). */
export function editDistance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

export function jaroWinkler(a: string, b: string): number {
  if (!a.length || !b.length) return 0;
  if (a === b) return 1;
  const range = Math.max(0, Math.floor(Math.max(a.length, b.length) / 2) - 1);
  const am = Array(a.length).fill(false), bm = Array(b.length).fill(false);
  let matches = 0;
  for (let i = 0; i < a.length; i++) {
    for (let j = Math.max(0, i - range); j < Math.min(b.length, i + range + 1); j++) {
      if (!bm[j] && a[i] === b[j]) { am[i] = bm[j] = true; matches++; break; }
    }
  }
  if (!matches) return 0;
  let t = 0, k = 0;
  for (let i = 0; i < a.length; i++) {
    if (!am[i]) continue;
    while (!bm[k]) k++;
    if (a[i] !== b[k]) t++;
    k++;
  }
  const jaro = (matches / a.length + matches / b.length + (matches - t / 2) / matches) / 3;
  let prefix = 0;
  while (prefix < 4 && a[prefix] === b[prefix]) prefix++;
  return jaro + prefix * 0.1 * (1 - jaro);
}

const nameTokens = (s: string) => s.toUpperCase().normalize("NFKD").replace(/[^A-Z ]/g, " ").split(/\s+/).filter((t) => t.length > 1);

/**
 * Name similarity 0..1, tolerant of Kenyan name order ("KAMAU WANJIRU" = "Wanjiru Kamau") and of
 * M-Pesa giving only a first name: each payer token is matched to its best token in the known name.
 */
export function nameSimilarity(payer: string, known: string): number {
  const p = nameTokens(payer), k = nameTokens(known);
  if (!p.length || !k.length) return 0;
  const best = p.map((t) => Math.max(...k.map((u) => jaroWinkler(t, u))));
  return best.reduce((s, x) => s + x, 0) / best.length;
}

/* ── The engine ───────────────────────────────────────────────────────────── */
export function scorePayment(pay: PaymentIn, candidates: Candidate[], links: PayerLink[] = []): MatchResult {
  const ref = normCode(pay.bill_ref);
  const words = pay.bill_ref.split(/[\s,;/]+/).map(normCode).filter((t) => t.length > 0);
  const tokens = [ref, ...words].filter((t) => t.length > 0);
  const codesOf = (c: Candidate) => [c.unit_code, ...c.aliases].map(normCode);
  // The whole account number first ("ACA A3" → ACAA3); single words only if that finds nothing, so a
  // word like "A3" (another unit's short alias) can't compete with a complete code.
  let exactHits = new Set(candidates.filter((c) => ref && codesOf(c).includes(ref)).map((c) => c.tenancy_id));
  if (!exactHits.size) exactHits = new Set(candidates.filter((c) => words.some((w) => codesOf(c).includes(w))).map((c) => c.tenancy_id));
  const phoneLinks = pay.msisdn_hash ? links.filter((l) => l.msisdn_hash === pay.msisdn_hash) : [];
  const tail = pay.msisdn_last3 ? `***${pay.msisdn_last3}` : "this phone";

  const scored: Scored[] = candidates.map((c) => {
    const reasons: string[] = [];
    let score = 0, signals = 0, strong = false;
    const add = (pts: number, why: string, isStrong = false) => { score += pts; signals++; strong ||= isStrong; reasons.push(why); };
    const owesExactly = c.balance > 0 && pay.amount === c.balance;

    if (exactHits.has(c.tenancy_id)) add(100, `Account number “${pay.bill_ref.trim()}” is ${c.unit_code}`, true);
    else if (!exactHits.size) {
      const fuzzy = [c.unit_code].map(normCode).some((code) => code.length >= 4 && tokens.some((t) => t.length >= 3 && editDistance(t, code) === 1));
      if (fuzzy) add(70, `Account number “${pay.bill_ref.trim()}” is one character off ${c.unit_code}`);
    }
    const link = phoneLinks.find((l) => l.tenancy_id === c.tenancy_id);
    const strongPhone = !!link || (!!pay.msisdn_hash && c.phone_hashes.includes(pay.msisdn_hash)); // amount bonus already included
    if (link) add(90 + (owesExactly ? 5 : 0), `Paid from ${tail}, used before for ${c.unit_code}`, true);
    else if (pay.msisdn_hash && c.phone_hashes.includes(pay.msisdn_hash)) add(90 + (owesExactly ? 5 : 0), `Paid from the tenant’s phone on record (${tail})`, true);

    if (pay.payer_name.trim()) {
      const best = Math.max(0, ...c.names.map((n) => nameSimilarity(pay.payer_name, n)));
      if (best >= 0.85) {
        const pts = Math.round(60 * Math.min(1, (best - 0.8) / 0.2));
        add(pts, `Payer “${pay.payer_name.trim()}” matches ${c.names[0]}`);
      }
    }
    if (signals > 0 && !strongPhone) {
      if (owesExactly) add(30, `Amount equals the ${shillings(c.balance)} owed`);
      else if (pay.amount === c.rent) add(20, `Amount equals the monthly rent`);
    }
    return { tenancy_id: c.tenancy_id, unit_code: c.unit_code, score: Math.min(100, score), reasons, strong, signals };
  });

  // Amount alone: only a suggestion, and only if exactly one tenancy owes that exact amount.
  if (!scored.some((s) => s.signals)) {
    const owing = candidates.filter((c) => c.balance > 0 && c.balance === pay.amount);
    if (owing.length === 1) {
      const s = scored.find((x) => x.tenancy_id === owing[0].tenancy_id)!;
      s.score = 30; s.signals = 1; s.reasons.push(`Only tenant who owes exactly ${shillings(pay.amount)}`);
    }
  }

  const ranked = scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score || a.unit_code.localeCompare(b.unit_code));
  const top = ranked[0] ?? null, second = ranked[1]?.score ?? 0;
  const margin = top ? top.score - second : 0;
  const auto = !!top && top.score >= AUTO_MATCH_THRESHOLD && margin >= AUTO_MATCH_MARGIN && (top.strong || top.signals >= 2);
  return { decision: auto ? "auto" : "review", winner: auto ? top : null, ranked: ranked.slice(0, 3), margin };
}

/* ── Phone numbers ────────────────────────────────────────────────────────── */
/** Kenyan mobile number → "2547XXXXXXXX" (the form M-Pesa uses), or null. */
export const msisdn12 = (raw: string): string | null => {
  const m = raw.replace(/[\s+-]/g, "").match(/^(?:254|0)?([17]\d{8})$/);
  return m ? `254${m[1]}` : null;
};
