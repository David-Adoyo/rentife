import { Platform } from "react-native";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { api } from "./api";

/**
 * Push notifications for new payments (owners and managers). The server queues one per payment and sends it
 * through Expo's push service (src/lib/jobs/push.ts on the web side). Needs a real Android device and the
 * EAS project id; on the web preview or an emulator without Google services it reports why it can't.
 */
const TOKEN_KEY = "rentife.pushToken";

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

export async function enablePush(): Promise<{ ok: boolean; message: string }> {
  if (Platform.OS === "web") return { ok: false, message: "Notifications work in the Android app, not in a browser." };
  if (!Device.isDevice) return { ok: false, message: "Notifications need a real phone." };
  const projectId = (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)?.projectId;
  if (!projectId) return { ok: false, message: "Notifications aren’t set up in this build yet (missing EAS project id)." };
  await Notifications.setNotificationChannelAsync("payments", { name: "Payments", importance: Notifications.AndroidImportance.HIGH, lightColor: "#4a2052" });
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== "granted") status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== "granted") return { ok: false, message: "Notifications are off for Rentife. Turn them on in your phone’s settings." };
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  await api("push-token", { json: { token, platform: Platform.OS } });
  await AsyncStorage.setItem(TOKEN_KEY, token).catch(() => {});
  return { ok: true, message: "You’ll get a notification for every new payment." };
}

export async function disablePush() {
  const token = await AsyncStorage.getItem(TOKEN_KEY).catch(() => null);
  if (token) { await api("push-token", { method: "DELETE", json: { token } }).catch(() => {}); await AsyncStorage.removeItem(TOKEN_KEY).catch(() => {}); }
}
export const pushEnabled = async () => !!(await AsyncStorage.getItem(TOKEN_KEY).catch(() => null));
