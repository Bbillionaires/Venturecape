import Link from "next/link";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { CtaBand, PageHero, Section } from "@/components/site/PageShell";
import { CATEGORIES, servicesInCategory } from "@/lib/content/services";
import { getServiceDoc } from "@/lib/content/repository";
import { pageMetadata } from "@/lib/seo";

export const revalidate = 300;
export const metadata = pageMetadata({
  title: "Educational Resources for Entrepreneurs",
  description: "Long-form guides from VentureCape on partnerships, licensing, distribution, capital readiness and commercial development — written entrepreneur to entrepreneur.",
  path: "/resources",
});

export default async function ResourcesPage() {
  const guides = (
    await Promise.all(CATEGORIES.flatMap((c) => servicesInCategory(c.slug).map(async (s) => ({ s, c, doc: await getServiceDoc(s.slug) }))))
  ).filter((g) => g.doc?.visible);
  return (
    <>
      <Section className="pb-0 pt-8"><Breadcrumbs items={[{ name: "Resources", href: "/resources" }]} /></Section>
      <PageHero eyebrow="Educational resources" title="Learn before you leap">
        <p>Practical guides for founders and operators. Supporting articles are published progressively after founder, editorial and
        compliance review.</p>
      </PageHero>
      <Section>
        {guides.length === 0 ? (
          <p className="card p-6 text-ink/80">Our first guides are in editorial and compliance review and will appear here once approved.
          In the meantime, browse the <Link href="/services" className="text-gold-light underline">service directory</Link>.</p>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {guides.map(({ s, c, doc }) => (
              <li key={s.slug} className="card p-5">
                <p className="text-xs uppercase tracking-wider text-gold">{c.name}</p>
                <h2 className="mt-1 font-semibold text-white"><Link href={`/services/${s.slug}`} className="hover:text-gold-light">{doc!.data.h1}</Link></h2>
                <p className="mt-2 text-sm text-muted">{doc!.data.metaDescription}</p>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <CtaBand />
    </>
  );
}
