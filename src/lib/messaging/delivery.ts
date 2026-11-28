import "server-only";
import { createHmac } from "node:crypto";
/** Path key for the Africa's Talking delivery-report URL: /api/hooks/sms/<key>. */
export const deliveryKey = () => createHmac("sha256", process.env.JOBS_SECRET ?? "").update("at-delivery").digest("base64url").slice(0, 24);
