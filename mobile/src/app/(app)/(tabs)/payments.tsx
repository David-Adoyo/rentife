import { useState } from "react";
import { Pressable, Text } from "react-native";
import type { PaymentRow } from "@core/mobile-api";
import { Banner, Card, Empty, Pill, Row, Screen, s, useLoad } from "@/components/ui";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { ksh, when } from "@/lib/format";
import { c, radius } from "@/lib/theme";

const FILTERS = [["all", "All"], ["matched", "Receipted"], ["waiting", "Needs you"]] as const;
const label: Record<string, [string, "paid" | "partial" | "overdue" | "plain"]> = {
  auto_matched: ["Matched", "paid"], manual: ["Assigned", "paid"], split: ["Split", "paid"], suggested: ["Needs you", "partial"], unmatched: ["Needs you", "partial"],
  pending: ["Matching…", "plain"], not_ours: ["Not ours", "plain"], reversed: ["Reversed", "overdue"],
};

export default function Payments() {
  const { me } = useSession();
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>("all");
  const { data, error, refreshing, reload } = useLoad(() => api<{ payments: PaymentRow[] }>(`payments?status=${filter}`), [filter]);
  return (
    <Screen eyebrow={me?.org.name} title="Payments" onRefresh={reload} refreshing={refreshing}>
      <Row style={{ marginBottom: 12, flexWrap: "wrap" }}>
        {FILTERS.map(([k, t]) => (
          <Pressable key={k} accessibilityRole="button" accessibilityState={{ selected: filter === k }} onPress={() => setFilter(k)}
            style={{ paddingHorizontal: 14, minHeight: 36, justifyContent: "center", borderRadius: radius.pill, backgroundColor: filter === k ? c.plum800 : c.white }}>
            <Text style={{ color: filter === k ? c.white : c.ink900, fontWeight: "500" }}>{t}</Text>
          </Pressable>
        ))}
      </Row>
      {error ? <Banner tone="error">{error}</Banner> : null}
      {data && !data.payments.length ? <Empty title="Nothing here" body="Payments appear within seconds of a tenant paying your Paybill or Till." /> : null}
      {data?.payments.map((p) => (
        <Card key={p.id}>
          <Row style={{ justifyContent: "space-between" }}>
            <Text style={[s.body, s.num, { fontWeight: "600", fontSize: 17 }]}>{ksh(p.amount)}</Text>
            <Pill text={label[p.match_status]?.[0] ?? p.match_status} tone={label[p.match_status]?.[1] ?? "plain"} />
          </Row>
          <Text style={[s.body, { marginTop: 4 }]}>{p.tenant ? `${p.tenant} · ${p.unit}` : p.payer_name || "Payer"}</Text>
          <Text style={s.muted}>{when(p.paid_at)} · account “{p.bill_ref || "—"}”{p.msisdn_last3 ? ` · ***${p.msisdn_last3}` : ""} · {p.channel === "c2b" ? "M-Pesa" : p.channel === "stk" ? "M-Pesa prompt" : p.channel}</Text>
        </Card>
      ))}
    </Screen>
  );
}
