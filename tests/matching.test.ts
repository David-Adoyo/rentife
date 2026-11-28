import { editDistance, jaroWinkler, msisdn12, nameSimilarity, normCode, scorePayment, type Candidate } from "../src/core/matching";

let pass = 0, fail = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  ok ? pass++ : fail++;
  if (!ok) console.log("✘", name, "\n   got ", JSON.stringify(got), "\n   want", JSON.stringify(want));
};
const KSH = (n: number) => n * 100;
const c = (id: string, code: string, name: string, extra: Partial<Candidate> = {}): Candidate =>
  ({ tenancy_id: id, unit_code: code, aliases: [], names: [name], phone_hashes: [], rent: KSH(15000), balance: KSH(15000), ...extra });
const org: Candidate[] = [
  c("t1", "SUN-B4", "Wanjiru Kamau", { aliases: ["B4"], phone_hashes: ["h-wanjiru"] }),
  c("t2", "SUN-B5", "Otieno Ouma", { balance: KSH(7000) }),
  c("t3", "ACA-A1", "Achieng Atieno", { rent: KSH(22000), balance: KSH(22000) }),
  c("t4", "ACA-A2", "John Mwangi", { rent: KSH(22000), balance: 0 }),
  c("t5", "BAR-G1", "John Kiprop", { rent: KSH(9500), balance: KSH(9500) }),
];
const pay = (bill_ref: string, extra: Partial<{ msisdn_hash: string; payer_name: string; amount: number; msisdn_last3: string }> = {}) =>
  ({ bill_ref, msisdn_hash: null, payer_name: "", amount: KSH(15000), ...extra });

/* Helpers */
eq("normCode strips spaces, dashes, case", normCode(" sun-b 4 "), "SUNB4");
eq("edit distance: one substitution", editDistance("SUNB5", "SUNB4"), 1);
eq("edit distance: adjacent swap counts as one", editDistance("SNUB4", "SUNB4"), 1);
eq("edit distance: two changes", editDistance("SUNC5", "SUNB4"), 2);
eq("Jaro-Winkler MARTHA/MARHTA ≈ 0.961", Math.round(jaroWinkler("MARTHA", "MARHTA") * 1000) / 1000, 0.961);
eq("Name order doesn't matter", nameSimilarity("KAMAU WANJIRU", "Wanjiru Kamau"), 1);
eq("First name only still matches", nameSimilarity("WANJIRU", "Wanjiru Kamau"), 1);
eq("Unrelated names score low", nameSimilarity("PETER NJOROGE", "Wanjiru Kamau") < 0.8, true);
eq("Phone 0712… → 254712…", msisdn12("0712 345 678"), "254712345678");
eq("Phone +254… → 254…", msisdn12("+254 712 345 678"), "254712345678");
eq("Landline rejected", msisdn12("020 123 4567"), null);

/* 1. Exact code */
let r = scorePayment(pay("SUN-B4"), org);
eq("exact code → auto, 100", [r.decision, r.winner?.tenancy_id, r.winner?.score], ["auto", "t1", 100]);
r = scorePayment(pay("sun b4"), org);
eq("lower case with a space → still exact", [r.decision, r.winner?.tenancy_id], ["auto", "t1"]);
r = scorePayment(pay("SUNB4"), org);
eq("no dash → still exact", r.winner?.tenancy_id, "t1");
r = scorePayment(pay("b4"), org);
eq("alias B4 → exact", [r.decision, r.winner?.tenancy_id], ["auto", "t1"]);
r = scorePayment(pay("ACA A2"), org.map((x) => x.tenancy_id === "t1" ? { ...x, aliases: ["B4", "A2"] } : x));
eq("“ACA A2” is ACA-A2, not the unit whose short alias is A2", [r.decision, r.winner?.tenancy_id], ["auto", "t4"]);
r = scorePayment(pay("SUN-B4 SUN-B5", { amount: 1 }), org);
eq("two complete codes → review (split)", [r.decision, r.ranked.map((x) => x.tenancy_id)], ["review", ["t1", "t2"]]);
r = scorePayment(pay("SUN-B4 rent nov"), org);
eq("code with extra words → exact", r.winner?.tenancy_id, "t1");

/* 2. Fuzzy code: never alone */
r = scorePayment(pay("BAR-G11", { amount: KSH(100) }), org);
eq("one-off code alone → review with suggestion", [r.decision, r.ranked[0]?.tenancy_id, r.ranked[0]?.score], ["review", "t5", 70]);
r = scorePayment(pay("SUN-B6", { amount: KSH(100) }), org);
eq("one-off from SUN-B4 and SUN-B5 → both suggested", [r.decision, r.ranked.map((x) => x.tenancy_id)], ["review", ["t1", "t2"]]);
r = scorePayment(pay("ACA-A3", { amount: KSH(100) }), org);
eq("one-off from two codes → both suggested", r.ranked.map((x) => x.tenancy_id).sort(), ["t3", "t4"]);
r = scorePayment(pay("SNU-B4", { amount: KSH(15000) }), org);
eq("swap typo + exact balance → auto (two signals)", [r.decision, r.winner?.tenancy_id], ["auto", "t1"]);
r = scorePayment(pay("SUN-B5"), org);
eq("exact code beats a fuzzy neighbour", [r.decision, r.winner?.tenancy_id, r.ranked.length], ["auto", "t2", 1]);

/* 3. Phones */
r = scorePayment(pay("rent", { msisdn_hash: "h-wanjiru", msisdn_last3: "678" }), org);
eq("tenant's own phone, amount = balance → auto 95", [r.decision, r.winner?.tenancy_id, r.winner?.score], ["auto", "t1", 95]);
eq("reason names the phone", r.winner?.reasons[0], "Paid from the tenant’s phone on record (***678)");
r = scorePayment(pay("", { msisdn_hash: "h-mum", amount: KSH(9500) }), org, [{ msisdn_hash: "h-mum", tenancy_id: "t5", strength: 1 }]);
eq("learned phone → auto", [r.decision, r.winner?.tenancy_id], ["auto", "t5"]);
r = scorePayment(pay("", { msisdn_hash: "h-mum", amount: KSH(100) }), org, [
  { msisdn_hash: "h-mum", tenancy_id: "t3", strength: 2 }, { msisdn_hash: "h-mum", tenancy_id: "t5", strength: 1 }]);
eq("one phone used for two units → review (no clear winner)", [r.decision, r.ranked.length], ["review", 2]);
r = scorePayment(pay("BAR-G1", { msisdn_hash: "h-mum", amount: KSH(9500) }), org, [{ msisdn_hash: "h-mum", tenancy_id: "t3", strength: 1 }]);
eq("code beats a learned phone pointing elsewhere (margin)", [r.ranked[0].tenancy_id, r.ranked[0].score, r.ranked[1].score], ["t5", 100, 90]);
eq("…but margin 10 < 15 → review", r.decision, "review");

/* 4. Names */
r = scorePayment(pay("", { payer_name: "WANJIRU KAMAU", amount: KSH(100) }), org);
eq("full name alone → suggestion only (60)", [r.decision, r.ranked[0]?.tenancy_id, r.ranked[0]?.score], ["review", "t1", 60]);
r = scorePayment(pay("", { payer_name: "KAMAU WANJIRU", amount: KSH(15000) }), org);
eq("name + exact balance → 90, auto", [r.decision, r.winner?.tenancy_id, r.winner?.score], ["auto", "t1", 90]);
r = scorePayment(pay("", { payer_name: "JOHN", amount: KSH(100) }), org);
eq("common first name → several suggestions, review", [r.decision, r.ranked.length], ["review", 2]);

/* 5. Amount */
r = scorePayment(pay("", { amount: KSH(7000) }), org);
eq("amount alone, one tenant owes exactly that → 30 suggestion", [r.decision, r.ranked[0]?.tenancy_id, r.ranked[0]?.score], ["review", "t2", 30]);
r = scorePayment(pay("", { amount: KSH(15000) }), org);
eq("amount alone, owed by one → suggestion only", [r.decision, r.ranked[0]?.tenancy_id], ["review", "t1"]);
r = scorePayment(pay("", { amount: KSH(22000) }), org.concat(c("t6", "ACA-A9", "X Y", { rent: KSH(22000), balance: KSH(22000) })));
eq("amount alone owed by two → no suggestion", r.ranked.length, 0);

/* Nothing */
r = scorePayment(pay("HELLO", { payer_name: "PETER NJOROGE", amount: KSH(123) }), org);
eq("nothing matches → review, no suggestions", [r.decision, r.ranked.length], ["review", 0]);
eq("at most three suggestions", scorePayment(pay("", { payer_name: "J", amount: 1 }), org).ranked.length <= 3, true);
eq("deterministic", JSON.stringify(scorePayment(pay("SUN-B6"), org)), JSON.stringify(scorePayment(pay("SUN-B6"), org)));

console.log(`matching: ${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
