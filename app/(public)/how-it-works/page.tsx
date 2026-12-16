import Link from "next/link";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { CtaBand, PageHero, Section } from "@/components/site/PageShell";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Participation Model, Minimum Opportunity and Process",
  description: "How VentureCape participates: USD 250,000 minimum opportunity, equity participation and perpetual backend revenue and profit participation, with human review.",
  path: "/how-it-works",
});

export default function HowItWorksPage() {
  return (
    <>
      <Section className="pb-0 pt-8"><Breadcrumbs items={[{ name: "Participation model", href: "/how-it-works" }]} /></Section>
      <PageHero eyebrow="Participation model" title="How VentureCape participates">
        <p>A transparent, formula-based model — always reviewed by people before anything is offered.</p>
      </PageHero>
      <Section>
        <div className="prose-vc max-w-3xl">
          <h2>Minimum opportunity</h2>
          <p>We work on opportunities of <strong>USD 250,000 or more</strong>. Amounts in other currencies are converted using a verified
          exchange-rate source with a recorded rate and timestamp; if no verified rate is available, we ask for figures in USD.</p>
          <h2>What the personalized schedule covers</h2>
          <ul>
            <li><strong>Equity participation</strong> — between 5% and 50%, with an eligible upfront portion between 15% and 50%. Any equity requires separate corporate approvals and issuance documents.</li>
            <li><strong>Perpetual backend participation</strong> — a revenue share and a separate profit share in a fixed 1:3 ratio. The combined rate is at most 50% (revenue share at most 12.5%, profit share at most 37.5%).</li>
            <li><strong>Other schedules</strong> — role and jurisdiction, covered assets and payment mechanics, tailored to the engagement.</li>
          </ul>
          <h2>How rates are set</h2>
          <p>Rates come from a deterministic formula that weighs gross annual revenue (60%) and the amount of the opportunity (40%).
          Earlier-stage businesses and smaller opportunities receive higher participation rates; larger, more established businesses
          receive lower ones. You can explore an illustration in the <Link href="/calculator">calculator</Link>.</p>
          <p>A few things are deliberately <em>not</em> in your hands or ours to change on the fly: clients cannot edit percentages, and the
          formula is versioned and changed only by the owner. A reduced backend floor may apply to businesses with verified annual net
          profit of USD 500,000 or more, but only once that option has been approved and the profit verified by us — never on a
          self-declared checkbox.</p>
          <h2>Important: what a rate is and isn&apos;t</h2>
          <p>The revenue rate applies to defined gross revenue and the profit rate to defined net profit. Because they apply to different
          bases, the sum of the rates is <strong>not</strong> a cap on cash paid relative to profit. Payment order, overlap with royalties
          and other mechanics are finalised only with legal and accounting review.</p>
          <h2>The process</h2>
          <ol>
            <li>Confirm your business country and <Link href="/apply">apply</Link> with your business and opportunity details.</li>
            <li>We review identity, authority, fit and compliance. Regulated services get additional review and no automated figures.</li>
            <li>If there&apos;s a fit, we issue the master terms and your personalized schedule. Review them with your own advisers.</li>
            <li>You sign electronically; VentureCape countersigns. Nothing becomes active until both signatures and any required corporate approvals are in place.</li>
            <li>You send proposals by email with your reference ID. Nothing is shared with any third party until you approve it.</li>
          </ol>
          <p>We never guarantee results, funding or counterparties. Nothing here is legal, tax, investment or accounting advice.</p>
        </div>
      </Section>
      <CtaBand />
    </>
  );
}
