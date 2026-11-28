"""
Stage 6 acceptance on the live system (masterplan §17): seed the demo organisation "Mwangaza Homes (demo)"
(3 properties, 64 units, 58 tenancies, clearly marked demo data), then send 100 realistic M-Pesa C2B
confirmations through the real webhook, plus 10 duplicate callbacks, and check the outcome against
ground truth: auto-match rate, no wrong auto-matches, duplicates ignored, receipts and their latency.

  python3 tests/payments-live.py seed      # needs SBT/REF env (Supabase Management API) and the org to exist
  python3 tests/payments-live.py send      # posts the payloads (after "Run billing now")
  python3 tests/payments-live.py check     # prints the report
"""
import hashlib, json, os, secrets, sys, time, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor

S = os.environ.get("S", "."); REF = os.environ["REF"]; SBT = os.environ["SBT"]
BASE = os.environ.get("BASE", "https://rentife.vercel.app")
ORG_NAME = "Mwangaza Homes (demo)"
ORG = f"(select id from public.organisations where name = '{ORG_NAME}')"

def sql(q):
    req = urllib.request.Request(f"https://api.supabase.com/v1/projects/{REF}/database/query", method="POST",
        data=json.dumps({"query": q}).encode(), headers={"Authorization": f"Bearer {SBT}", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            out = json.load(r)
    except urllib.error.HTTPError as e:
        raise SystemExit(e.read().decode()[:600])
    if isinstance(out, dict): raise SystemExit(out)
    return out

FIRST = ["Wanjiru", "Otieno", "Achieng", "Mutua", "Chebet", "Njeri", "Omondi", "Wambui", "Kiprono", "Akinyi", "Kamau", "Nafula", "Barasa", "Atieno", "Kibet", "Muthoni", "Odhiambo", "Jeptoo", "Mwangi", "Auma"]
LAST = ["Kamau", "Ouma", "Atieno", "Musyoka", "Kiprop", "Mwangi", "Okoth", "Njoroge", "Rotich", "Odhiambo", "Githinji", "Wekesa", "Simiyu", "Onyango", "Kirui", "Gitau", "Owino", "Cheruiyot", "Ndungu", "Adhiambo"]
PROPS = [("Sunrise Court", "Kasarani", "SUN", 24, 15000), ("Acacia Apartments", "Ruaka", "ACA", 24, 22000), ("Baraka Flats", "Rongai", "BAR", 16, 9500)]

def model():
    units, tens = [], []
    for pi, (name, estate, pre, n, rent) in enumerate(PROPS):
        for i in range(1, n + 1):
            label = f"{'ABC'[(i - 1) // 8]}{(i - 1) % 8 + 1}"
            units.append({"prop": pi, "label": label, "code": f"{pre}-{label}", "rent": (rent + (i % 4) * 500) * 100})
    for k, u in enumerate(units):
        if k % 11 == 5: continue  # 6 vacant units
        n = len(tens)
        first, last = FIRST[n % 20], LAST[(n * 7 + n // 20 + 3) % 20]  # unique pairs
        tens.append({"n": n, "unit": u, "name": f"{first} {last}", "first": first, "last": last, "phone": f"2547{(10000000 + n * 7919) % 100000000:08d}"})
    vacant = [u for k, u in enumerate(units) if k % 11 == 5]
    return units, tens, vacant

def seed():
    units, tens, vacant = model()
    hook_secret = secrets.token_urlsafe(24)
    open(f"{S}/demo_hook", "w").write(hook_secret)
    h = hashlib.sha256(hook_secret.encode()).hexdigest()
    props = "\n".join(f"insert into public.properties (org_id, name, estate, county, code_prefix) values (o, '{n}', '{e}', 'Nairobi', '{p}') returning id into pid; ids := ids || pid;" for n, e, p, _, _ in PROPS)
    uvals = ",\n".join(f"(o, ids[{u['prop'] + 1}], '{u['label']}', '', '1br', {u['rent']}, {u['rent']})" for u in units)
    q = f"""do $$ declare o uuid := {ORG}; pid uuid; ids uuid[] := '{{}}'; begin
      if o is null then raise exception 'demo org missing'; end if;
      update public.organisations set onboarding_completed_at = now(), onboarding_step = 7 where id = o;
      insert into public.payment_settings (org_id, method, shortcode) values (o, 'mpesa_paybill', '600000') on conflict (org_id) do nothing;
      {props}
      insert into public.units (org_id, property_id, label, unit_code, type, rent_amount, deposit_amount) values {uvals};
      insert into public.payment_integrations (org_id, provider, shortcode, environment, hook_hash, hook_hint, status, c2b_registered_at)
        values (o, 'mpesa_paybill', '600000', 'sandbox', '{h}', '{hook_secret[-4:]}', 'registered', now());
    end $$;"""
    if not sql(f"select count(*) n from public.units where org_id = {ORG}")[0]["n"]:
        sql(q)
    else:
        open(f"{S}/demo_hook", "w").write(hook_secret)
        sql(f"update public.payment_integrations set hook_hash = '{h}', hook_hint = '{hook_secret[-4:]}' where org_id = {ORG}")
    assert len({t["name"] for t in tens}) == len(tens), "tenant names must be unique"
    tv = ",\n".join(f"((select id from public.units where org_id = {ORG} and unit_code = '{t['unit']['code']}'), '{t['name']}', '+{t['phone']}')" for t in tens)
    sql(f"""with src (unit_id, name, phone) as (values {tv}),
      tn as (insert into public.tenants (org_id, full_name, phones) select {ORG}, name, array[phone] from src returning id, full_name)
      insert into public.tenancies (org_id, unit_id, tenant_id, start_date, billing_from, rent_amount, deposit_amount, due_day)
      select {ORG}, s.unit_id, tn.id, '2025-06-01', '2026-11-01', u.rent_amount, u.rent_amount, 5
      from src s join tn on tn.full_name = s.name join public.units u on u.id = s.unit_id""")
    print("seeded:", sql(f"select (select count(*) from public.units where org_id = {ORG}) units, (select count(*) from public.tenancies where org_id = {ORG}) tenancies")[0])

def payloads():
    units, tens, vacant = model()
    T = lambda i: tens[i]
    out = []  # (phase, payload, expected tenancy code or None, kind)
    seq = [0]
    def pay(phase, amount_ksh, bill_ref, phone, first, last, expect, kind):
        seq[0] += 1
        out.append((phase, {"TransactionType": "Pay Bill", "TransID": f"TKD{seq[0]:07d}", "TransTime": f"202611281{(seq[0] // 60) % 10}{seq[0] % 60:02d}00",
            "TransAmount": f"{amount_ksh:.2f}", "BusinessShortCode": "600000", "BillRefNumber": bill_ref, "InvoiceNumber": "", "OrgAccountBalance": "",
            "ThirdPartyTransID": "", "MSISDN": phone, "FirstName": first, "MiddleName": "", "LastName": last}, expect, kind))
    rent = lambda t: t["unit"]["rent"] // 100
    stranger = "254799000111"
    # Phase 1 (distinct tenancies)
    for i in range(40):
        t = T(i); v = [t["unit"]["code"], t["unit"]["code"].lower(), t["unit"]["code"].replace("-", ""), t["unit"]["code"].replace("-", " ")][i % 4]
        pay(1, rent(t), v, t["phone"], t["first"].upper(), "", t["unit"]["code"], "exact code")
    for i in range(40, 50):
        t = T(i); pay(1, rent(t) // 2, t["unit"]["code"], t["phone"], t["first"].upper(), "", t["unit"]["code"], "exact code, part payment")
    for i in range(50, 56):
        t = T(i); c = t["unit"]["code"]
        typo = c[:-2] + c[-1] + c[-2] if i % 2 else c.replace("-", "")[:-1] + "-" + c[-1]  # swapped characters / misplaced dash
        if i % 2 == 0: typo = c[0] + c[2] + c[1] + c[3:]  # swapped letters, e.g. SNU-A1
        pay(1, rent(t), typo, stranger[:-3] + f"{i:03d}", "", "", c, "typo + exact balance")
    # Phase 2
    for i in range(12):
        t = T(i); pay(2, 500, t["unit"]["code"], t["phone"], t["first"].upper(), "", t["unit"]["code"], "exact code, extra")
    for i in range(40, 46):
        t = T(i); pay(2, rent(t) - rent(t) // 2, "house", "254711" + f"{i:06d}", t["last"].upper(), t["first"].upper(), t["unit"]["code"], "name (reversed order) + exact balance")
    for i in range(46, 50):
        t = T(i); pay(2, rent(t) - rent(t) // 2, f"{t['unit']['code']} balance", t["phone"], "", "", t["unit"]["code"], "code with extra words")
    for i in range(12, 18):
        t = T(i); pay(2, 300, f"{t['unit']['code']} garbage nov", t["phone"], "", "", t["unit"]["code"], "code with extra words")
    for i in range(50, 58):
        t = T(i); pay(2, rent(t) if i >= 56 else 2000, ["rent", "", "nyumba", "RENT NOV"][i % 4], t["phone"], t["first"].upper(), "", t["unit"]["code"], "tenant's own phone")
    # Phase 3: genuinely unclear → review
    c20 = T(20)["unit"]["code"]
    pay(3, 1234, c20[:-1] + ("9" if c20[-1] != "9" else "8") + "X", stranger, "", "", None, "garbled code, odd amount")
    pay(3, 3333, "", "254799000222", "", "", None, "unknown phone, blank account")
    pay(3, 4500, "INV-9921", "254799000333", "GRACE", "NJERI", None, "wrong Paybill (not ours)")
    pay(3, 5000, "", "254799000444", "KAMAU", "", None, "common first name only")
    a, b = T(0)["unit"]["code"], T(1)["unit"]["code"]
    pay(3, rent(T(0)) + rent(T(1)), f"{a} {b}", "254799000555", "", "", None, "one payment for two units (split)")
    pay(3, 9500, vacant[0]["code"], "254799000666", "", "", None, "code of a vacant unit")
    pay(3, 2000, T(5)["unit"]["code"], T(6)["phone"], "", "", None, "phone of one tenant, code of another")
    pay(3, 1500, "SUN-A", stranger[:-3] + "777", "", "", None, "incomplete code")
    return out

def post(p):
    secret = open(f"{S}/demo_hook").read().strip()
    integ = sql(f"select id from public.payment_integrations where org_id = {ORG}")[0]["id"]
    req = urllib.request.Request(f"{BASE}/api/hooks/c2b/{integ}/{secret}/confirm", method="POST", data=json.dumps(p).encode(), headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r: return json.load(r)

def wait_drained(n_expected):
    for _ in range(60):
        r = sql(f"select count(*) filter (where match_status = 'pending') pending, count(*) total from public.payments where org_id = {ORG}")[0]
        if r["total"] >= n_expected and r["pending"] == 0: return r
        time.sleep(3)
    return r

def send():
    items = payloads()
    t0 = time.time(); sent = 0
    for phase in (1, 2, 3):
        batch = [p for ph, p, _, _ in items if ph == phase]
        with ThreadPoolExecutor(max_workers=10) as ex:
            res = list(ex.map(post, batch))
        assert all(r.get("ResultCode") == 0 for r in res), res
        sent += len(batch)
        print(f"phase {phase}: sent {len(batch)}", wait_drained(sent))
    # 10 duplicate callbacks (Safaricom retries)
    dups = [p for ph, p, _, _ in items if ph == 1][:10]
    with ThreadPoolExecutor(max_workers=10) as ex: list(ex.map(post, dups))
    print(f"sent 10 duplicates; {len(items) + 10} callbacks in {time.time() - t0:.0f}s")
    json.dump([{"ref": p["TransID"], "expect": e, "kind": k} for _, p, e, k in items], open(f"{S}/demo_truth.json", "w"))

def check():
    truth = {x["ref"]: x for x in json.load(open(f"{S}/demo_truth.json"))}
    rows = sql(f"""select p.provider_ref, p.match_status, p.match_confidence, u.unit_code,
        (select extract(epoch from (r.created_at - e.received_at)) from public.receipts r join public.raw_mpesa_events e on e.id = p.raw_event_id where r.payment_id = p.id order by r.created_at limit 1) latency
      from public.payments p left join public.tenancies t on t.id = p.matched_tenancy_id left join public.units u on u.id = t.unit_id
      where p.org_id = {ORG} and p.provider_ref like 'TKD%'""")
    raw = sql(f"select count(*) n from public.raw_mpesa_events where org_id = {ORG} and kind = 'c2b_confirmation' and payload->>'TransID' like 'TKD%'")[0]["n"]
    auto = [r for r in rows if r["match_status"] == "auto_matched"]
    wrong = [r for r in auto if r["unit_code"] != truth[r["provider_ref"]]["expect"]]
    should = [t for t in truth.values() if t["expect"]]
    missed = [r for r in rows if r["match_status"] != "auto_matched" and truth[r["provider_ref"]]["expect"]]
    unclear_auto = [r for r in auto if not truth[r["provider_ref"]]["expect"]]
    lat = sorted(float(r["latency"]) for r in rows if r["latency"] is not None)
    p95 = lat[int(0.95 * (len(lat) - 1))] if lat else None
    bal = sql(f"""select count(*) filter (where b.balance <> (select coalesce(sum(c.amount),0) from public.charges c where c.tenancy_id = b.tenancy_id)
                   - (select coalesce(sum(l.credit),0) - coalesce(sum(l.debit) filter (where l.kind <> 'charge'),0) from public.ledger_entries l where l.tenancy_id = b.tenancy_id and l.kind <> 'charge')) bad,
                   (select count(*) from public.receipts where org_id = {ORG}) receipts, (select count(*) from public.message_outbox where org_id = {ORG}) sms,
                   (select count(*) from public.charge_balances where org_id = {ORG} and (outstanding < 0 or outstanding > amount)) overalloc
                 from public.tenancy_balances b where b.org_id = {ORG}""")[0]
    checks = [
        ("100 payments received; 110 callbacks stored as raw events", len(rows) == 100 and raw == 110, f"{len(rows)} payments, {raw} raw events"),
        ("Duplicate callbacks ignored (10 resent, no extra payments)", len(rows) == 100 and len({r['provider_ref'] for r in rows}) == 100, ""),
        ("≥ 90% auto-matched (acceptance)", len(auto) >= 90, f"{len(auto)}/100 = {len(auto)}%"),
        ("No payment auto-matched to the wrong tenant", not wrong, ", ".join(f"{w['provider_ref']}→{w['unit_code']}" for w in wrong)),
        ("Every clear payment matched automatically", not missed, ", ".join(f"{m['provider_ref']} ({truth[m['provider_ref']]['kind']})" for m in missed)),
        ("All 8 unclear payments sent to review, none guessed", not unclear_auto and sum(1 for r in rows if r["match_status"] in ("suggested", "unmatched")) == 8, ""),
        ("A receipt and a queued SMS for every matched payment", bal["receipts"] == len(auto) and bal["sms"] == len(auto), f"{bal['receipts']} receipts, {bal['sms']} SMS"),
        ("Receipt p95 under 30 s from Safaricom's notification", p95 is not None and p95 < 30, f"p95 {p95:.1f} s, median {lat[len(lat) // 2]:.1f} s, max {lat[-1]:.1f} s" if lat else "no data"),
        ("Balances reconcile: charges − payments for every tenancy", bal["bad"] == 0 and bal["overalloc"] == 0, f"{bal['bad']} mismatches"),
    ]
    by_kind = {}
    for r in rows:
        k = truth[r["provider_ref"]]["kind"]; by_kind.setdefault(k, [0, 0]); by_kind[k][1] += 1
        by_kind[k][0] += r["match_status"] == "auto_matched"
    lines = [f"{'✔' if ok else '✘'} {n}{' — ' + d if d else ''}" for n, ok, d in checks]
    lines.append("\nBy kind of payment (auto-matched / sent):")
    lines += [f"  {k}: {a}/{n}" for k, (a, n) in by_kind.items()]
    lines.append(f"\n{sum(ok for _, ok, _ in checks)}/{len(checks)} passed")
    print("\n".join(lines)); open(f"{S}/payments_report.txt", "w").write("\n".join(lines))

{"seed": seed, "send": send, "check": check}[sys.argv[1]]()
