import Link from "next/link";
import { Emblem } from "./Emblem";
import { CountryChip } from "./CountryChip";
import { NAV } from "@/lib/site";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/5 bg-space/80 backdrop-blur">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 btn-gold">
        Skip to content
      </a>
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3">
        <Link href="/" className="flex items-center gap-2" aria-label="VentureCape home">
          <Emblem className="h-9 w-9" />
          <span className="font-display text-xl tracking-wide text-gold-light">VentureCape</span>
        </Link>
        <nav aria-label="Primary" className="ml-6 hidden lg:block">
          <ul className="flex items-center gap-5 text-sm text-ink/85">
            {NAV.map((n) => (
              <li key={n.href}>
                <Link href={n.href} className="hover:text-gold-light">
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <CountryChip />
          <Link href="/find-an-opportunity" className="btn-gold hidden !py-2 text-sm md:inline-flex">
            Find an Opportunity
          </Link>
          <details className="relative lg:hidden">
            <summary className="cursor-pointer list-none rounded-md border border-white/15 px-3 py-2 text-sm" aria-label="Open menu">
              Menu
            </summary>
            <nav aria-label="Mobile" className="absolute right-0 mt-2 w-60 rounded-xl border border-gold/30 bg-navy p-3 shadow-xl">
              <ul className="flex flex-col gap-1">
                {NAV.map((n) => (
                  <li key={n.href}>
                    <Link href={n.href} className="block rounded px-3 py-2 hover:bg-white/5">
                      {n.label}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link href="/find-an-opportunity" className="block rounded px-3 py-2 text-gold-light hover:bg-white/5">
                    Find an Opportunity
                  </Link>
                </li>
                <li>
                  <Link href="/network" className="block rounded px-3 py-2 text-gold-light hover:bg-white/5">
                    Join Our Network
                  </Link>
                </li>
              </ul>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
