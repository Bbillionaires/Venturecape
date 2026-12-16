import Link from "next/link";
import { requireAdmin } from "@/lib/server/auth";
import { hasPermission, type Permission } from "@/lib/server/permissions";
import { logoutAction } from "../actions";

const NAV: [string, string, Permission][] = [
  ["/admin", "Dashboard", "applications.read"],
  ["/admin/applications", "Applications", "applications.read"],
  ["/admin/network", "Network", "network.read"],
  ["/admin/relationships", "Relationships", "network.read"],
  ["/admin/agreements", "Agreements", "agreements.draft"],
  ["/admin/formulas", "Formulas", "formula.read"],
  ["/admin/content", "Content", "content.edit"],
  ["/admin/audit", "Audit", "audit.read"],
];

/** Every console page also calls requireAdmin(permission) itself; this guard covers the shell. */
export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  const s = await requireAdmin();
  return (
    <div className="min-h-screen">
      <header className="border-b border-white/10 bg-navy/60">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-4 px-4 py-3">
          <span className="font-display text-lg text-gold">VentureCape Admin</span>
          <nav aria-label="Admin" className="flex flex-wrap gap-3 text-sm">
            {NAV.filter(([, , p]) => hasPermission(s.roles, p)).map(([href, label]) => (
              <Link key={href} href={href} className="text-ink/80 hover:text-gold-light">{label}</Link>
            ))}
          </nav>
          <form action={logoutAction} className="ml-auto flex items-center gap-3 text-sm">
            <span className="text-muted">{s.displayName} · {s.roles.join(", ")}</span>
            <button className="btn-outline !px-3 !py-1">Sign out</button>
          </form>
        </div>
      </header>
      <main id="main-content" className="mx-auto max-w-7xl px-4 py-8">{children}</main>
    </div>
  );
}
