import Link from "next/link";
import { Emblem } from "./Emblem";
import { ReplayIntroButton } from "./CountryChip";
import { CATEGORIES } from "@/lib/content/services";
import { DISCLAIMER, SITE } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-white/10 bg-navy/40">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 md:grid-cols-4">
        <div>
          <div className="flex items-center gap-2">
            <Emblem className="h-8 w-8" />
            <span className="font-display text-lg text-gold-light">VentureCape</span>
          </div>
          <p className="mt-3 text-sm text-muted">{SITE.slogan}. {SITE.secondarySlogan}.</p>
          <p className="mt-3 text-sm text-muted">
            A division of {SITE.parent}. Represented by {SITE.representative}, {SITE.representativeTitle}.
          </p>
        </div>
        <nav aria-label="Services">
          <h2 className="text-sm font-semibold text-white">Services</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            {CATEGORIES.map((c) => (
              <li key={c.slug}>
                <Link href={`/services/category/${c.slug}`} className="hover:text-gold-light">
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Company">
          <h2 className="text-sm font-semibold text-white">Company</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li><Link href="/about" className="hover:text-gold-light">About</Link></li>
            <li><Link href="/founder-philosophy" className="hover:text-gold-light">Founder philosophy</Link></li>
            <li><Link href="/how-it-works" className="hover:text-gold-light">Participation model</Link></li>
            <li><Link href="/resources" className="hover:text-gold-light">Educational resources</Link></li>
            <li><Link href="/contact" className="hover:text-gold-light">Contact</Link></li>
          </ul>
        </nav>
        <nav aria-label="Get started and legal">
          <h2 className="text-sm font-semibold text-white">Get started</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li><Link href="/find-an-opportunity" className="hover:text-gold-light">Find an Opportunity</Link></li>
            <li><Link href="/network" className="hover:text-gold-light">Join Our Network</Link></li>
            <li><Link href="/apply" className="hover:text-gold-light">Apply</Link></li>
            <li><Link href="/calculator" className="hover:text-gold-light">Participation calculator</Link></li>
            <li><Link href="/terms" className="hover:text-gold-light">Master terms (draft)</Link></li>
            <li><Link href="/privacy" className="hover:text-gold-light">Privacy</Link></li>
            <li><ReplayIntroButton /></li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-white/5">
        <p className="mx-auto max-w-7xl px-4 py-6 text-xs leading-relaxed text-muted">
          {DISCLAIMER} © {new Date().getFullYear()} {SITE.parent}. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
