import Link from "next/link";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { CtaBand, PageHero, Section } from "@/components/site/PageShell";
import { pageMetadata } from "@/lib/seo";
import { DISCLAIMER, SITE } from "@/lib/site";

export const metadata = pageMetadata({
  title: "About VentureCape",
  description: "VentureCape, a division of One United Enterprise LLC, provides relationship-driven strategic commercial development, opportunity sourcing and authorized introductions.",
  path: "/about",
});

export default function AboutPage() {
  return (
    <>
      <Section className="pb-0 pt-8"><Breadcrumbs items={[{ name: "About", href: "/about" }]} /></Section>
      <PageHero eyebrow="About" title="A relationship-driven commercial development firm">
        <p>VentureCape is a division of {SITE.parent}, represented by {SITE.representative}, {SITE.representativeTitle}.</p>
      </PageHero>
      <Section>
        <div className="prose-vc max-w-3xl">
          <p>Most businesses don&apos;t stall because the founder lacks effort. They stall because the next stage of growth depends on
          something the business doesn&apos;t have yet: a customer relationship, a distribution channel, a licensing partner, an
          operational capability, or simply the right conversation with the right party.</p>
          <p>VentureCape focuses on that gap. We help founders and established businesses grow through relationships, customers,
          distribution, intellectual property, operational resources and strategic partnerships.</p>
          <h2>What we actually do</h2>
          <ul>
            <li><strong>Strategic commercial development</strong> — understanding where growth can realistically come from and what stands in the way.</li>
            <li><strong>Opportunity sourcing</strong> — researching prospects, partners, buyers and channels that fit your business.</li>
            <li><strong>Authorized introductions</strong> — introductions made only with appropriate permission from the parties involved.</li>
            <li><strong>Proposal placement</strong> — presenting proposals that <em>you</em> prepared, verified and approved. We do not bind you, and we do not receive funds on your behalf.</li>
          </ul>
          <h2>How we work with you</h2>
          <p>Our model is participation, not hourly billing. For opportunities of USD 250,000 or more, VentureCape participates through a
          personalized schedule that may include equity participation and separate perpetual backend revenue and profit participation.
          The model is explained in detail on our <Link href="/how-it-works">participation model</Link> page.</p>
          <h2>What we are not</h2>
          <p>{DISCLAIMER}</p>
          <p>Some services touch regulated activity — securities, lending, talent representation, debt recovery, cross-border trade,
          government procurement and digital assets. For those, our role is limited to readiness, education and lawful introductions
          after compliance review, and you should work with appropriately licensed professionals.</p>
        </div>
      </Section>
      <CtaBand />
    </>
  );
}
