import { useState } from "react";
import { Image, Platform, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { Banner, Button, Card, Field, Screen, s } from "@/components/ui";
import { api } from "@/lib/api";
import { space } from "@/lib/theme";

const NEXT: Record<string, [string, string][]> = {
  new: [["in_progress", "Start work"]], assigned: [["in_progress", "Start work"]],
  in_progress: [["awaiting_tenant", "Waiting for tenant"], ["done", "Mark as done"]], awaiting_tenant: [["in_progress", "Back to in progress"], ["done", "Mark as done"]],
};
const label: Record<string, string> = { new: "New", assigned: "Assigned", in_progress: "In progress", awaiting_tenant: "Waiting for tenant", done: "Done" };

/** Update a repair: status, a note, and the "after" photo that closing requires (same rule as the web). */
export default function Repair() {
  const p = useLocalSearchParams<{ id: string; n: string; t: string; s: string; u: string; d: string; a: string }>();
  const [status, setStatus] = useState(p.s);
  const [hasAfter, setHasAfter] = useState(p.a === "1");
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const pick = async () => {
    if (Platform.OS !== "web" && !(await ImagePicker.requestCameraPermissionsAsync()).granted) { setMsg({ tone: "error", text: "Allow the camera in your phone’s settings." }); return; }
    const r = Platform.OS === "web" ? await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.7 }) : await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.7 });
    if (!r.canceled && r.assets[0]) {
      const small = await ImageManipulator.manipulateAsync(r.assets[0].uri, [{ resize: { width: 1280 } }], { compress: 0.6, format: ImageManipulator.SaveFormat.JPEG }).catch(() => ({ uri: r.assets[0].uri }));
      setPhoto(small.uri);
    }
  };

  const submit = async (next: string | null) => {
    if (next === "done" && !hasAfter && !photo) { setMsg({ tone: "error", text: "Add an “after” photo before marking the repair as done." }); return; }
    setBusy(next ?? "note"); setMsg(null);
    const f = new FormData();
    if (next) f.append("status", next);
    if (note.trim()) f.append("note", note.trim());
    if (photo) {
      if (Platform.OS === "web") f.append("after_photo", await (await fetch(photo)).blob(), "after.jpg");
      else f.append("after_photo", { uri: photo, name: "after.jpg", type: "image/jpeg" } as unknown as Blob);
    }
    try {
      const r = await api<{ message: string }>(`tickets/${p.id}`, { form: f, timeoutMs: 45_000 });
      if (photo) setHasAfter(true);
      if (next) setStatus(next);
      setPhoto(null); setNote(""); setMsg({ tone: "ok", text: r.message });
    } catch (e) { setMsg({ tone: "error", text: e instanceof Error ? e.message : "That didn’t work." }); }
    finally { setBusy(null); }
  };

  return (
    <Screen eyebrow={`Repair #${p.n}`} title={p.t}>
      <Button kind="quiet" title="‹ Repairs" onPress={() => (router.canGoBack() ? router.back() : router.replace("/repairs"))} />
      <Card>
        <Text style={s.muted}>{p.u} · {label[status] ?? status}</Text>
        {p.d ? <Text style={[s.body, { marginTop: space(1) }]}>{p.d}</Text> : null}
      </Card>
      {msg ? <Banner tone={msg.tone}>{msg.text}</Banner> : null}
      {status !== "done" ? (
        <>
          <Field label="Note (optional)" value={note} onChangeText={setNote} multiline placeholder="What was done, parts bought…" style={[s.input, { minHeight: 80, textAlignVertical: "top", paddingTop: 12 }]} />
          {photo ? <Image source={{ uri: photo }} style={{ width: 160, height: 120, borderRadius: 12, marginBottom: space(1) }} accessibilityLabel="After photo" /> : null}
          <Button kind="secondary" title={photo ? "Retake “after” photo" : hasAfter ? "Add another “after” photo" : "Take “after” photo"} onPress={pick} />
          <View style={{ gap: space(1), marginTop: space(1.5) }}>
            {(NEXT[status] ?? []).map(([k, t]) => <Button key={k} title={t} kind={k === "done" ? "primary" : "secondary"} onPress={() => submit(k)} busy={busy === k} />)}
            {note.trim() || photo ? <Button kind="quiet" title="Save note and photo only" onPress={() => submit(null)} busy={busy === "note"} /> : null}
          </View>
        </>
      ) : <Text style={s.body}>Done. The tenant is asked to confirm the repair within 72 hours.</Text>}
    </Screen>
  );
}
