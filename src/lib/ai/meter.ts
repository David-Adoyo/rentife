import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";

/** Meter photo → {value, confidence} with Claude vision (masterplan §7.8). Off unless ANTHROPIC_API_KEY is set. */
export const meterAiEnabled = () => !!process.env.ANTHROPIC_API_KEY && process.env.AI_METER_READING !== "off";
const Reading = z.object({
  value: z.number().nullable().describe("The meter reading as printed on the register/odometer, ignoring red decimal dials unless clearly part of the reading; null if unreadable"),
  confidence: z.number().min(0).max(1).describe("How sure you are that value is exactly right"),
  note: z.string().describe("Short reason if unsure, e.g. glare, digits rolling, not a meter"),
});

export async function readMeter(image: Buffer, mediaType: "image/jpeg" | "image/png" | "image/webp", kind: "water" | "electricity") {
  const client = new Anthropic();
  const res = await client.beta.messages.parse({
    model: "claude-opus-5-5",
    max_tokens: 1024,
    output_config: { effort: "low", format: betaZodOutputFormat(Reading) },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: `You read ${kind} meters in Kenyan rental buildings from photos taken by caretakers. Report only digits you can see; never guess. ` +
      "Water meters: read the black whole-cubic-metre digits. Electricity (kWh) meters: read the main register. If the photo is not a meter or is unreadable, value is null.",
    messages: [{ role: "user", content: [
      { type: "image", source: { type: "base64", media_type: mediaType, data: image.toString("base64") } },
      { type: "text", text: "What is the reading?" },
    ] }],
  });
  if (res.stop_reason === "refusal" || !res.parsed_output) return { value: null, confidence: 0, note: "Couldn’t read the photo" };
  return res.parsed_output;
}
