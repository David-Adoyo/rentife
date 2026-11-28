import { Text, View } from "react-native";
import { router } from "expo-router";
import type { Home as HomeData } from "@core/mobile-api";
import { Banner, Button, Card, Empty, Pill, Row, Screen, Stat, s, useLoad } from "@/components/ui";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { useMeterQueue } from "@/lib/meterQueue";
import { ksh, pct, when } from "@/lib/format";
import { c, space } from "@/lib/theme";

const statusPill = (m: string) => m === "auto_matched" || m === "manual" || m === "split" ? <Pill text="Receipted" tone="paid" /> :
  m === "reversed" ? <Pill text="Reversed" tone="overdue" /> : m === "not_ours" ? <Pill text="Not ours" /> : <Pill text="Needs you" tone="partial" />;

export default function Home() {
  const { me } = useSession();
  const { counts, online } = useMeterQueue();
  const { data, error, refreshing, reload } = useLoad(() => api<HomeData>("home"));
  const m = data?.money;
  return (
    <Screen eyebrow={me?.org.name} title="Home" onRefresh={reload} refreshing={refreshing}>
      {error ? <Banner tone="error">{error}</Banner> : null}
      {!online ? <Banner tone="warn">You’re offline. Meter readings are saved on this phone and sent when you’re back online.</Banner> : null}
      {counts.waiting + counts.needsReading + counts.failed > 0 ? (
        <Card onPress={() => router.push(me?.role === "caretaker" ? "/round" : "/meters")} label="Readings waiting to send"><Text style={s.body}>{counts.waiting} reading{counts.waiting === 1 ? "" : "s"} waiting to send{counts.needsReading ? ` · ${counts.needsReading} need the number typed` : ""}{counts.failed ? ` · ${counts.failed} need attention` : ""}</Text></Card>
      ) : null}

      {m ? (
        <>
          {/* Money figures get the full width: “KSh 1,149,921” must never be cut off on a small phone. */}
          <View style={{ gap: space(1.5), marginBottom: space(1.5) }}>
            <Stat label="Collected this month" value={ksh(m.collected)} sub={m.expected ? `of ${ksh(m.expected)} rent due` : undefined} tone={c.paid} />
            <Stat label="Arrears" value={ksh(m.arrears)} sub="owed by current tenants" tone={m.arrears > 0 ? c.overdue : undefined} />
          </View>
          <Row style={{ flexWrap: "wrap", marginBottom: space(1.5) }}>
            <Stat label="Matched automatically" value={pct(m.autoRate)} sub="this month" />
            <Stat label="To review" value={String(m.toReview)} sub={m.toReview ? "payments Rentife isn’t sure about" : "all clear"} tone={m.toReview ? c.partial : undefined} />
          </Row>
          {me?.can.edit ? (
            <View style={{ gap: space(1), marginBottom: space(1) }}>
              <Button title="Request payment" onPress={() => router.push("/request")} />
              {m.toReview ? <Button kind="secondary" title={`Review ${m.toReview} payment${m.toReview === 1 ? "" : "s"}`} onPress={() => router.push("/review")} /> : null}
            </View>
          ) : null}
          <Text style={s.h2}>Latest payments</Text>
          {m.recent.length ? m.recent.map((p) => (
            <Card key={p.id}>
              <Row style={{ justifyContent: "space-between" }}>
                <Text style={[s.body, s.num, { fontWeight: "600" }]}>{ksh(p.amount)}</Text>
                {statusPill(p.match_status)}
              </Row>
              <Text style={s.muted}>{p.tenant ? `${p.tenant} · ${p.unit}` : `${p.payer_name || "Payer"} · account “${p.bill_ref || "—"}”`}</Text>
              <Text style={s.muted}>{when(p.paid_at)}{p.msisdn_last3 ? ` · phone ***${p.msisdn_last3}` : ""}</Text>
            </Card>
          )) : <Empty title="No payments yet" body="They appear here within seconds of a tenant paying." />}
        </>
      ) : null}

      {data ? (
        <>
          <Text style={s.h2}>Today</Text>
          <Row style={{ flexWrap: "wrap" }}>
            <Card style={{ flex: 1, minWidth: 140 }} onPress={() => router.push("/repairs")} label="Repairs to do"><Text style={s.muted}>Repairs to do</Text><Text style={[s.title, s.num, { marginBottom: 0 }]}>{data.today.repairs}</Text></Card>
            <Card style={{ flex: 1, minWidth: 140 }} onPress={() => router.push(me?.role === "caretaker" ? "/round" : "/meters")} label="Meters to read"><Text style={s.muted}>Meters to read</Text><Text style={[s.title, s.num, { marginBottom: 0 }]}>{data.today.metersToRead}</Text><Text style={s.muted}>of {data.today.metersTotal} units</Text></Card>
          </Row>
          {data.today.inspections && me?.role === "caretaker" ? <Card onPress={() => router.push("/inspections")} label="Inspections open"><Text style={s.body}>{data.today.inspections} inspection{data.today.inspections === 1 ? "" : "s"} open</Text></Card> : null}
          <Text style={[s.muted, { marginTop: space(1) }]}>{data.units.total} units · {data.units.occupied} occupied · {data.units.vacant} vacant{data.units.notice ? ` · ${data.units.notice} on notice` : ""}</Text>
        </>
      ) : null}
    </Screen>
  );
}
