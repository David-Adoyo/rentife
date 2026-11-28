import { useState } from "react";
import { Pressable, Text } from "react-native";
import { router } from "expo-router";
import type { TenancyOption } from "@core/mobile-api";
import { Banner, Button, Card, Field, Row, Screen, s, useLoad } from "@/components/ui";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { ksh } from "@/lib/format";
import { c, radius, space } from "@/lib/theme";

/** "Request payment": sends an M-Pesa prompt to the tenant's phone (STK Push from the landlord's own Paybill/Till). */
export default function RequestPayment() {
  const { me } = useSession();
  const [q, setQ] = useState("");
  const { data, error } = useLoad(() => api<{ tenancies: TenancyOption[] }>(`tenancies?q=${encodeURIComponent(q)}`), [q]);
  const [pick, setPick] = useState<TenancyOption | null>(null);
  const [amount, setAmount] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const choose = (t: TenancyOption) => { setPick(t); setAmount(t.balance > 0 ? String(Math.ceil(t.balance / 100)) : ""); setMsg(null); };
  const send = async () => {
    if (!pick) return;
    setBusy(true); setMsg(null);
    try { const r = await api<{ message: string }>("request-payment", { json: { tenancy_id: pick.id, amount: amount.replace(/[,\s]/g, ""), phone: phone.trim() } }); setMsg({ tone: "ok", text: r.message }); }
    catch (e) { setMsg({ tone: "error", text: e instanceof Error ? e.message : "That didn’t work." }); }
    finally { setBusy(false); }
  };

  return (
    <Screen eyebrow={me?.org.name} title="Request payment">
      <Button kind="quiet" title="‹ Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
      <Text style={[s.body, { marginBottom: space(2) }]}>The tenant gets an M-Pesa prompt on their phone and only has to enter their PIN. The money goes straight to your Paybill or Till.</Text>
      {error ? <Banner tone="error">{error}</Banner> : null}
      {!pick ? (
        <>
          <Field label="Find the tenant" value={q} onChangeText={setQ} placeholder="Unit code or name" autoCapitalize="none" />
          {(data?.tenancies ?? []).map((t) => (
            <Pressable key={t.id} accessibilityRole="button" onPress={() => choose(t)} style={{ backgroundColor: c.white, borderRadius: radius.card, padding: space(2), marginBottom: space(1) }}>
              <Row style={{ justifyContent: "space-between" }}>
                <Text style={[s.body, { fontWeight: "600" }]}>{t.unit} · {t.tenant}</Text>
                <Text style={[s.num, { color: t.balance > 0 ? c.overdue : c.paid }]}>{t.balance > 0 ? `${ksh(t.balance)} owed` : "Paid up"}</Text>
              </Row>
            </Pressable>
          ))}
        </>
      ) : (
        <Card>
          <Text style={[s.body, { fontWeight: "600" }]}>{pick.unit} · {pick.tenant}</Text>
          <Text style={[s.muted, { marginBottom: space(2) }]}>{pick.balance > 0 ? `Owes ${ksh(pick.balance)}` : "Nothing owed right now"}</Text>
          {msg ? <Banner tone={msg.tone}>{msg.text}</Banner> : null}
          <Field label="Amount (KSh)" value={amount} onChangeText={setAmount} keyboardType="number-pad" placeholder="15000" />
          <Field label="Phone (optional)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder={pick.phone_last3 ? `Tenant’s number ***${pick.phone_last3}` : "0712 345 678"} hint="Leave empty to use the tenant’s number on file." />
          <Button title="Send M-Pesa prompt" onPress={send} busy={busy} disabled={!amount} />
          <Button kind="quiet" title="Choose another tenant" onPress={() => { setPick(null); setMsg(null); }} />
        </Card>
      )}
    </Screen>
  );
}
