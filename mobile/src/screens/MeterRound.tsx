import { useCallback, useEffect, useState } from "react";
import { Image, Platform, Pressable, Text, TextInput, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import type { Round as RoundData, RoundUnit } from "@core/mobile-api";
import { parseReading, type MeterType } from "@core/sync";
import { Banner, Button, Empty, Pill, Row, Screen, s } from "@/components/ui";
import { api, ApiFailure } from "@/lib/api";
import { useSession } from "@/lib/session";
import { useMeterQueue } from "@/lib/meterQueue";
import { monthName } from "@/lib/format";
import { c, radius, space } from "@/lib/theme";

const CACHE = "rentife.round.v1";

/** Shrink a meter photo before it is queued: ~1280 px JPEG keeps uploads small on 3G and low-end phones. */
async function shrink(uri: string) {
  try { return (await ImageManipulator.manipulateAsync(uri, [{ resize: { width: 1280 } }], { compress: 0.6, format: ImageManipulator.SaveFormat.JPEG })).uri; }
  catch { return uri; }
}

export function MeterRoundScreen({ back = false }: { back?: boolean }) {
  const { me } = useSession();
  const { queue, add, remove, syncNow, online, syncing, signedOut, counts } = useMeterQueue();
  const [round, setRound] = useState<RoundData | null>(null);
  const [type, setType] = useState<MeterType>("water");
  const [open, setOpen] = useState<string | null>(null);
  const [value, setValue] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [cached, setCached] = useState(false);
  const [filter, setFilter] = useState("");

  const load = useCallback(async () => {
    try {
      const r = await api<RoundData>("round");
      setRound(r); setCached(false); setLoadError(null);
      await AsyncStorage.setItem(CACHE, JSON.stringify({ org: me?.org.id, round: r })).catch(() => {});
    } catch (e) {
      // No signal: use the list saved last time, so the round can still be done.
      const saved = await AsyncStorage.getItem(CACHE).catch(() => null);
      const parsed = saved ? (JSON.parse(saved) as { org?: string; round: RoundData }) : null;
      if (parsed && parsed.org === me?.org.id) { setRound(parsed.round); setCached(true); }
      setLoadError(e instanceof ApiFailure ? e.message : "Couldn’t load the round.");
    }
  }, [me?.org.id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  useEffect(() => { if (online && !syncing) load(); }, [online, syncing, load]);

  const local = (u: RoundUnit) => queue.find((q) => q.unit_id === u.unit_id && q.meter_type === type && q.period === round?.period);
  const server = (u: RoundUnit) => (type === "water" ? u.water : u.electricity);
  const last = (u: RoundUnit) => (type === "water" ? u.last_water : u.last_electricity);
  const units = (round?.units ?? []).filter((u) => !filter || u.unit_code.toLowerCase().includes(filter.toLowerCase()) || u.label.toLowerCase().includes(filter.toLowerCase()));
  const doneCount = (round?.units ?? []).filter((u) => server(u) != null || local(u)).length;

  const openUnit = (u: RoundUnit) => { setOpen(open === u.unit_id ? null : u.unit_id); setValue(local(u)?.reading ?? ""); setPhoto(null); setFormError(null); };
  const takePhoto = async () => {
    setFormError(null);
    if (Platform.OS !== "web") {
      const p = await ImagePicker.requestCameraPermissionsAsync();
      if (!p.granted) { setFormError("Allow the camera in your phone’s settings to photograph meters."); return; }
    }
    const r = Platform.OS === "web" ? await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.7 })
                                    : await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.7 });
    if (!r.canceled && r.assets[0]) setPhoto(await shrink(r.assets[0].uri));
  };
  const save = async (u: RoundUnit) => {
    setFormError(null);
    const n = parseReading(value);
    if (value.trim() && n == null) { setFormError("Type the reading as a number, like 12345 or 12345.5"); return; }
    const prev = last(u);
    if (n != null && prev != null && n < prev) { setFormError(`That’s lower than last month (${prev}). Check the meter and type it again.`); return; }
    try { await add({ unit_id: u.unit_id, unit_code: u.unit_code, meter_type: type, period: round!.period, reading: value.trim() || null, photo_uri: photo }); setOpen(null); }
    catch (e) { setFormError(e instanceof Error ? e.message : "Couldn’t save."); }
  };

  return (
    <Screen eyebrow={me?.org.name} title="Meter round">
      {back ? <Button kind="quiet" title="‹ Home" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} /> : null}
      {!online ? <Banner tone="warn">Offline: readings are saved on this phone and sent automatically when you have signal.</Banner> : null}
      {signedOut ? <Banner tone="error">Sign in again to send the {counts.waiting} saved reading{counts.waiting === 1 ? "" : "s"}. Nothing has been lost.</Banner> : null}
      {loadError && !round ? <Banner tone="error">{loadError}</Banner> : null}
      {cached ? <Banner tone="info">Showing the list saved on this phone.</Banner> : null}
      {round ? (
        <>
          <Row style={{ marginBottom: space(1.5) }}>
            {(["water", "electricity"] as const).map((t) => (
              <Pressable key={t} accessibilityRole="button" accessibilityState={{ selected: type === t }} onPress={() => { setType(t); setOpen(null); }}
                style={{ flex: 1, minHeight: 44, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", backgroundColor: type === t ? c.plum800 : c.white }}>
                <Text style={{ color: type === t ? c.white : c.ink900, fontWeight: "600" }}>{t === "water" ? "Water" : "Electricity"}</Text>
              </Pressable>
            ))}
          </Row>
          <Text style={[s.muted, { marginBottom: space(1) }]}>{monthName(round.period)} · {doneCount} of {round.units.length} read{counts.waiting ? ` · ${counts.waiting} waiting to send` : ""}</Text>
          {counts.waiting || counts.failed ? <Button kind="secondary" small title={syncing ? "Sending…" : "Send now"} onPress={() => syncNow(true)} busy={syncing} /> : null}
          <TextInput accessibilityLabel="Find a unit" placeholder="Find a unit" placeholderTextColor={c.ink400} value={filter} onChangeText={setFilter}
            style={[s.input, { marginVertical: space(1.5) }]} autoCapitalize="characters" />
          {!units.length ? <Empty title="No occupied units" /> : null}
          {units.map((u) => {
            const q = local(u), sv = server(u), isOpen = open === u.unit_id;
            const status = q ? (q.state === "queued" ? <Pill text="Saved · sending" tone="partial" /> : q.state === "needs_reading" ? <Pill text="Type the number" tone="overdue" /> : <Pill text="Not sent" tone="overdue" />)
              : sv != null ? <Pill text={`Done · ${sv}`} tone="paid" /> : <Pill text="To read" />;
            return (
              <View key={u.unit_id} style={{ backgroundColor: c.white, borderRadius: radius.card, marginBottom: space(1), overflow: "hidden" }}>
                <Pressable accessibilityRole="button" accessibilityLabel={`${u.unit_code}, ${u.property}`} onPress={() => openUnit(u)} style={{ padding: space(2) }}>
                  <Row style={{ justifyContent: "space-between" }}>
                    <View style={{ flexShrink: 1 }}><Text style={[s.body, { fontWeight: "600" }]}>{u.unit_code}</Text><Text style={s.muted}>{u.property}{last(u) != null ? ` · last month ${last(u)}` : ""}</Text></View>
                    {status}
                  </Row>
                  {q?.message && q.state !== "queued" ? <Text style={[s.muted, { color: c.overdue, marginTop: 4 }]}>{q.message}</Text> : null}
                </Pressable>
                {isOpen ? (
                  <View style={{ paddingHorizontal: space(2), paddingBottom: space(2) }}>
                    {formError ? <Banner tone="error">{formError}</Banner> : null}
                    <Text style={s.label}>Reading</Text>
                    <TextInput accessibilityLabel={`Reading for ${u.unit_code}`} value={value} onChangeText={setValue} keyboardType="decimal-pad" placeholder={sv != null ? String(sv) : "e.g. 12345"} placeholderTextColor={c.ink400} style={s.input} />
                    <Text style={s.hint}>Type it, or take a photo and Rentife reads it for you (you can check it later).</Text>
                    {photo ? <Image source={{ uri: photo }} style={{ width: 120, height: 90, borderRadius: 10, marginTop: space(1) }} accessibilityLabel="Meter photo" /> : null}
                    <Row style={{ marginTop: space(1.5) }}>
                      <View style={{ flex: 1 }}><Button kind="secondary" title={photo ? "Retake photo" : "Photo"} onPress={takePhoto} /></View>
                      <View style={{ flex: 1 }}><Button title="Save" onPress={() => save(u)} /></View>
                    </Row>
                    {q ? <Button kind="quiet" title="Discard the saved reading" onPress={() => { remove(q.key); setOpen(null); }} /> : null}
                  </View>
                ) : null}
              </View>
            );
          })}
        </>
      ) : null}
    </Screen>
  );
}
