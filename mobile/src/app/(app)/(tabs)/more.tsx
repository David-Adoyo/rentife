import { useCallback, useState } from "react";
import { Linking, Pressable, Text } from "react-native";
import { useFocusEffect } from "expo-router";
import Constants from "expo-constants";
import { Banner, Button, Card, Row, Screen, s } from "@/components/ui";
import { useSession } from "@/lib/session";
import { useMeterQueue } from "@/lib/meterQueue";
import { disablePush, enablePush, pushEnabled } from "@/lib/push";
import { API_URL } from "@/lib/api";
import { c, radius, space } from "@/lib/theme";

const roleName: Record<string, string> = { owner: "Owner", manager: "Manager", accountant: "Accountant", caretaker: "Caretaker", passive_owner: "Property owner" };

export default function More() {
  const { me, switchOrg, signOut } = useSession();
  const { counts } = useMeterQueue();
  const [push, setPush] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "error" | "info"; text: string } | null>(null);
  useFocusEffect(useCallback(() => { pushEnabled().then(setPush); }, []));

  const togglePush = async () => {
    setBusy(true); setMsg(null);
    try {
      if (push) { await disablePush(); setPush(false); setMsg({ tone: "info", text: "Notifications turned off on this phone." }); }
      else { const r = await enablePush(); setPush(r.ok); setMsg({ tone: r.ok ? "ok" : "error", text: r.message }); }
    } catch (e) { setMsg({ tone: "error", text: e instanceof Error ? e.message : "That didn’t work." }); }
    finally { setBusy(false); }
  };
  const out = async () => {
    if (counts.waiting && !globalThis.confirm?.(`${counts.waiting} meter readings haven’t been sent yet. They stay on this phone and are sent after you sign in again. Sign out?`) && typeof globalThis.confirm === "function") return;
    await disablePush().catch(() => {});
    await signOut();
  };

  return (
    <Screen eyebrow={me?.org.name} title="More">
      {msg ? <Banner tone={msg.tone}>{msg.text}</Banner> : null}
      <Card>
        <Text style={s.body}>{me?.user.email}</Text>
        <Text style={s.muted}>{roleName[me?.role ?? ""] ?? me?.role} at {me?.org.name}</Text>
      </Card>
      {me && me.orgs.length > 1 ? (
        <>
          <Text style={s.h2}>Organisation</Text>
          {me.orgs.map((o) => (
            <Pressable key={o.id} accessibilityRole="radio" accessibilityState={{ checked: o.id === me.org.id }} onPress={() => switchOrg(o.id)}
              style={{ backgroundColor: c.white, borderRadius: radius.card, padding: space(2), marginBottom: space(1), borderWidth: 2, borderColor: o.id === me.org.id ? c.plum800 : "transparent" }}>
              <Text style={s.body}>{o.name}</Text><Text style={s.muted}>{roleName[o.role] ?? o.role}</Text>
            </Pressable>
          ))}
        </>
      ) : null}
      {me?.can.seeMoney ? (
        <>
          <Text style={s.h2}>Notifications</Text>
          <Card>
            <Row style={{ justifyContent: "space-between" }}>
              <Text style={[s.body, { flex: 1 }]}>New payments</Text>
              <Button small kind={push ? "secondary" : "primary"} title={push ? "Turn off" : "Turn on"} onPress={togglePush} busy={busy} />
            </Row>
            <Text style={s.muted}>A notification for every payment, and when one needs your review.</Text>
          </Card>
        </>
      ) : null}
      <Text style={s.h2}>Everything else</Text>
      <Card onPress={() => Linking.openURL(`${API_URL}/app`)} label="Open Rentife on the website"><Text style={s.body}>Open Rentife on the website</Text><Text style={s.muted}>Properties, tenants, billing, owners, reports and the tax centre.</Text></Card>
      <Button kind="secondary" title="Sign out" onPress={out} />
      <Text style={[s.muted, { marginTop: space(3), textAlign: "center" }]}>Rentife {Constants.expoConfig?.version ?? ""}</Text>
    </Screen>
  );
}
