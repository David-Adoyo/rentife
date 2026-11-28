import { Image, Text, View } from "react-native";
import { router } from "expo-router";
import type { Ticket } from "@core/mobile-api";
import { Banner, Card, Empty, Pill, Row, Screen, s, useLoad } from "@/components/ui";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { day } from "@/lib/format";
import { space } from "@/lib/theme";

const statusText: Record<string, string> = { new: "New", assigned: "Assigned", in_progress: "In progress", awaiting_tenant: "Waiting for tenant", done: "Done", cancelled: "Cancelled" };

export default function Repairs() {
  const { me } = useSession();
  const { data, error, refreshing, reload } = useLoad(() => api<{ tickets: Ticket[] }>("tickets"));
  return (
    <Screen eyebrow={me?.org.name} title="Repairs" onRefresh={reload} refreshing={refreshing}>
      {error ? <Banner tone="error">{error}</Banner> : null}
      {data && !data.tickets.length ? <Empty title="No open repairs" body="New problems reported by tenants appear here." /> : null}
      {data?.tickets.map((k) => (
        <Card key={k.id} onPress={() => router.push({ pathname: "/repair/[id]", params: { id: k.id, n: String(k.number), t: k.title, s: k.status, u: k.unit ?? k.property, d: k.description, a: k.has_after_photo ? "1" : "" } })} label={`Repair ${k.number}: ${k.title}`}>
          <Row style={{ alignItems: "flex-start" }}>
            {k.photos[0] ? <Image source={{ uri: k.photos[0] }} style={{ width: 56, height: 56, borderRadius: 10 }} accessibilityLabel="Photo from the report" /> : null}
            <View style={{ flex: 1 }}>
              <Row style={{ justifyContent: "space-between" }}>
                <Text style={[s.body, { fontWeight: "600", flexShrink: 1 }]} numberOfLines={1}>#{k.number} {k.title}</Text>
                {k.priority === "urgent" ? <Pill text="Urgent" tone="overdue" /> : null}
              </Row>
              <Text style={s.muted}>{k.unit ?? k.property} · {statusText[k.status] ?? k.status} · {day(k.created_at)}{k.mine ? " · assigned to you" : ""}</Text>
            </View>
          </Row>
        </Card>
      ))}
      <Text style={[s.muted, { marginTop: space(1) }]}>Assigning repairs, vendors and costs is on the website.</Text>
    </Screen>
  );
}
