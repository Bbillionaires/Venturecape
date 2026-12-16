import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { DraftBanner, PageHero, Section } from "@/components/site/PageShell";
import { renderMarkdown } from "@/lib/content/markdown";
import { readMasterTermsFile } from "@/lib/legal";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Master Terms (Draft)",
  description: "Draft master strategic participation, equity ownership and commercial development terms. Pending legal review; not an offer.",
  path: "/terms",
  noindex: true, // draft legal text is never indexed
});

export default function TermsPage() {
  const doc = readMasterTermsFile();
  const { html } = renderMarkdown(doc.body);
  return (
    <>
      <Section className="pb-0 pt-8"><Breadcrumbs items={[{ name: "Master terms", href: "/terms" }]} /></Section>
      <DraftBanner what="legal document" />
      <PageHero eyebrow={`Version ${doc.version}`} title={doc.title} />
      <Section><div className="prose-vc max-w-3xl" dangerouslySetInnerHTML={{ __html: html }} /></Section>
    </>
  );
}
