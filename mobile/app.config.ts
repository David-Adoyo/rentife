import type { ExpoConfig } from "expo/config";

/**
 * Rentife for Android (landlords and caretakers). Android first (masterplan §20: no iOS build in v1).
 * Public values only: the Supabase URL and anon key are designed to be public (RLS protects the data);
 * every secret stays on the server behind /api/mobile.
 */
const config: ExpoConfig = {
  name: "Rentife",
  slug: "rentife",
  scheme: "rentife",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "light",
  backgroundColor: "#f5f1f0",
  android: {
    package: "ke.co.rentife.app",
    versionCode: 1,
    adaptiveIcon: { foregroundImage: "./assets/android-icon-foreground.png", backgroundColor: "#4a2052" },
    permissions: ["CAMERA", "POST_NOTIFICATIONS"],
    blockedPermissions: ["android.permission.RECORD_AUDIO", "android.permission.READ_MEDIA_VIDEO", "android.permission.READ_MEDIA_AUDIO"],
    predictiveBackGestureEnabled: false,
  },
  web: { favicon: "./assets/favicon.png", bundler: "metro", output: "single" },
  plugins: [
    "expo-router",
    "expo-font",
    ["expo-splash-screen", { image: "./assets/splash-icon.png", imageWidth: 160, backgroundColor: "#4a2052" }],
    ["expo-image-picker", { cameraPermission: "Rentife uses the camera to photograph meters and repairs.", photosPermission: false, microphonePermission: false }],
    ["expo-notifications", { color: "#4a2052", defaultChannel: "payments" }],
  ],
  experiments: { typedRoutes: false },
  extra: {
    // Switch to https://rentife.co.ke once that domain points at the Vercel deployment.
    apiUrl: process.env.EXPO_PUBLIC_API_URL ?? "https://rentife.vercel.app",
    // EAS project id (needed for Expo push tokens): set EAS_PROJECT_ID after `eas init` on your Expo account.
    eas: process.env.EAS_PROJECT_ID ? { projectId: process.env.EAS_PROJECT_ID } : undefined,
  },
};
export default config;
