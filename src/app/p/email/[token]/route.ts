import { verifyEmailOff } from "@/lib/portal/link";
import { withJobsDb } from "@/lib/db/short";

export const dynamic = "force-dynamic";

/**
 * "Stop these emails" from a tenant email, without signing in. Opening the link only asks (mail scanners open links);
 * the button, or the mail app's own one-click unsubscribe, does it.
 */
const page = (title: string, text: string, form = "", status = 200) => new Response(
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title} | Rentife</title></head>
<body style="margin:0;background:#f7f5f3;font-family:Helvetica,Arial,sans-serif;color:#1a1219"><main style="max-width:480px;margin:0 auto;padding:56px 20px"><h1 style="font-size:26px;font-weight:500;margin:0">${title}</h1><p style="font-size:17px;line-height:1.6;color:#4a3f48">${text}</p>${form}</main></body></html>`,
  { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
const bad = () => page("This link doesn’t work", "Open your rent account and change it under My details, or ask your landlord.", "", 404);

export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  if (!verifyEmailOff((await params).token)) return bad();
  return page("Stop emails about your rent?", "You’ll stop getting receipts, bills, reminders and notices by email. Your rent account keeps them all, and you can turn emails back on there under My details.<br><br>Kiswahili: Utaacha kupokea risiti, bili, vikumbusho na matangazo kwa barua pepe.",
    `<form method="post"><button style="background:#35183d;color:#fff;border:0;border-radius:8px;padding:14px 24px;font-size:16px;font-weight:600;cursor:pointer">Stop these emails / Acha</button></form>`);
}

export async function POST(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const id = verifyEmailOff((await params).token);
  if (!id) return bad();
  await withJobsDb((sql) => sql`select public.portal_set_email_updates(${id}, false)`);
  return page("Emails are off", "You won’t get any more emails about your rent. To turn them back on, open your rent account and go to My details.<br><br>Kiswahili: Hutapokea tena barua pepe kuhusu kodi yako.");
}
