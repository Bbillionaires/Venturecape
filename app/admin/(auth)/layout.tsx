export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <header className="border-b border-white/10 bg-navy/60">
        <div className="mx-auto max-w-7xl px-4 py-3"><span className="font-display text-lg text-gold">VentureCape Admin</span></div>
      </header>
      <main id="main-content" className="mx-auto max-w-7xl px-4 py-8">{children}</main>
    </div>
  );
}
