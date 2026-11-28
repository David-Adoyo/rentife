import { ActivityIndicator, View } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SessionProvider, useSession } from "@/lib/session";
import { MeterQueueProvider } from "@/lib/meterQueue";
import { c } from "@/lib/theme";

function Routes() {
  const { stage } = useSession();
  if (stage === "loading") return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: c.cream100 }}><ActivityIndicator color={c.plum800} size="large" /></View>;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.cream100 } }}>
      <Stack.Protected guard={stage === "ready"}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={stage === "mfa"}>
        <Stack.Screen name="mfa" />
      </Stack.Protected>
      <Stack.Protected guard={stage === "signed_out" || stage === "error"}>
        <Stack.Screen name="sign-in" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" />
      <SessionProvider>
        <MeterQueueProvider>
          <Routes />
        </MeterQueueProvider>
      </SessionProvider>
    </SafeAreaProvider>
  );
}
