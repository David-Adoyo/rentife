import { useState } from "react";
import { Alert, Platform, Pressable, Text, View } from "react-native";
import type { ReviewItem } from "@core/mobile-api";
import { Banner, Button, Card, Empty, Row, Screen, s, useLoad } from "@/components/ui";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { ksh, when } from "@/lib/format";
import { c, radius, space } from "@/lib/theme";

/** Review queue: one payment at a time with Rentife's top three guesses and the reasons (masterplan §9 Match Card). */
export default function Review() {
  const { me } = useSession();
  const { data, error, refreshing, reload, setData } = useLoad(() => api<{ items: ReviewItem[] }>("review"));
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const items = data?.items ?? [];
  const item = items[Math.min(index, Math.max(0, items.length - 1))];

  const done = (id: string, text: string) => { setMsg({ tone: "ok", text }); setChoice(null); setData({ items: items.filter((x) => x.id !== id) }); };
  const act = async (action: "assign" | "not_ours") => {
    if (!item) return;
    if (action === "assign" && !choice) { setMsg({ tone: "error", text: "Choose who paid first." }); return; }
    setBusy(action); setMsg(null);
    try { const r = await api<{ message: string }>("review", { json: { payment_id: item.id, action, tenancy_id: choice } }); done(item.id, r.message); }
    catch (e) { setMsg({ tone: "error", text: e instanceof Error ? e.message : "That didn’t work." }); }
    finally { setBusy(null); }
  };
  const confirmNotOurs = () => {
    const text = "Mark this payment as not for any of your tenants? You’ll need to arrange the refund with the payer.";
    if (Platform.OS === "web") { if (globalThis.confirm?.(text)) act("not_ours"); return; }
    Alert.alert("Not ours?", text, [{ text: "Cancel", style: "cancel" }, { text: "Not ours", style: "destructive", onPress: () => act("not_ours") }]);
  };

  return (
    <Screen eyebrow={me?.org.name} title="Review" onRefresh={reload} refreshing={refreshing}>
      {error ? <Banner tone="error">{error}</Banner> : null}
      {msg ? <Banner tone={msg.tone}>{msg.text}</Banner> : null}
      {data && !items.length ? <Empty title="All clear" body="Every payment is matched. New ones that Rentife isn’t sure about will appear here." /> : null}
      {item ? (
        <>
          <Text style={[s.muted, { marginBottom: space(1) }]}>{Math.min(index, items.length - 1) + 1} of {items.length} to check</Text>
          <Card>
            <Text style={[s.title, s.num, { marginBottom: 4 }]}>{ksh(item.amount)}</Text>
            <Text style={s.body}>{item.payer_name || "Payer"}{item.msisdn_last3 ? ` · phone ***${item.msisdn_last3}` : ""}</Text>
            <Text style={s.muted}>Account typed: “{item.bill_ref || "nothing"}” · {when(item.paid_at)} · {item.provider_ref}</Text>
          </Card>
          <Text style={s.h2}>Who paid?</Text>
          {item.suggestions.length ? item.suggestions.map((g) => {
            const on = choice === g.tenancy_id;
            return (
              <Pressable key={g.tenancy_id} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${g.unit_code} ${g.tenant}, confidence ${g.score}`}
                onPress={() => setChoice(g.tenancy_id)} style={{ backgroundColor: c.white, borderRadius: radius.card, padding: space(2), marginBottom: space(1), borderWidth: 2, borderColor: on ? c.plum800 : "transparent" }}>
                <Row style={{ justifyContent: "space-between" }}>
                  <Text style={[s.body, { fontWeight: "600" }]}>{g.unit_code} · {g.tenant}</Text>
                  <Text style={[s.muted, s.num]}>{g.score}</Text>
                </Row>
                <View style={{ height: 6, backgroundColor: c.cream100, borderRadius: 3, marginVertical: 8 }}>
                  <View style={{ width: `${Math.min(100, Math.max(4, g.score))}%`, height: 6, borderRadius: 3, backgroundColor: g.score >= 80 ? c.paid : g.score >= 50 ? c.partial : c.vacant }} />
                </View>
                {g.reasons.slice(0, 3).map((r) => <Text key={r} style={s.muted}>• {r}</Text>)}
              </Pressable>
            );
          }) : <Text style={s.muted}>Rentife has no good guess. Assign it on the website (search any tenant), or mark it as not ours.</Text>}
          <View style={{ gap: space(1), marginTop: space(1) }}>
            <Button title="Assign and send receipt" onPress={() => act("assign")} busy={busy === "assign"} disabled={!choice || !me?.can.edit} />
            <Row>
              <View style={{ flex: 1 }}><Button kind="secondary" title="Skip" onPress={() => { setChoice(null); setMsg(null); setIndex((i) => (i + 1) % Math.max(1, items.length)); }} /></View>
              <View style={{ flex: 1 }}><Button kind="danger" title="Not ours" onPress={confirmNotOurs} busy={busy === "not_ours"} disabled={!me?.can.edit} /></View>
            </Row>
          </View>
        </>
      ) : null}
    </Screen>
  );
}
