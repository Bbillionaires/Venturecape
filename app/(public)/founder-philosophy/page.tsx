import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { CtaBand, PageHero, Section } from "@/components/site/PageShell";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Founder Philosophy — Ownership, Relationships, Mutual Benefit",
  description: "The principles behind VentureCape: ownership-minded growth, relationship capital, mutual benefit and doing the work entrepreneur to entrepreneur.",
  path: "/founder-philosophy",
});

const PRINCIPLES = [
  ["Ownership over transactions", "We would rather share in the value we help build than bill for activity. When our participation depends on your growth, our incentives point the same way yours do."],
  ["Relationships are infrastructure", "A business is not only its product. It is the customers, distributors, suppliers, licensees and partners connected to it. Building those connections deliberately is strategy, not networking for its own sake."],
  ["Ask the better question", "Instead of “how do I build everything myself?”, ask “who already has what I need, and what would make working together worthwhile for them?”"],
  ["Mutual benefit or nothing", "An introduction only works when both sides win. We do not push proposals that don't make sense for the party receiving them."],
  ["Honesty about limits", "We don't promise funding, deals, rankings or outcomes. We say what we can do, what we can't, and when you need a licensed professional instead of us."],
  ["Opportunity has no borders", "Good partners can be anywhere. Where a business is located informs how we work — language, currency, legal review — not whether it deserves a seat at the table."],
];

export default function PhilosophyPage() {
  return (
    <>
      <Section className="pb-0 pt-8"><Breadcrumbs items={[{ name: "Founder philosophy", href: "/founder-philosophy" }]} /></Section>
      <PageHero eyebrow="Founder philosophy" title="Every venture needs a cape">
        <p>The principles that shape how VentureCape, represented by De&apos;Aris Henry, Network Capitalist, approaches every opportunity.</p>
      </PageHero>
      <Section>
        <div className="grid gap-5 md:grid-cols-2">
          {PRINCIPLES.map(([t, d]) => (
            <article key={t} className="card p-6">
              <h2 className="font-display text-xl text-gold-light">{t}</h2>
              <p className="mt-2 text-ink/85">{d}</p>
            </article>
          ))}
        </div>
      </Section>
      <Section>
        <div className="prose-vc max-w-3xl">
          <h2>A simple test we apply</h2>
          <p>Before we take on an opportunity, we ask three questions. Is there a real business here, with something valuable to offer
          a counterparty? Can relationships — rather than more spending — meaningfully change its trajectory? And is there a fair way
          for everyone involved, including VentureCape, to benefit if it works?</p>
          <p>If the answer to any of these is no, the most useful thing we can do is say so early.</p>
        </div>
      </Section>
      <CtaBand />
    </>
  );
}
