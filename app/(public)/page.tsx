import Link from "next/link";
import { HomepageEntranceGate } from "@/components/entrance/HomepageEntranceGate";
import { Emblem } from "@/components/site/Emblem";
import { CtaBand } from "@/components/site/PageShell";
import { JsonLd } from "@/components/site/JsonLd";
import { CATEGORIES, servicesInCategory } from "@/lib/content/services";
import { organizationJsonLd, pageMetadata } from "@/lib/seo";
import { SITE } from "@/lib/site";

export const metadata = pageMetadata({
  title: "VentureCape — Every Venture Needs a Cape",
  absoluteTitle: true,
  description:
    "Relationship-driven strategic commercial development: opportunity sourcing, authorized introductions and placement of client-approved proposals. Minimum opportunity USD 250,000.",
  path: "/",
});

const STEPS = [
  { t: "Select your country", d: "Tell us where your business is located. It shapes language, currency display and which legal review applies — never governing law." },
  { t: "Share the opportunity", d: "Apply with your business details, the opportunity (minimum USD 250,000) and the relationships you are looking for." },
  { t: "Human review", d: "A person reviews every application, including identity, authority and compliance screening. Regulated activity is handled with extra care." },
  { t: "Personalized schedule", d: "If there is a fit, you receive the master terms and a personalized schedule to review with your own advisers before anything is signed." },
  { t: "Relationships at work", d: "You prepare and approve your proposals. We research prospects, source opportunities and make authorized introductions." },
];

export default function HomePage() {
  return (
    <>
      <HomepageEntranceGate />
      <JsonLd data={organizationJsonLd()} />
      <section className="relative overflow-hidden">
        <div className="starfield opacity-60" aria-hidden="true" />
        <div className="relative mx-auto grid max-w-7xl gap-10 px-4 pb-20 pt-16 sm:pt-24 lg:grid-cols-[1.3fr_1fr] lg:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.25em] text-gold">{SITE.secondarySlogan}</p>
            <h1 className="mt-4 font-display text-5xl leading-[1.05] text-white sm:text-6xl">
              <span className="text-gold-gradient">Every Venture Needs a Cape</span>
            </h1>
            <p className="mt-6 max-w-2xl text-lg text-ink/85">
              Having a great idea doesn&apos;t mean you already have everything it takes to build a great business. Sometimes the
              better question is: <em>who already has the relationships, customers, distribution or infrastructure that could help
              you get there?</em> VentureCape exists to help answer that question.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/find-an-opportunity" className="btn-gold">Find an Opportunity</Link>
              <Link href="/network" className="btn-outline">Join Our Network</Link>
            </div>
            <p className="mt-6 text-sm text-muted">
              A division of {SITE.parent}. Represented by {SITE.representative}, {SITE.representativeTitle}.
            </p>
          </div>
          <div className="hidden justify-center lg:flex">
            <Emblem className="h-72 w-72 drop-shadow-[0_0_60px_rgba(212,175,55,0.35)]" />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12" aria-labelledby="what-we-do">
        <h2 id="what-we-do" className="font-display text-3xl text-white sm:text-4xl">What VentureCape does</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {[
            ["Strategic commercial development", "We look at your business the way a partner would: where growth actually comes from, which relationships matter, and what is missing."],
            ["Opportunity sourcing", "We research prospects, partners, customers and channels that fit what you are building — and what you can realistically deliver."],
            ["Authorized introductions & proposal placement", "With permission on both sides, we introduce you to relevant parties and present proposals that you prepared, verified and approved."],
          ].map(([t, d]) => (
            <div key={t} className="card p-6">
              <h3 className="text-lg font-semibold text-gold-light">{t}</h3>
              <p className="mt-2 text-ink/80">{d}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 max-w-4xl text-sm text-muted">
          What we are not: VentureCape is not a broker-dealer, investment adviser, lender, funding portal, talent agency or law firm,
          and we never guarantee results, funding, deals or counterparties.
        </p>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12" aria-labelledby="participation">
        <div className="card grid gap-8 p-8 lg:grid-cols-2">
          <div>
            <h2 id="participation" className="font-display text-3xl text-white">How we participate</h2>
            <p className="mt-4 text-ink/85">
              We work on opportunities of <strong className="text-gold-light">USD 250,000 or more</strong>. Instead of selling hours, we
              participate in the value we help create — through equity participation and separate perpetual backend revenue and profit
              participation set out in a personalized schedule.
            </p>
            <p className="mt-4 text-ink/85">
              Rates come from a deterministic, published formula based on objective inputs, and every schedule is reviewed by people —
              including legal and compliance review — before it is offered. Regulated services never receive automated figures.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/how-it-works" className="btn-outline">Participation model</Link>
              <Link href="/calculator" className="btn-outline">Try the illustrative calculator</Link>
            </div>
          </div>
          <ol className="space-y-4">
            {STEPS.map((s, i) => (
              <li key={s.t} className="flex gap-4">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-gold/50 font-semibold text-gold-light">{i + 1}</span>
                <div>
                  <h3 className="font-semibold text-white">{s.t}</h3>
                  <p className="text-sm text-ink/75">{s.d}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12" aria-labelledby="services">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="services" className="font-display text-3xl text-white sm:text-4xl">Services</h2>
          <Link href="/services" className="text-gold-light underline">View all services</Link>
        </div>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
          {CATEGORIES.map((c) => (
            <Link key={c.slug} href={`/services/category/${c.slug}`} className="card block p-5 transition hover:border-gold/60">
              <h3 className="font-semibold text-gold-light">{c.name}</h3>
              <p className="mt-2 text-sm text-ink/75">{c.shortDescription}</p>
              <p className="mt-3 text-xs text-muted">{servicesInCategory(c.slug).length} services</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12" aria-labelledby="philosophy">
        <div className="grid gap-8 lg:grid-cols-2 lg:items-center">
          <div>
            <h2 id="philosophy" className="font-display text-3xl text-white">Founder philosophy</h2>
            <blockquote className="mt-4 border-l-2 border-gold pl-4 text-lg italic text-gold-light/90">
              Ownership, relationships and mutual benefit. The right introduction to the right party, at the right time, can be worth
              more than another year of doing everything alone.
            </blockquote>
            <Link href="/founder-philosophy" className="mt-6 inline-block text-gold-light underline">Read the philosophy</Link>
          </div>
          <div className="card p-6">
            <h3 className="font-semibold text-white">Educational resources</h3>
            <p className="mt-2 text-ink/80">
              Long-form guides on partnerships, licensing, capital readiness, distribution and more — written entrepreneur to
              entrepreneur.
            </p>
            <Link href="/resources" className="mt-4 inline-block text-gold-light underline">Browse resources</Link>
          </div>
        </div>
      </section>
      <CtaBand />
    </>
  );
}
