import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { PageHero, Section } from "@/components/site/PageShell";
import { NetworkForm } from "@/components/forms/NetworkForm";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Join Our Network",
  description: "Executives, operators, distributors and partners: apply to join VentureCape's private relationship network. Membership is reviewed and never published.",
  path: "/network",
});

export default function NetworkPage() {
  return (
    <>
      <Section className="pb-0 pt-8"><Breadcrumbs items={[{ name: "Join Our Network", href: "/network" }]} /></Section>
      <PageHero eyebrow="Join Our Network" title="Bring relationships. Share in opportunity.">
        <p>Our network is private: we never publish a directory, and we only make introductions with permission. Tell us what you can bring.</p>
      </PageHero>
      <Section><NetworkForm /></Section>
    </>
  );
}
