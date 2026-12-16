import Link from "next/link";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { PageHero, Section } from "@/components/site/PageShell";
import { pageMetadata } from "@/lib/seo";
import { SITE } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Contact VentureCape",
  description: "How to reach VentureCape: apply for an opportunity, join the network, or send proposals with your reference ID.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <>
      <Section className="pb-0 pt-8"><Breadcrumbs items={[{ name: "Contact", href: "/contact" }]} /></Section>
      <PageHero eyebrow="Contact" title="Talk with VentureCape" />
      <Section>
        <div className="grid gap-5 md:grid-cols-3">
          <div className="card p-6">
            <h2 className="font-semibold text-gold-light">Have an opportunity?</h2>
            <p className="mt-2 text-ink/80">The fastest route is an application — it gives us what we need to review fit.</p>
            <Link href="/apply" className="btn-gold mt-4">Apply</Link>
          </div>
          <div className="card p-6">
            <h2 className="font-semibold text-gold-light">Bring relationships?</h2>
            <p className="mt-2 text-ink/80">Executives, operators, distributors and partners can apply to join our private network.</p>
            <Link href="/network" className="btn-outline mt-4">Join Our Network</Link>
          </div>
          <div className="card p-6">
            <h2 className="font-semibold text-gold-light">Email</h2>
            {SITE.contactEmail ? (
              <p className="mt-2 text-ink/80"><a className="underline" href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a></p>
            ) : (
              <p className="mt-2 text-ink/80">Our public mailbox is being set up and will be listed here once it is live.</p>
            )}
          </div>
        </div>
      </Section>
    </>
  );
}
