import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/server/auth";
import { Flash } from "@/components/admin/ui";
import { loginAction } from "../../actions";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const s = await getAdminSession();
  if (s?.mfaPassed) redirect("/admin");
  const { error, ok } = await searchParams;
  return (
    <div className="mx-auto max-w-sm py-10">
      <h1 className="font-display text-3xl text-white">Sign in</h1>
      <p className="mt-2 text-sm text-muted">Authorized personnel only. All activity is audited.</p>
      <div className="mt-6"><Flash error={error} ok={ok} /></div>
      <form action={loginAction} className="space-y-4">
        <div>
          <label htmlFor="email" className="field-label">Email</label>
          <input id="email" name="email" type="email" autoComplete="username" required className="field-input" />
        </div>
        <div>
          <label htmlFor="password" className="field-label">Password</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required minLength={14} className="field-input" />
        </div>
        <button className="btn-gold w-full">Continue</button>
      </form>
    </div>
  );
}
