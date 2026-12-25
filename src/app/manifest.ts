import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Rentife",
    short_name: "Rentife",
    description: "Rent that reconciles itself.",
    start_url: "/",
    display: "standalone",
    background_color: "#f5f1f0",
    theme_color: "#4a2052",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
