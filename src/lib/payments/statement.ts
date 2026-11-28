/**
 * Statement import fallback (masterplan §7.2): an M-PESA business statement (from the M-PESA org portal,
 * CSV or Excel) or a bank CSV → payments. Only money IN that completed is kept. Pure: works on a grid of
 * cells so it can run on the server after upload and be tested without files.
 */
export type ParsedPayment = { provider_ref: string; amount: number; paid_at: string; payer_name: string; msisdn: string; bill_ref: string; row: number };
export type ParseResult = { format: "mpesa" | "bank" | "unknown"; payments: ParsedPayment[]; skipped: { row: number; reason: string }[] };

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const find = (header: string[], ...names: string[]) => header.findIndex((h) => names.some((n) => norm(h) === n || norm(h).startsWith(n)));

/** "2026-11-03 14:22:10", "03-11-2026 14:22", "03/11/2026 2:22:10 PM", Excel serials → ISO with +03:00. */
export function parseWhen(v: string): string | null {
  const s = v.trim();
  if (/^\d{5}(\.\d+)?$/.test(s)) { // Excel serial date
    const ms = Math.round((Number(s) - 25569) * 864e5);
    const d = new Date(ms); return `${d.toISOString().slice(0, 19)}+03:00`;
  }
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})[ T]?(\d{1,2})?:?(\d{2})?:?(\d{2})?/);
  let y, mo, d, h = 0, mi = 0, se = 0;
  if (m) { [y, mo, d] = [m[1], m[2], m[3]]; h = Number(m[4] ?? 0); mi = Number(m[5] ?? 0); se = Number(m[6] ?? 0); }
  else {
    m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})\s*(\d{1,2})?:?(\d{2})?:?(\d{2})?\s*(AM|PM)?/i);
    if (!m) return null;
    [d, mo, y] = [m[1], m[2], m[3]]; h = Number(m[4] ?? 0); mi = Number(m[5] ?? 0); se = Number(m[6] ?? 0);
    if (m[7]?.toUpperCase() === "PM" && h < 12) h += 12;
    if (m[7]?.toUpperCase() === "AM" && h === 12) h = 0;
  }
  const p = (n: number | string) => String(n).padStart(2, "0");
  if (Number(mo) < 1 || Number(mo) > 12 || Number(d) < 1 || Number(d) > 31) return null;
  return `${y}-${p(mo!)}-${p(d!)}T${p(h)}:${p(mi)}:${p(se)}+03:00`;
}

const money = (v: string) => {
  const n = Number(String(v).replace(/[^0-9.-]/g, ""));
  return Number.isFinite(n) ? Math.round(n * 100) : NaN;
};

/** "254712345678 - JOHN DOE", "2547******678 - JOHN DOE", "Pay Bill from 2547… - JOHN DOE Acc. SUN-B4" */
function party(info: string) {
  const phone = info.match(/(\+?254|0)[17][\d*]{8,9}(?![\d*])/)?.[0] ?? "";
  const name = info.replace(/^.*?(\+?254|0)[17][\d*]{8,9}\s*-?\s*/, "").replace(/\s+Acc(ount)?\..*$/i, "").trim();
  const acc = info.match(/Acc(?:ount)?\.?\s*(?:No\.?)?\s*[:\-]?\s*([A-Za-z0-9\- ]{1,30})$/i)?.[1]?.trim() ?? "";
  return { phone, name: /\d{6}/.test(name) ? "" : name, acc };
}

export function parseStatement(grid: string[][]): ParseResult {
  const out: ParseResult = { format: "unknown", payments: [], skipped: [] };
  // The header row: the first row that names a receipt/reference and an amount column.
  const hi = grid.slice(0, 30).findIndex((r) => r.some((c) => /receipt|transaction id|reference|ref no/i.test(c)) && r.some((c) => /paid in|credit|amount|deposit/i.test(c)));
  if (hi < 0) return out;
  const h = grid[hi].map((c) => String(c ?? ""));
  const iRef = find(h, "receiptno", "receipt", "transactionid", "referenceno", "reference", "refno", "transactionref");
  const iWhen = find(h, "completiontime", "transactiondate", "valuedate", "date", "initiationtime");
  const iIn = find(h, "paidin", "credit", "deposit", "moneyin", "amount");
  const iStatus = find(h, "transactionstatus", "status");
  const iParty = find(h, "otherpartyinfo", "otherparty", "payer", "name");
  const iDetails = find(h, "details", "description", "narration", "particulars");
  const iAcc = find(h, "acno", "accountno", "accountnumber", "billref", "account");
  out.format = h.some((c) => /paid in/i.test(c)) && h.some((c) => /receipt/i.test(c)) ? "mpesa" : "bank";
  const seen = new Set<string>();
  grid.slice(hi + 1).forEach((r, k) => {
    const row = hi + k + 2; // 1-based row number in the file
    const cell = (i: number) => (i >= 0 ? String(r[i] ?? "").trim() : "");
    if (!r.some((c) => String(c ?? "").trim())) return;
    const ref = cell(iRef).toUpperCase();
    const amount = money(cell(iIn));
    if (!cell(iIn) || !(amount > 0)) return; // money out, or blank: not a payment in
    if (iStatus >= 0 && cell(iStatus) && !/completed|success/i.test(cell(iStatus))) { out.skipped.push({ row, reason: `Status “${cell(iStatus)}”` }); return; }
    if (!/^[A-Z0-9-]{4,40}$/.test(ref)) { out.skipped.push({ row, reason: "No transaction reference" }); return; }
    if (seen.has(ref)) { out.skipped.push({ row, reason: `Repeated in the file (${ref})` }); return; }
    const when = parseWhen(cell(iWhen));
    if (!when) { out.skipped.push({ row, reason: "Date not recognised" }); return; }
    // Prefer "Other Party Info"; fall back to the details/narration column.
    const fromParty = party(cell(iParty)), fromDetails = party(cell(iDetails));
    const p = { phone: fromParty.phone || fromDetails.phone, name: (iParty >= 0 && fromParty.name) || fromDetails.name, acc: fromDetails.acc || fromParty.acc };
    seen.add(ref);
    out.payments.push({ provider_ref: ref, amount, paid_at: when, payer_name: p.name.slice(0, 120), msisdn: p.phone, bill_ref: (cell(iAcc) || p.acc).slice(0, 60), row });
  });
  return out;
}
