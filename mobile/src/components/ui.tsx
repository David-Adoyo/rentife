import { useCallback, useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { c, radius, space } from "@/lib/theme";
import { ApiFailure } from "@/lib/api";

export function Screen({ title, eyebrow, children, onRefresh, refreshing = false, footer }: { title?: string; eyebrow?: string; children: ReactNode; onRefresh?: () => void; refreshing?: boolean; footer?: ReactNode }) {
  return (
    <SafeAreaView style={s.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled"
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[c.plum800]} /> : undefined}>
        {eyebrow ? <Text style={s.eyebrow} numberOfLines={1}>{eyebrow.toUpperCase()}</Text> : null}
        {title ? <Text style={s.title} accessibilityRole="header">{title}</Text> : null}
        {children}
      </ScrollView>
      {footer}
    </SafeAreaView>
  );
}

export const Card = ({ children, style, onPress, label }: { children: ReactNode; style?: ViewStyle; onPress?: () => void; label?: string }) =>
  onPress ? <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.card, style, pressed && { opacity: 0.85 }]}>{children}</Pressable>
          : <View style={[s.card, style]}>{children}</View>;

export function Button({ title, onPress, kind = "primary", busy = false, disabled = false, small = false }: { title: string; onPress: () => void; kind?: "primary" | "secondary" | "danger" | "quiet"; busy?: boolean; disabled?: boolean; small?: boolean }) {
  const bg = kind === "primary" ? c.plum800 : kind === "danger" ? c.overdue : kind === "quiet" ? "transparent" : c.white;
  const fg = kind === "primary" || kind === "danger" ? c.white : c.plum800;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled: disabled || busy, busy }} disabled={disabled || busy} onPress={onPress}
      style={({ pressed }) => [s.btn, small && s.btnSmall, { backgroundColor: bg, borderColor: kind === "secondary" ? c.plum800 : bg, opacity: disabled ? 0.45 : pressed ? 0.85 : 1 }]}>
      {busy ? <ActivityIndicator color={fg} /> : <Text style={[s.btnText, small && { fontSize: 14 }, { color: fg }]}>{title}</Text>}
    </Pressable>
  );
}

export function Field({ label, hint, error, ...p }: TextInputProps & { label: string; hint?: string; error?: string | null }) {
  return (
    <View style={{ marginBottom: space(2) }}>
      <Text style={s.label}>{label}</Text>
      <TextInput accessibilityLabel={label} placeholderTextColor={c.ink400} style={[s.input, error ? { borderColor: c.overdue } : null]} {...p} />
      {error ? <Text style={[s.hint, { color: c.overdue }]}>{error}</Text> : hint ? <Text style={s.hint}>{hint}</Text> : null}
    </View>
  );
}

export function Banner({ tone = "info", children }: { tone?: "info" | "ok" | "error" | "warn"; children: ReactNode }) {
  const map = { info: [c.plum100, c.plum800], ok: ["#e3f1ea", c.paid], error: ["#f7e3df", c.overdue], warn: ["#f8ecd6", "#8a5c0f"] } as const;
  return <View accessibilityRole="alert" style={[s.banner, { backgroundColor: map[tone][0] }]}><Text style={{ color: map[tone][1], fontSize: 15, lineHeight: 21 }}>{children}</Text></View>;
}

export const Pill = ({ text, tone = "plain" }: { text: string; tone?: "paid" | "partial" | "overdue" | "plain" }) => {
  const map = { paid: ["#e3f1ea", c.paid], partial: ["#f8ecd6", "#8a5c0f"], overdue: ["#f7e3df", c.overdue], plain: [c.cream100, c.ink600] } as const;
  return <View style={[s.pill, { backgroundColor: map[tone][0] }]}><Text style={{ color: map[tone][1], fontSize: 12, fontWeight: "600" }}>{text}</Text></View>;
};

export const Stat = ({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: string }) => (
  <View style={s.stat} accessible accessibilityLabel={`${label}: ${value}${sub ? `, ${sub}` : ""}`}>
    <Text style={s.statLabel}>{label}</Text>
    <Text style={[s.statValue, tone ? { color: tone } : null]} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
    {sub ? <Text style={s.statSub}>{sub}</Text> : null}
  </View>
);

export const Empty = ({ title, body }: { title: string; body?: string }) => (
  <View style={{ paddingVertical: space(5), alignItems: "center" }}><Text style={{ fontSize: 17, fontWeight: "600", color: c.ink900 }}>{title}</Text>{body ? <Text style={[s.hint, { textAlign: "center", marginTop: 6 }]}>{body}</Text> : null}</View>
);

export const Row = ({ children, style }: { children: ReactNode; style?: ViewStyle }) => <View style={[{ flexDirection: "row", alignItems: "center", gap: space(1) }, style]}>{children}</View>;

/** Load data for a screen, refresh on focus and pull-to-refresh, keep the last good data when offline. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const run = useCallback(async () => {
    setRefreshing(true);
    try { setData(await fn()); setError(null); }
    catch (e) { setError(e instanceof ApiFailure || e instanceof Error ? e.message : "Something went wrong."); }
    finally { setRefreshing(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useFocusEffect(useCallback(() => { run(); }, [run]));
  return { data, error, refreshing, reload: run, setData };
}

export const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.cream100 },
  scroll: { padding: space(2), paddingBottom: space(6) },
  eyebrow: { color: c.plum600, fontSize: 12, letterSpacing: 1.5, fontWeight: "600", marginTop: space(1) },
  title: { fontSize: 28, fontWeight: "600", color: c.ink900, marginTop: 4, marginBottom: space(2) },
  card: { backgroundColor: c.white, borderRadius: radius.card, padding: space(2), marginBottom: space(1.5), shadowColor: c.plum900, shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 1 },
  btn: { minHeight: 48, borderRadius: radius.pill, borderWidth: 1.5, alignItems: "center", justifyContent: "center", paddingHorizontal: space(2.5) },
  btnSmall: { minHeight: 40, paddingHorizontal: space(2) },
  btnText: { fontSize: 16, fontWeight: "600" },
  label: { fontSize: 15, color: c.ink900, marginBottom: 6, fontWeight: "500" },
  input: { minHeight: 48, borderWidth: 1, borderColor: c.line, borderRadius: radius.field, backgroundColor: c.white, paddingHorizontal: 14, fontSize: 17, color: c.ink900 },
  hint: { fontSize: 13, color: c.ink600, marginTop: 4, lineHeight: 18 },
  banner: { borderRadius: 14, padding: 14, marginBottom: space(2) },
  pill: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3, alignSelf: "flex-start" },
  stat: { flex: 1, backgroundColor: c.white, borderRadius: radius.card, padding: space(2), minWidth: 140 },
  statLabel: { fontSize: 13, color: c.ink600 },
  statValue: { fontSize: 26, fontWeight: "600", color: c.ink900, marginTop: 4, fontVariant: ["tabular-nums"] },
  statSub: { fontSize: 12, color: c.ink600, marginTop: 2 },
  h2: { fontSize: 18, fontWeight: "600", color: c.ink900, marginTop: space(2), marginBottom: space(1) },
  body: { fontSize: 15, color: c.ink900, lineHeight: 21 },
  muted: { fontSize: 13, color: c.ink600, lineHeight: 18 },
  num: { fontVariant: ["tabular-nums"] },
});
