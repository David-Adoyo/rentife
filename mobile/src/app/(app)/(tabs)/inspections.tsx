import { Text } from "react-native";
import { router } from "expo-router";
import type { InspectionSummary } from "@core/mobile-api";
import { Banner, Card, Empty, Pill, Row, Screen, s, useLoad } from "@/components/ui";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { day } from "@/lib/format";

const kind = (k: string) => (k === "move_in" ? "Move-in" : k === "move_out" ? "Move-out" : "Routine");

export default function Inspections() {
  const { me } = useSession();
  const { data, error, refreshing, reload } = useLoad(() => api<{ inspections: InspectionSummary[] }>("inspections"));
  return (
    <Screen eyebrow={me?.org.name} title="Inspections" onRefresh={reload} refreshing={refreshing}>
      {error ? <Banner tone="error">{error}</Banner> : null}
      {data && !data.inspections.length ? <Empty title="No inspections open" body="Managers schedule move-in and move-out inspections on the website." /> : null}
      {data?.inspections.map((i) => (
        <Card key={i.id} onPress={() => router.push({ pathname: "/inspection/[id]", params: { id: i.id } })} label={`${kind(i.kind)} inspection ${i.unit}`}>
          <Row style={{ justifyContent: "space-between" }}>
            <Text style={[s.body, { fontWeight: "600" }]}>{kind(i.kind)} · {i.unit}</Text>
            <Pill text={i.status === "in_progress" ? "In progress" : "Scheduled"} tone={i.status === "in_progress" ? "partial" : "plain"} />
          </Row>
          <Text style={s.muted}>{i.tenant}{i.scheduled_for ? ` · ${day(i.scheduled_for)}` : ""}</Text>
        </Card>
      ))}
    </Screen>
  );
}
