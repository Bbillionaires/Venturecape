import { notFound } from "next/navigation";
import { ownerSetupOpen } from "@/lib/server/admin-users";
import { Flash } from "@/components/admin/ui";
import { setupOwnerAction } from "../../actions";

export const metadata = { title: "Create owner account" };

/** One-time page: exists only while no admin account exists and a SETUP_TOKEN is configured. */
export default async function SetupPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (!(await ownerSetupOpen())) notFound();
  const { error } = await searchParams;
  return (
    <div className="mx-auto max-w-sm py-10">
      <h1 className="font-display text-3xl text-white">Create the owner account</h1>
      <p className="mt-2 text-sm text-muted">
        This page works once. After the owner account exists it is closed permanently; further staff are added from the
        admin console. You will set up two-step verification right after signing in.
      </p>
      <div className="mt-6"><Flash error={error} /></div>
      <form action={setupOwnerAction} className="space-y-4">
        <div>
          <label htmlFor="token" className="field-label">Setup code</label>
          <input id="token" name="token" type="password" autoComplete="off" required className="field-input" />
          <p className="mt-1 text-xs text-muted">Vercel → project → Settings → Environment Variables → SETUP_TOKEN.</p>
        </div>
        <div>
          <label htmlFor="displayName" className="field-label">Your name</label>
          <input id="displayName" name="displayName" autoComplete="name" required className="field-input" />
        </div>
        <div>
          <label htmlFor="email" className="field-label">Email</label>
          <input id="email" name="email" type="email" autoComplete="username" required className="field-input" />
        </div>
        <div>
          <label htmlFor="password" className="field-label">Password (14+ characters)</label>
          <input id="password" name="password" type="password" autoComplete="new-password" required minLength={14} className="field-input" />
        </div>
        <div>
          <label htmlFor="confirm" className="field-label">Confirm password</label>
          <input id="confirm" name="confirm" type="password" autoComplete="new-password" required minLength={14} className="field-input" />
        </div>
        <button className="btn-gold w-full">Create owner account</button>
      </form>
    </div>
  );
}
