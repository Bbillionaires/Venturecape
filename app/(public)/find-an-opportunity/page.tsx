import Link from "next/link";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { PageHero, Section } from "@/components/site/PageShell";
import { CATEGORIES, servicesInCategory } from "@/lib/content/services";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Find an Opportunity",
  description: "Start with VentureCape: check fit, explore services, run an illustration and apply. Minimum opportunity USD 250,000; every application is reviewed by a person.",
  path: "/find-an-opportunity",
});

export default function FindPage() {
  return (
    <>
      <Section className="pb-0 pt-8"><Breadcrumbs items={[{ name: "Find an Opportunity", href: "/find-an-opportunity" }]} /></Section>
      <PageHero eyebrow="Find an Opportunity" title="Let's find the relationships your business needs">
        <p>Three quick checks before you apply.</p>
      </PageHero>
      <Section>
        <ol className="grid gap-5 md:grid-cols-3">
          <li className="card p-6">
            <h2 className="font-semibold text-gold-light">1. Is it big enough?</h2>
            <p className="mt-2 text-ink/80">The opportunity should be worth at least USD 250,000 — a contract, a partnership, a licensing program, an expansion.</p>
          </li>
          <li className="card p-6">
            <h2 className="font-semibold text-gold-light">2. Can relationships move it?</h2>
            <p className="mt-2 text-ink/80">We are most useful when the missing piece is a customer, distributor, partner or capability someone else already has.</p>
          </li>
          <li className="card p-6">
            <h2 className="font-semibold text-gold-light">3. Are you authorized?</h2>
            <p className="mt-2 text-ink/80">You must have authority to act for the business, and you remain responsible for your proposals and disclosures.</p>
          </li>
        </ol>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/apply" className="btn-gold">Start your application</Link>
          <Link href="/calculator" className="btn-outline">See an illustration first</Link>
        </div>
      </Section>
      <Section>
        <h2 className="font-display text-2xl text-white">Not sure which service fits?</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {CATEGORIES.map((c) => (
            <div key={c.slug} className="card p-5">
              <h3 className="font-semibold text-white"><Link href={`/services/category/${c.slug}`} className="hover:text-gold-light">{c.name}</Link></h3>
              <p className="mt-1 text-sm text-muted">{servicesInCategory(c.slug).slice(0, 4).map((s) => s.name).join(" · ")}…</p>
            </div>
          ))}
        </div>
      </Section>
    </>
  );
}
