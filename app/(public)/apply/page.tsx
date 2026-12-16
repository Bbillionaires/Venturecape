import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { PageHero, Section } from "@/components/site/PageShell";
import { ApplyForm } from "@/components/forms/ApplyForm";
import { CountryRequired } from "@/components/forms/CountryRequired";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Apply — Present Your Opportunity",
  description: "Apply to work with VentureCape. Minimum opportunity USD 250,000. Every application is reviewed by a person; no agreement is created by applying.",
  path: "/apply",
});

export default function ApplyPage() {
  return (
    <>
      <Section className="pb-0 pt-8"><Breadcrumbs items={[{ name: "Apply", href: "/apply" }]} /></Section>
      <PageHero eyebrow="Apply" title="Present your opportunity">
        <p>Tell us about your business and what you&apos;re trying to accomplish. You&apos;ll receive a unique reference ID to use when you send proposals.</p>
      </PageHero>
      <Section><CountryRequired><ApplyForm /></CountryRequired></Section>
    </>
  );
}
