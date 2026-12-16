import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { CtaBand, DraftBanner, PageHero, Section } from "@/components/site/PageShell";
import { ContentBody, Faqs, References } from "@/components/content/ContentBody";
import { JsonLd } from "@/components/site/JsonLd";
import { CATEGORIES, getCategory, servicesInCategory, type CategorySlug } from "@/lib/content/services";
import { getHubDoc } from "@/lib/content/repository";
import { pageMetadata } from "@/lib/seo";

export const revalidate = 300;
export const dynamicParams = false;
export function generateStaticParams() {
  return CATEGORIES.map((c) => ({ category: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ category: string }> }): Promise<Metadata> {
  const { category } = await params;
  const cat = getCategory(category);
  const doc = await getHubDoc(category);
  if (!cat) return {};
  return pageMetadata({
    title: doc?.data.title ?? `${cat.name} Services`,
    absoluteTitle: !!doc,
    description: doc?.data.metaDescription ?? cat.shortDescription,
    path: `/services/category/${category}`,
    noindex: !doc?.indexable,
  });
}

export default async function CategoryPage({ params }: { params: Promise<{ category: string }> }) {
  const { category } = await params;
  const cat = getCategory(category);
  if (!cat) notFound();
  const doc = await getHubDoc(category);
  const services = servicesInCategory(category as CategorySlug);
  return (
    <>
      <Section className="pb-0 pt-8">
        <Breadcrumbs items={[{ name: "Services", href: "/services" }, { name: cat.name, href: `/services/category/${cat.slug}` }]} />
      </Section>
      {doc && doc.visible && !doc.indexable && <DraftBanner what="category guide" />}
      <PageHero eyebrow={`${cat.name} services`} title={doc?.visible ? doc.data.h1 : `${cat.name} services`}>
        <p>{cat.shortDescription}</p>
      </PageHero>
      <Section>
        <h2 className="sr-only">Services in this category</h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((s) => (
            <li key={s.slug}><Link href={`/services/${s.slug}`} className="card block p-4 hover:border-gold/60">{s.name}</Link></li>
          ))}
        </ul>
      </Section>
      {doc?.visible && (
        <Section>
          <ContentBody markdown={doc.body} />
          <Faqs faqs={doc.data.faqs ?? []} />
          <References refs={doc.data.externalReferences ?? []} />
          {doc.indexable && doc.data.faqs?.length ? (
            <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: doc.data.faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }} />
          ) : null}
        </Section>
      )}
      <CtaBand />
    </>
  );
}
