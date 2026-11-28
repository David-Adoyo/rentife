import { Stack } from "expo-router";
import { c } from "@/lib/theme";

/** Tabs at the bottom; detail screens (request payment, a repair, an inspection) open on top, so Android's back button returns to the list. */
export default function AppStack() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.cream100 } }} />;
}
