import { applyOutcome, backoff, due, enqueue, load, outcomeOf, parseReading, retryAll, summary, type QueuedReading, type SendOutcome } from "../src/core/sync";

let pass = 0, fail = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  ok ? pass++ : fail++;
  if (!ok) console.log("✘", name, "\n   got ", JSON.stringify(got), "\n   want", JSON.stringify(want));
};
const throws = (name: string, fn: () => unknown) => { try { fn(); fail++; console.log("✘", name, "(did not throw)"); } catch { pass++; } };

/* Parsing */
eq("12,345 → 12345", parseReading("12,345"), 12345);
eq("12345.5 → 12345.5", parseReading(" 12345.5 "), 12345.5);
eq("letters rejected", parseReading("12a"), null);
eq("negative rejected", parseReading("-4"), null);
eq("three decimals rejected", parseReading("1.234"), null);

const r = (unit: string, reading: string | null, type: "water" | "electricity" = "water", photo: string | null = null) =>
  ({ unit_id: unit, unit_code: unit.toUpperCase(), meter_type: type, period: "2026-12", reading, photo_uri: photo });

/* Queueing */
let q: QueuedReading[] = [];
q = enqueue(q, r("a1", "100"), 1000);
q = enqueue(q, r("a2", null, "water", "file:///a2.jpg"), 2000);
q = enqueue(q, r("a1", "101"), 3000);
eq("re-reading a meter replaces the queued value (one entry per unit+meter+month)", q.map((x) => [x.unit_id, x.reading]), [["a1", "101"], ["a2", null]]);
eq("…and keeps its place in the queue", q[0].queued_at, 1000);
q = enqueue(q, r("a1", "101", "electricity"), 4000);
eq("water and electricity are separate entries", q.length, 3);
q = enqueue(q, r("a2", "55"), 5000);
eq("typing a number later keeps the earlier photo", [q.find((x) => x.unit_id === "a2")!.reading, q.find((x) => x.unit_id === "a2")!.photo_uri], ["55", "file:///a2.jpg"]);
throws("a reading that isn't a number is refused before queueing", () => enqueue(q, r("a3", "abc"), 0));
throws("nothing typed and no photo is refused", () => enqueue(q, r("a3", ""), 0));

/* Restart: the queue is JSON in AsyncStorage */
const restored = load(JSON.stringify(q));
eq("queue survives an app restart unchanged", restored, q);
eq("corrupt storage → empty queue, no crash", load("{not json"), []);
eq("malformed entries dropped", load(JSON.stringify([{ key: 1 }, q[0]])).length, 1);

/* Backoff */
eq("backoff 15 s, 30 s, 60 s … capped at 10 min", [1, 2, 3, 10].map(backoff), [15000, 30000, 60000, 600000]);

/* Outcomes */
eq("200 ok → ok", outcomeOf(200, { ok: true }).kind, "ok");
eq("200 needsReading → needs_reading", outcomeOf(200, { needsReading: true, note: "Type it" }), { kind: "needs_reading", message: "Type it" });
eq("400 → http 400 with the server's message", outcomeOf(400, { error: "Bad request" }), { kind: "http", status: 400, message: "Bad request" });

let s = applyOutcome(q, q[0].key, { kind: "network", message: "offline" }, 10_000);
eq("network error → stays queued, retried after 15 s", [s.queue.find((x) => x.unit_id === "a1" && x.meter_type === "water")!.state, s.queue.find((x) => x.unit_id === "a1" && x.meter_type === "water")!.next_at], ["queued", 25_000]);
eq("…not due before then", due(s.queue, 20_000).map((x) => x.key).includes(q[0].key), false);
eq("…due after", due(s.queue, 25_000).map((x) => x.key).includes(q[0].key), true);
s = applyOutcome(s.queue, q[0].key, { kind: "http", status: 503, message: "busy" }, 25_000);
eq("5xx → retried with a longer wait (30 s)", s.queue.find((x) => x.key === q[0].key)!.next_at, 55_000);
const signed = applyOutcome(s.queue, q[0].key, { kind: "http", status: 401, message: "sign in" }, 30_000);
eq("401 → queue untouched and paused until sign-in", [signed.signedOut, signed.queue === s.queue, due(signed.queue, 1e12, true).length], [true, true, 0]);
const bad = applyOutcome(s.queue, q[1].key, { kind: "http", status: 400, message: "You don’t have permission to do that." }, 30_000);
eq("permanent 4xx → kept as failed with the message (not silently dropped)", [bad.queue.find((x) => x.key === q[1].key)!.state, bad.queue.find((x) => x.key === q[1].key)!.message], ["failed", "You don’t have permission to do that."]);
const nr = applyOutcome(s.queue, q[1].key, { kind: "needs_reading", message: "Type the reading" }, 30_000);
eq("photo unreadable → waits for the caretaker to type it", nr.queue.find((x) => x.key === q[1].key)!.state, "needs_reading");
const lost = applyOutcome(s.queue, q[1].key, { kind: "http", status: 410, message: "The photo was lost. Take it again or type the reading." }, 30_000);
eq("photo lost from the phone (410) → failed with a clear message, not retried forever", lost.queue.find((x) => x.key === q[1].key)!.state, "failed");
eq("summary counts", summary(nr.queue), { waiting: 2, needsReading: 1, failed: 0 });
eq("retryAll makes everything queued due now", due(retryAll(s.queue, 40_000), 40_000).length, 3);

/* Simulation: a 30-unit round with no signal, then a flaky connection that loses replies */
let round: QueuedReading[] = [];
for (let i = 1; i <= 30; i++) round = enqueue(round, r(`u${i}`, String(1000 + i)), i);
round = enqueue(round, r("u7", "2007"), 99); // corrected one reading mid-round
const server = new Map<string, string>();     // what the database ends up with (save_reading upserts unit+meter+month)
let clock = 1000, sends = 0;
const rand = (() => { let x = 42; return () => ((x = (x * 1103515245 + 12345) % 2 ** 31) / 2 ** 31); })();
while (round.length && clock < 3_600_000) {
  for (const e of due(round, clock, false, 5)) {
    sends++;
    const p = rand();
    let o: SendOutcome;
    if (p < 0.3) o = { kind: "network", message: "no signal" };                                                 // request never arrived
    else if (p < 0.45) { server.set(e.key, e.reading!); o = { kind: "network", message: "reply lost" }; }      // arrived, reply lost → retry is safe
    else if (p < 0.5) o = { kind: "http", status: 502, message: "gateway" };
    else { server.set(e.key, e.reading!); o = { kind: "ok" }; }
    round = applyOutcome(round, e.key, o, clock).queue;
  }
  clock += 5_000;
}
eq("flaky network: every reading reaches the server", server.size, 30);
eq("…with the corrected value, not the first one", server.get("u7:water:2026-12"), "2007");
eq("…each stored once per unit+meter+month (retries overwrite, never duplicate)", [...server.keys()].length === new Set(server.keys()).size, true);
eq("…and the queue is empty at the end", round.length, 0);
console.log(`  (simulation: ${sends} sends for 30 readings, finished after ${Math.round(clock / 1000)} s of simulated time)`);

console.log(`offline sync: ${pass}/${pass + fail} passed`);
if (fail) process.exit(1);
