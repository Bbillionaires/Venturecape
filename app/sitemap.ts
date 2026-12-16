import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";
import { CATEGORIES, SERVICES } from "@/lib/content/services";
import { getHubDoc, getServiceDoc } from "@/lib/content/repository";

export const revalidate = 3600;

/** Only published (indexable) content is listed — drafts are never in the sitemap. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (SITE.noindex) return [];
  const statics = ["", "/about", "/founder-philosophy", "/how-it-works", "/services", "/find-an-opportunity", "/network", "/apply", "/calculator", "/resources", "/contact", "/privacy"];
  const entries: MetadataRoute.Sitemap = statics.map((p) => ({ url: `${SITE.url}${p}`, changeFrequency: "monthly", priority: p === "" ? 1 : 0.6 }));
  for (const c of CATEGORIES) {
    const d = await getHubDoc(c.slug);
    if (d?.indexable) entries.push({ url: `${SITE.url}/services/category/${c.slug}`, lastModified: d.lastReviewedAt ?? undefined, priority: 0.7 });
  }
  for (const s of SERVICES) {
    const d = await getServiceDoc(s.slug);
    if (d?.indexable) entries.push({ url: `${SITE.url}/services/${s.slug}`, lastModified: d.lastReviewedAt ?? undefined, priority: 0.8 });
  }
  return entries;
}
