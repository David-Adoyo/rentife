/**
 * Admin invite tool: prints a one-time link (24 hours) that lets a staff member set a password and connect an
 * authenticator app for the Rentife admin console (/admin).
 *
 *   ADMIN_TOOL_DATABASE_URL=postgres://... npx tsx scripts/admin-invite.mts you@example.com
 *   ADMIN_TOOL_DATABASE_URL=postgres://... npx tsx scripts/admin-invite.mts new.person@example.com --create "Their Name"
 *
 * Use it for a new admin (--create), or for an existing admin who never finished set-up or lost their phone.
 * For an admin who only forgot their password, "Forgot password?" on the sign-in page is enough.
 *
 * It needs the database owner connection (the Supabase "postgres" connection string, as ADMIN_TOOL_DATABASE_URL or
 * DATABASE_URL): the app's own admin login can't create invites (db/038). Earlier unused invites for the same admin
 * stop working. The link is printed only to whoever runs this; only its hash is stored. Every use is in the audit log.
 * An invite for an admin who already has an authenticator replaces their password and authenticator once used.
 */
import { createHash, randomBytes } from "node:crypto";
import postgres from "postgres";

const args = process.argv.slice(2);
const email = (args.find((a) => !a.startsWith("--")) ?? "").trim().toLowerCase();
const ci = args.indexOf("--create");
const createName = ci >= 0 ? (args[ci + 1] ?? "").trim() : null;
const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://rentife.co.ke").replace(/\/$/, "");
const url = process.env.ADMIN_TOOL_DATABASE_URL ?? process.env.DATABASE_URL;

function fail(msg: string): never { console.error(`\n  ${msg}\n`); process.exit(1); }
if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail("Usage: npx tsx scripts/admin-invite.mts <email> [--create \"Full name\"]");
if (ci >= 0 && createName!.length < 2) fail("--create needs the person's name, e.g. --create \"Jane Wanjiku\"");
if (!url) fail("Set ADMIN_TOOL_DATABASE_URL (or DATABASE_URL) to the database owner connection string.");

const token = randomBytes(32).toString("base64url");
const hash = createHash("sha256").update(token).digest("hex");
const sql = postgres(url, { ssl: "require", prepare: false, max: 1, connect_timeout: 15 });

try {
  const result = await sql.begin(async (tx) => {
    let [admin] = await tx<{ id: string; name: string; totp_enabled: boolean }[]>`select id, name, totp_enabled from rentife.admins where email = ${email}`;
    if (!admin) {
      if (createName == null) {
        const all = await tx<{ email: string }[]>`select email from rentife.admins order by email`;
        throw new Error(`No admin with email ${email}. Existing admins: ${all.map((a) => a.email).join(", ") || "none"}. Add --create "Full name" to add one.`);
      }
      [admin] = await tx`insert into rentife.admins (email, name) values (${email}, ${createName}) returning id, name, totp_enabled`;
    } else if (createName != null) throw new Error(`${email} is already an admin; leave out --create.`);
    const revoked = await tx`update rentife.admin_invites set expires_at = now() where admin_id = ${admin.id} and used_at is null and expires_at > now() returning 1`;
    await tx`insert into rentife.admin_invites (token_hash, admin_id, expires_at, purpose) values (${hash}, ${admin.id}, now() + interval '24 hours', 'invite')`;
    await tx`insert into rentife.audit_log (admin_id, action, entity, entity_id, details)
             values (null, 'admin_invite_created', 'admin', ${admin.id}, ${tx.json({ by: "scripts/admin-invite.mts", created: createName != null, revoked: revoked.length, replaces_authenticator: admin.totp_enabled })})`;
    return { admin, created: createName != null, revoked: revoked.length };
  });
  console.log(`\n  ${result.created ? "Created admin" : "Invite for"} ${email}${result.admin.name ? ` (${result.admin.name})` : ""}.`);
  if (result.revoked) console.log(`  ${result.revoked} earlier unused invite${result.revoked === 1 ? "" : "s"} no longer work${result.revoked === 1 ? "s" : ""}.`);
  if (result.admin.totp_enabled) console.log("  Note: this admin has an authenticator. Using this link sets a new password AND a new authenticator.");
  console.log(`\n  ${site}/admin/invite/${token}\n\n  Works once, for 24 hours. Send it to them privately; anyone with it can set up this account.\n`);
} catch (e) {
  fail((e as Error).message);
} finally {
  await sql.end({ timeout: 2 });
}
