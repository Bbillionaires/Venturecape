import { z } from "zod";

export const ContentStatus = z.enum(["draft", "in_review", "approved", "published", "archived"]);
export type ContentStatus = z.infer<typeof ContentStatus>;

const Ref = z.object({ title: z.string().min(1), url: z.string().url(), verified: z.boolean().default(false) });
const Faq = z.object({ q: z.string().min(5), a: z.string().min(10) });

export const ServiceFrontmatter = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(2),
  category: z.string(),
  title: z.string().min(10).max(60),
  metaDescription: z.string().min(120).max(158),
  h1: z.string().min(5),
  primaryKeyword: z.string().min(3),
  secondaryKeywords: z.array(z.string()).default([]),
  longTailKeywords: z.array(z.string()).default([]),
  informationalKeywords: z.array(z.string()).default([]),
  commercialKeywords: z.array(z.string()).default([]),
  searchIntent: z.string().optional(),
  keywordMetrics: z.string().default("unverified"),
  status: ContentStatus,
  lastReviewed: z.string().nullable().default(null),
  relatedServices: z.array(z.string()).default([]),
  faqs: z.array(Faq).default([]),
  externalReferences: z.array(Ref).default([]),
});
export type ServiceFrontmatter = z.infer<typeof ServiceFrontmatter>;

export const HubFrontmatter = ServiceFrontmatter.omit({ category: true, relatedServices: true }).extend({
  name: z.string(),
});
export type HubFrontmatter = z.infer<typeof HubFrontmatter>;

export const ArticleBrief = z.object({
  serviceSlug: z.string(),
  slug: z.string(),
  title: z.string(),
  primaryKeyword: z.string(),
  searchIntent: z.string(),
  angle: z.string(),
  outline: z.array(z.string()),
  status: z.string(),
});
export type ArticleBrief = z.infer<typeof ArticleBrief>;

export const MIN_SERVICE_WORDS = 1000;
export const MIN_HUB_WORDS = 800;
