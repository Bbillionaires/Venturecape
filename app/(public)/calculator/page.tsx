import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { PageHero, Section } from "@/components/site/PageShell";
import { Calculator } from "@/components/forms/Calculator";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Participation Calculator (Illustration)",
  description: "See an illustration of VentureCape's equity and backend participation formula. Server-side, versioned, and never a quote; regulated services require review.",
  path: "/calculator",
});

export default function CalculatorPage() {
  return (
    <>
      <Section className="pb-0 pt-8"><Breadcrumbs items={[{ name: "Calculator", href: "/calculator" }]} /></Section>
      <PageHero eyebrow="Calculator" title="Illustrate your participation schedule">
        <p>Score = 60% revenue tier + 40% opportunity-size tier. Equity = 5% + 45% × score; eligible upfront = 15% + 35% × score;
        backend = floor + (50% − floor) × score, split 1:3 between revenue and profit. Illustrations are not offers.</p>
      </PageHero>
      <Section><Calculator /></Section>
    </>
  );
}
