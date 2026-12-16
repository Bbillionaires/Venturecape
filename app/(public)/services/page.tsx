import Link from "next/link";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { CtaBand, PageHero, Section } from "@/components/site/PageShell";
import { CATEGORIES, servicesInCategory, isRegulated } from "@/lib/content/services";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Services — Strategic Commercial Development",
  description: "Explore VentureCape services across business growth, capital readiness, IP and assets, entertainment, and corporate and global development.",
  path: "/services",
});

export default function ServicesPage() {
  return (
    <>
      <Section className="pb-0 pt-8"><Breadcrumbs items={[{ name: "Services", href: "/services" }]} /></Section>
      <PageHero eyebrow="Services" title="Where relationships can move your business">
        <p>Every service is subject to capability and compliance review for your specific situation. Services marked
        <span className="mx-1 rounded bg-amber-400/15 px-1.5 py-0.5 text-xs text-amber-200">regulated</span>
        involve activity regulated in many jurisdictions; our role there is limited to readiness, education and lawful,
        authorized introductions.</p>
      </PageHero>
      {CATEGORIES.map((c) => (
        <Section key={c.slug}>
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="font-display text-2xl text-white">{c.name}</h2>
            <Link href={`/services/category/${c.slug}`} className="text-sm text-gold-light underline">Category guide</Link>
          </div>
          <p className="mt-1 text-muted">{c.shortDescription}</p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {servicesInCategory(c.slug).map((s) => (
              <li key={s.slug}>
                <Link href={`/services/${s.slug}`} className="card flex items-center justify-between gap-2 p-4 hover:border-gold/60">
                  <span className="text-ink">{s.name}</span>
                  {isRegulated(s) && <span className="rounded bg-amber-400/15 px-1.5 py-0.5 text-xs text-amber-200">regulated</span>}
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      ))}
      <CtaBand />
    </>
  );
}
