"""Backup and restore drill (Stage 13; RUNBOOK.md) over the Supabase Management API.
Usage: SUPABASE_ACCESS_TOKEN=… SUPABASE_PROJECT_REF=… DRILL_DIR=/secure/folder python3 scripts/restore_drill.py

1. Back up: export every table in `public` (except PostGIS's spatial_ref_sys) to local JSON files, page by page.
2. Restore: create schema restore_drill with the same table shapes, load the files back in.
3. Verify: row counts and an order-independent checksum per table match the live tables; the money ledger sums match.
4. Clean up: drop restore_drill.
Prints a report; times each phase (the recovery-time estimate for a logical restore).
"""
import hashlib, json, os, sys, time, urllib.request

S = os.environ.get("DRILL_DIR", ".")
REF = os.environ["SUPABASE_PROJECT_REF"]
TOKEN = os.environ["SUPABASE_ACCESS_TOKEN"]
OUT = f"{S}/backup-{time.strftime('%Y%m%d-%H%M%S')}"
os.makedirs(OUT, exist_ok=True)

def q(sql):
    req = urllib.request.Request(f"https://api.supabase.com/v1/projects/{REF}/database/query", data=json.dumps({"query": sql}).encode(),
                                 headers={"Authorization": f"Bearer {TOKEN}", "Content-Type": "application/json"}, method="POST")
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                out = json.loads(r.read())
            if isinstance(out, dict) and "message" in out: raise RuntimeError(out["message"])
            return out
        except urllib.error.HTTPError as e:
            body = e.read().decode()[:300]
            if attempt == 3: raise RuntimeError(f"{e.code} {body}")
            time.sleep(2 + attempt * 3)

def checksum_sql(schema, table):
    # Order-independent: xor-free sum of md5 prefixes over each row's canonical JSON text.
    return f"select count(*)::bigint n, coalesce(sum(('x' || left(md5(to_jsonb(t)::text), 15))::bit(60)::bigint), 0)::text h from {schema}.\"{table}\" t"

report = []
t0 = time.time()
tables = [r["t"] for r in q("select c.relname t from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and c.relname <> 'spatial_ref_sys' order by 1")]
live = {}   # checksum taken right after each table is exported (a live system keeps changing during the backup)
# 1. Back up
rows_total = 0
for t in tables:
    rows, off = [], 0
    while True:
        page = q(f"select coalesce(json_agg(x), '[]') j from (select to_jsonb(t) x from public.\"{t}\" t order by to_jsonb(t)::text limit 2000 offset {off}) s")[0]["j"]
        rows += page
        if len(page) < 2000: break
        off += 2000
    live[t] = q(checksum_sql("public", t))[0]
    with open(f"{OUT}/{t}.json", "w") as f: json.dump(rows, f)
    rows_total += len(rows)
t_backup = time.time() - t0
size = sum(os.path.getsize(f"{OUT}/{f}") for f in os.listdir(OUT))
digest = hashlib.sha256(b"".join(open(f"{OUT}/{f}", "rb").read() for f in sorted(os.listdir(OUT)))).hexdigest()
report.append(f"Backup: {len(tables)} tables, {rows_total} rows, {size/1e6:.1f} MB of JSON in {t_backup:.0f} s (sha256 {digest[:16]}…)")

# 2. Restore into a scratch schema (same columns and types; generated/identity columns loaded as plain values)
t1 = time.time()
q("drop schema if exists restore_drill cascade; create schema restore_drill;")
for t in tables:
    q(f"create table restore_drill.\"{t}\" (like public.\"{t}\" including defaults)")
    q(f"""do $$ declare c record; begin
      for c in select column_name from information_schema.columns where table_schema = 'restore_drill' and table_name = '{t}' and (is_identity = 'YES' or is_generated = 'ALWAYS') loop
        execute format('alter table restore_drill.%I alter column %I drop identity if exists', '{t}', c.column_name);
        execute format('alter table restore_drill.%I alter column %I drop expression if exists', '{t}', c.column_name);
      end loop;
      -- JSON can't tell a jsonb 'null' from SQL NULL, so NOT NULL is relaxed in the scratch copy (noted in RUNBOOK).
      for c in select column_name from information_schema.columns where table_schema = 'restore_drill' and table_name = '{t}' and is_nullable = 'NO' loop
        execute format('alter table restore_drill.%I alter column %I drop not null', '{t}', c.column_name);
      end loop; end $$""")
    rows = json.load(open(f"{OUT}/{t}.json"))
    for i in range(0, len(rows), 500):
        chunk = json.dumps(rows[i:i + 500]).replace("'", "''")
        q(f"insert into restore_drill.\"{t}\" select * from jsonb_populate_recordset(null::restore_drill.\"{t}\", '{chunk}'::jsonb)")
t_restore = time.time() - t1
report.append(f"Restore: loaded into schema restore_drill in {t_restore:.0f} s")

# 3. Verify
bad = []
for t in tables:
    r = q(checksum_sql("restore_drill", t))[0]
    if str(r["n"]) != str(live[t]["n"]) or r["h"] != live[t]["h"]:
        bad.append(f"{t}: live {live[t]} vs restored {r}")
money = q("""select (select sum(debit)::text || '/' || sum(credit)::text from public.ledger_entries) live_ledger, (select sum(debit)::text || '/' || sum(credit)::text from restore_drill.ledger_entries) restored_ledger,
  (select sum(amount)::text from public.payments) live_payments, (select sum(amount)::text from restore_drill.payments) restored_payments,
  (select count(*)::text from public.receipts) live_receipts, (select count(*)::text from restore_drill.receipts) restored_receipts""")[0]
report.append(f"Verify: {len(tables) - len(bad)}/{len(tables)} tables identical (row count and checksum)")
report.append(f"Money: ledger debits/credits live {money['live_ledger']} vs restored {money['restored_ledger']}; payments KSh {int(money['live_payments'])/100:,.0f} vs {int(money['restored_payments'])/100:,.0f}; receipts {money['live_receipts']} vs {money['restored_receipts']}")
for b in bad: report.append("  MISMATCH " + b)
drift = [t for t in tables if q(checksum_sql("public", t))[0] != live[t]]
if drift: report.append(f"Changed in the live database while the drill ran (expected; not a restore error): {', '.join(drift)}")
# 4. Clean up
q("drop schema restore_drill cascade")
report.append(f"Clean-up: restore_drill dropped. Total {time.time() - t0:.0f} s. Files kept locally in {OUT} (not committed: they contain personal data).")
ok = not bad and money["live_ledger"] == money["restored_ledger"] and money["live_payments"] == money["restored_payments"]
report.append("RESULT: " + ("PASS" if ok else "FAIL"))
print("\n".join(report))
sys.exit(0 if ok else 1)
