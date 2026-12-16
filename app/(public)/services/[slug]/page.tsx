import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { CtaBand, DraftBanner, PageHero, Section } from "@/components/site/PageShell";
import { ContentBody, Faqs, References } from "@/components/content/ContentBody";
import { JsonLd } from "@/components/site/JsonLd";
import { ServiceViewTracker } from "@/components/site/Analytics";
import { SERVICES, getCategory, getService, isRegulated } from "@/lib/content/services";
import { getServiceDoc } from "@/lib/content/repository";
import { pageMetadata } from "@/lib/seo";
import { SITE } from "@/lib/site";

export const revalidate = 300;
export const dynamicParams = false;
export function generateStaticParams() {
  return SERVICES.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const doc = await getServiceDoc(slug);
  if (!doc || !doc.visible) return { robots: { index: false, follow: false } };
  return pageMetadata({ title: doc.data.title, absoluteTitle: true, description: doc.data.metaDescription, path: `/services/${slug}`, noindex: !doc.indexable });
}

export default async function ServicePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const service = getService(slug);
  const doc = await getServiceDoc(slug);
  // Unapproved drafts are not public (404) unless CONTENT_PREVIEW=1 (still noindex).
  if (!service || !doc || !doc.visible) notFound();
  const cat = getCategory(service.category)!;
  const related = (doc.data.relatedServices ?? []).map(getService).filter(Boolean);
  return (
    <>
      <ServiceViewTracker slug={slug} />
      <Section className="pb-0 pt-8">
        <Breadcrumbs items={[
          { name: "Services", href: "/services" },
          { name: cat.name, href: `/services/category/${cat.slug}` },
          { name: service.name, href: `/services/${slug}` },
        ]} />
      </Section>
      {!doc.indexable && <DraftBanner what="service page" />}
      <PageHero eyebrow={cat.name} title={doc.data.h1}>
        {isRegulated(service) && (
          <p className="rounded-lg border border-amber-400/40 bg-amber-400/10 p-3 text-base text-amber-100">
            This service involves activity that is regulated in many jurisdictions. VentureCape&apos;s role is limited to readiness,
            education and lawful, authorized introductions after compliance review. No automated participation figures are given.
          </p>
        )}
      </PageHero>
      <Section>
        <ContentBody markdown={doc.body} />
        <Faqs faqs={doc.data.faqs ?? []} />
        {related.length > 0 && (
          <section aria-labelledby="related" className="mt-10">
            <h2 id="related" className="text-lg font-semibold text-white">Related services</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {related.map((r) => (
                <li key={r!.slug}><Link href={`/services/${r!.slug}`} className="rounded-full border border-gold/40 px-3 py-1 text-sm text-gold-light hover:bg-gold/10">{r!.name}</Link></li>
              ))}
            </ul>
          </section>
        )}
        <References refs={doc.data.externalReferences ?? []} />
        {doc.lastReviewedAt && <p className="mt-8 text-xs text-muted">Last reviewed {doc.lastReviewedAt.slice(0, 10)}</p>}
      </Section>
      {doc.indexable && (
        <JsonLd data={[
          { "@context": "https://schema.org", "@type": "Service", name: service.name, serviceType: service.name, description: doc.data.metaDescription,
            provider: { "@type": "Organization", name: SITE.name, url: SITE.url }, areaServed: "Worldwide", url: `${SITE.url}/services/${slug}` },
          ...(doc.data.faqs?.length ? [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: doc.data.faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }] : []),
        ]} />
      )}
      <CtaBand title={`Explore ${service.name.toLowerCase()} with VentureCape`} />
    </>
  );
}
