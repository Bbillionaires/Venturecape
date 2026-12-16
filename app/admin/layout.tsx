import type { Metadata } from "next";
import { isDbConfigured } from "@/lib/server/db";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · VentureCape Admin" },
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!isDbConfigured()) {
    return (
      <main className="mx-auto max-w-xl px-4 py-20">
        <h1 className="font-display text-3xl text-white">Admin unavailable</h1>
        <p className="mt-4 text-muted">DATABASE_URL is not configured. See README → Database.</p>
      </main>
    );
  }
  return <>{children}</>;
}
