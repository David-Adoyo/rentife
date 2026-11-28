import { useState } from "react";
import { Image, KeyboardAvoidingView, Linking, Platform, Text, View } from "react-native";
import { Banner, Button, Field, Screen, s } from "@/components/ui";
import { supabase } from "@/lib/supabase";
import { useSession } from "@/lib/session";
import { API_URL } from "@/lib/api";
import { c, space } from "@/lib/theme";

export default function SignIn() {
  const { error: sessionError, signOut } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!email.includes("@") || password.length < 6) { setError("Enter your email and password."); return; }
    setBusy(true); setError(null);
    const { error: e } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    setBusy(false);
    if (e) setError(/invalid/i.test(e.message) ? "That email and password don’t match. Try again or reset your password on the website." : "Couldn’t sign in. Check your connection and try again.");
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Screen>
        <View style={{ alignItems: "flex-start", marginTop: space(4), marginBottom: space(3) }}>
          <Image source={require("../../assets/icon.png")} style={{ width: 56, height: 56, borderRadius: 14 }} accessibilityIgnoresInvertColors />
          <Text style={[s.title, { marginTop: space(2), marginBottom: 4 }]}>Sign in to Rentife</Text>
          <Text style={s.muted}>For landlords, agents, managers and caretakers. Tenants use the link in their SMS.</Text>
        </View>
        {sessionError ? <Banner tone="error">{sessionError}</Banner> : null}
        {error ? <Banner tone="error">{error}</Banner> : null}
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" placeholder="you@example.com" />
        <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" textContentType="password" onSubmitEditing={submit} />
        <Button title="Sign in" onPress={submit} busy={busy} />
        <View style={{ marginTop: space(2) }}>
          <Button kind="quiet" title="Forgot password or new to Rentife?" onPress={() => Linking.openURL(`${API_URL}/login`)} />
        </View>
        {sessionError ? <Button kind="quiet" title="Use a different account" onPress={signOut} /> : null}
        <Text style={[s.muted, { marginTop: space(3), color: c.ink400 }]}>Rentife never holds rent money: tenants pay straight to your Paybill or Till.</Text>
      </Screen>
    </KeyboardAvoidingView>
  );
}
