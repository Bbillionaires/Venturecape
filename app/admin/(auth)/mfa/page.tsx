import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/server/auth";
import { Flash } from "@/components/admin/ui";
import { verifyMfaAction } from "../../actions";

export const metadata = { title: "Verify" };

export default async function MfaPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const s = await getAdminSession();
  if (!s) redirect("/admin/login");
  if (!s.mfaEnabled) redirect("/admin/mfa/setup");
  if (s.mfaPassed) redirect("/admin");
  const { error } = await searchParams;
  return (
    <div className="mx-auto max-w-sm py-10">
      <h1 className="font-display text-3xl text-white">Two-step verification</h1>
      <p className="mt-2 text-sm text-muted">Enter the 6-digit code from your authenticator app.</p>
      <div className="mt-6"><Flash error={error} /></div>
      <form action={verifyMfaAction} className="space-y-4">
        <label htmlFor="code" className="field-label">Code</label>
        <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" required className="field-input" />
        <button className="btn-gold w-full">Verify</button>
      </form>
    </div>
  );
}
