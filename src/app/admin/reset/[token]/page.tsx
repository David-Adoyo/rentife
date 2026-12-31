import Link from "next/link";
import { resetLinkInfo } from "../../actions";
import { AuthCard } from "@/components/admin/AuthCard";
import { InviteFlow } from "../../invite/[token]/InviteFlow";
import { ResetForm } from "./ResetForm";

export const dynamic = "force-dynamic";

/** Reset link from "Forgot password". Keeps the authenticator; an account that never connected one does the full set-up. */
export default async function Reset({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const link = await resetLinkInfo(token);
  if (!link) {
    return (
      <AuthCard title="This link has expired" text="Reset links work once and last 1 hour. Ask for a new one.">
        <Link href="/admin/login/forgot" className="btn btn-outline w-full">Send a new link</Link>
      </AuthCard>
    );
  }
  return link.hasAuthenticator ? <ResetForm token={token} email={link.email} /> : <InviteFlow token={token} email={link.email} />;
}
