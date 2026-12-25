import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

/** Default social sharing image (1200×630) in Rentife's brand colours. */
export const alt = "Rentife: property management and rent collection in Kenya";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const runtime = "nodejs";

export default async function OpengraphImage() {
  const logo = await readFile(join(process.cwd(), "public/brand/rentife-wordmark-white.png"));
  const src = `data:image/png;base64,${logo.toString("base64")}`;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "72px 80px", background: "#35183d", color: "#ffffff", fontFamily: "sans-serif" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} width={327} height={81} alt="" />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.05, letterSpacing: -1.5 }}>Rent that reconciles itself.</div>
          <div style={{ marginTop: 28, fontSize: 34, color: "#e7b3cb", lineHeight: 1.3 }}>Property management and M-Pesa rent collection for Kenyan landlords, agents and diaspora owners</div>
        </div>
        <div style={{ display: "flex", fontSize: 26, color: "rgba(255,255,255,0.8)" }}>rentife.co.ke</div>
      </div>
    ),
    size,
  );
}
