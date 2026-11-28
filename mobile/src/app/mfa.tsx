import { useState } from "react";
import { Text } from "react-native";
import { Banner, Button, Field, Screen, s } from "@/components/ui";
import { supabase } from "@/lib/supabase";
import { useSession } from "@/lib/session";
import { space } from "@/lib/theme";

/** Two-step sign-in: the 6-digit code from the authenticator app set up on the website. */
export default function Mfa() {
  const { reload, signOut } = useSession();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const verify = async () => {
    if (!/^\d{6}$/.test(code)) { setError("Enter the 6-digit code."); return; }
    setBusy(true); setError(null);
    const { data: f } = await supabase.auth.mfa.listFactors();
    const factor = f?.totp?.find((x) => x.status === "verified");
    if (!factor) { setBusy(false); setError("Set up two-step sign-in on the website first, then come back."); return; }
    const { error: e } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
    setBusy(false);
    if (e) { setError("That code didn’t work. Codes change every 30 seconds: try the new one."); return; }
    await reload();
  };

  return (
    <Screen title="Enter your code">
      <Text style={[s.body, { marginBottom: space(2) }]}>Open your authenticator app and type the 6-digit code for Rentife.</Text>
      {error ? <Banner tone="error">{error}</Banner> : null}
      <Field label="6-digit code" value={code} onChangeText={(t) => setCode(t.replace(/\D/g, "").slice(0, 6))} keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={6} onSubmitEditing={verify} />
      <Button title="Continue" onPress={verify} busy={busy} />
      <Button kind="quiet" title="Sign out" onPress={signOut} />
    </Screen>
  );
}
