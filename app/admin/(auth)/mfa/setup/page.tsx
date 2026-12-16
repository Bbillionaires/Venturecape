import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/server/auth";
import { q1 } from "@/lib/server/db";
import { decrypt } from "@/lib/server/crypto";
import { Flash } from "@/components/admin/ui";
import { startMfaSetupAction, verifyMfaAction } from "../../../actions";

export const metadata = { title: "Set up MFA" };

export default async function MfaSetupPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const s = await getAdminSession();
  if (!s) redirect("/admin/login");
  if (s.mfaEnabled) redirect("/admin/mfa");
  const { error } = await searchParams;
  const row = await q1<{ totp_secret_enc: string | null }>("select totp_secret_enc from admin_users where id = $1", [s.adminId]);
  const secret = row?.totp_secret_enc ? decrypt(row.totp_secret_enc) : null;
  const uri = secret ? `otpauth://totp/VentureCape:${encodeURIComponent(s.email)}?secret=${secret}&issuer=VentureCape&algorithm=SHA1&digits=6&period=30` : null;
  return (
    <div className="mx-auto max-w-lg py-10">
      <h1 className="font-display text-3xl text-white">Set up two-step verification</h1>
      <p className="mt-2 text-sm text-muted">Multi-factor authentication is mandatory for every admin account.</p>
      <div className="mt-6"><Flash error={error} /></div>
      {!secret ? (
        <form action={startMfaSetupAction}><button className="btn-gold">Generate secret</button></form>
      ) : (
        <>
          <ol className="list-decimal space-y-2 pl-5 text-sm text-ink/90">
            <li>Add a new account in your authenticator app using this setup key (time-based, 6 digits, 30 seconds):</li>
          </ol>
          <p className="mt-3 select-all break-all rounded-lg bg-black/40 p-3 font-mono text-gold-light" data-testid="totp-secret">{secret}</p>
          <details className="mt-2 text-xs text-muted"><summary>Setup URI</summary><p className="select-all break-all font-mono">{uri}</p></details>
          <form action={verifyMfaAction} className="mt-6 space-y-3">
            <label htmlFor="code" className="field-label">Enter the current code to confirm</label>
            <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" required className="field-input" />
            <button className="btn-gold">Enable MFA</button>
          </form>
        </>
      )}
    </div>
  );
}
