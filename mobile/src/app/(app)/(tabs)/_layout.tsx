import { Tabs } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSession } from "@/lib/session";
import { useMeterQueue } from "@/lib/meterQueue";
import { c } from "@/lib/theme";

type Icon = keyof typeof Ionicons.glyphMap;
const icon = (name: Icon) => ({ color, size }: { color: unknown; size: number }) => <Ionicons name={name} color={String(color)} size={size} />;

/** Tabs by role (five at most, so labels fit a 360 px phone): landlords see money first, caretakers their round and repairs. */
export default function AppTabs() {
  const { me } = useSession();
  const { counts } = useMeterQueue();
  const money = !!me?.can.seeMoney, edit = !!me?.can.edit, caretaker = me?.role === "caretaker";
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: c.plum800, tabBarInactiveTintColor: c.ink600,
      tabBarStyle: { backgroundColor: c.white, borderTopColor: c.line, height: 68, paddingBottom: 12, paddingTop: 6 }, tabBarLabelStyle: { fontSize: 11 } }}>
      <Tabs.Screen name="index" options={{ title: "Home", tabBarIcon: icon("home-outline") }} />
      <Tabs.Screen name="payments" options={{ title: "Payments", tabBarIcon: icon("cash-outline"), href: money ? undefined : null }} />
      <Tabs.Screen name="review" options={{ title: "Review", tabBarIcon: icon("git-compare-outline"), href: edit ? undefined : null }} />
      <Tabs.Screen name="round" options={{ title: "Meters", tabBarIcon: icon("speedometer-outline"), href: caretaker ? undefined : null,
        tabBarBadge: counts.waiting + counts.needsReading + counts.failed || undefined, tabBarBadgeStyle: { backgroundColor: c.partial } }} />
      <Tabs.Screen name="repairs" options={{ title: "Repairs", tabBarIcon: icon("construct-outline"), href: caretaker || edit ? undefined : null }} />
      <Tabs.Screen name="inspections" options={{ title: "Inspections", tabBarIcon: icon("clipboard-outline"), href: caretaker ? undefined : null }} />
      <Tabs.Screen name="more" options={{ title: "More", tabBarIcon: icon("ellipsis-horizontal") }} />
    </Tabs>
  );
}
