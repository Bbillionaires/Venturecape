import type { Metadata } from "next";
import { SITE } from "./site";

export function pageMetadata({ title, description, path, noindex = false, absoluteTitle = false }: {
  title: string; description: string; path: string; noindex?: boolean; absoluteTitle?: boolean;
}): Metadata {
  const url = `${SITE.url}${path}`;
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, siteName: SITE.name, type: "website" },
    twitter: { card: "summary_large_image", title, description },
    robots: noindex || SITE.noindex ? { index: false, follow: false, nocache: true } : { index: true, follow: true },
  };
}

export const organizationJsonLd = () => ({
  "@context": "https://schema.org",
  "@type": "Organization",
  name: SITE.name,
  url: SITE.url,
  slogan: SITE.slogan,
  parentOrganization: { "@type": "Organization", name: SITE.parent },
  description: SITE.description,
  logo: `${SITE.url}/icon.svg`,
});
