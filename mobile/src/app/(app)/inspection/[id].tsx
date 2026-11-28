import { useEffect, useState } from "react";
import { Image, Platform, Pressable, Text, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import type { Inspection, InspectionItem } from "@core/mobile-api";
import { Banner, Button, Card, Row, Screen, s, useLoad } from "@/components/ui";
import { api } from "@/lib/api";
import { c, radius, space } from "@/lib/theme";

const CONDITIONS = [["good", "Good"], ["fair", "Fair"], ["poor", "Poor"], ["missing", "Missing"]] as const;

/** Room-by-room checklist with a condition, a note and photos per item; saved as you go, completed at the end. */
export default function InspectionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error } = useLoad(() => api<Inspection>(`inspections/${id}`), [id]);
  const [items, setItems] = useState<InspectionItem[]>([]);
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  useEffect(() => { if (data) setItems(data.items); }, [data]);

  const set = (key: string, patch: Partial<InspectionItem>) => setItems((xs) => xs.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const shoot = async (key: string) => {
    if (Platform.OS !== "web" && !(await ImagePicker.requestCameraPermissionsAsync()).granted) { setMsg({ tone: "error", text: "Allow the camera in your phone’s settings." }); return; }
    const r = Platform.OS === "web" ? await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.7 }) : await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.7 });
    if (r.canceled || !r.assets[0]) return;
    const small = await ImageManipulator.manipulateAsync(r.assets[0].uri, [{ resize: { width: 1280 } }], { compress: 0.6, format: ImageManipulator.SaveFormat.JPEG }).catch(() => ({ uri: r.assets[0].uri }));
    setPhotos((p) => ({ ...p, [key]: small.uri }));
  };
  const save = async (complete: boolean) => {
    setBusy(complete ? "complete" : "save"); setMsg(null);
    const f = new FormData();
    f.append("items", JSON.stringify(items.map(({ key, condition, note }) => ({ key, condition, note }))));
    for (const [key, uri] of Object.entries(photos)) {
      if (Platform.OS === "web") f.append(`photo_${key}`, await (await fetch(uri)).blob(), `${key}.jpg`);
      else f.append(`photo_${key}`, { uri, name: `${key}.jpg`, type: "image/jpeg" } as unknown as Blob);
    }
    if (complete) f.append("complete", "1");
    try { const r = await api<{ message: string }>(`inspections/${id}`, { form: f, timeoutMs: 90_000 }); setPhotos({}); setMsg({ tone: "ok", text: r.message }); if (complete) setTimeout(() => router.replace("/inspections"), 1200); }
    catch (e) { setMsg({ tone: "error", text: e instanceof Error ? e.message : "Couldn’t save. Your answers are still on screen: try again." }); }
    finally { setBusy(null); }
  };

  const rooms = [...new Set(items.map((x) => x.room))];
  return (
    <Screen eyebrow={data ? `${data.kind.replace("_", "-")} inspection` : "Inspection"} title={data ? [data.unit, data.tenant].filter(Boolean).join(" · ") : "Loading…"}>
      <Button kind="quiet" title="‹ Inspections" onPress={() => (router.canGoBack() ? router.back() : router.replace("/inspections"))} />
      {error ? <Banner tone="error">{error}</Banner> : null}
      {msg ? <Banner tone={msg.tone}>{msg.text}</Banner> : null}
      {rooms.map((room) => (
        <View key={room}>
          <Text style={s.h2}>{room}</Text>
          {items.filter((x) => x.room === room).map((x) => (
            <Card key={x.key}>
              <Text style={[s.body, { fontWeight: "600", marginBottom: space(1) }]}>{x.item}</Text>
              <Row style={{ flexWrap: "wrap" }}>
                {CONDITIONS.map(([k, t]) => (
                  <Pressable key={k} accessibilityRole="radio" accessibilityState={{ checked: x.condition === k }} accessibilityLabel={`${x.item}: ${t}`} onPress={() => set(x.key, { condition: k })}
                    style={{ paddingHorizontal: 12, minHeight: 36, justifyContent: "center", borderRadius: radius.pill, backgroundColor: x.condition === k ? (k === "good" ? c.paid : k === "fair" ? c.partial : c.overdue) : c.cream100 }}>
                    <Text style={{ color: x.condition === k ? c.white : c.ink900, fontWeight: "500" }}>{t}</Text>
                  </Pressable>
                ))}
              </Row>
              {x.condition !== "good" ? <TextInput accessibilityLabel={`Note for ${x.item}`} value={x.note} onChangeText={(t) => set(x.key, { note: t })} placeholder="What’s wrong?" placeholderTextColor={c.ink400} style={[s.input, { marginTop: space(1) }]} /> : null}
              <Row style={{ marginTop: space(1), flexWrap: "wrap" }}>
                {x.photos.map((p) => data?.photo_urls[p] ? <Image key={p} source={{ uri: data.photo_urls[p] }} style={{ width: 56, height: 56, borderRadius: 8 }} accessibilityLabel="Saved photo" /> : null)}
                {photos[x.key] ? <Image source={{ uri: photos[x.key] }} style={{ width: 56, height: 56, borderRadius: 8 }} accessibilityLabel="New photo, not saved yet" /> : null}
                <Button small kind="secondary" title={photos[x.key] ? "Retake" : "Photo"} onPress={() => shoot(x.key)} />
              </Row>
            </Card>
          ))}
        </View>
      ))}
      {data && data.status !== "completed" ? (
        <View style={{ gap: space(1), marginTop: space(2) }}>
          <Button kind="secondary" title="Save progress" onPress={() => save(false)} busy={busy === "save"} />
          <Button title="Complete inspection" onPress={() => save(true)} busy={busy === "complete"} />
          <Text style={s.muted}>Completing sends the tenant the report to acknowledge. It can’t be changed afterwards.</Text>
        </View>
      ) : null}
    </Screen>
  );
}
