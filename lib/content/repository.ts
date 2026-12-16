import "server-only";
import { isDbConfigured, q1 } from "@/lib/server/db";
import { env } from "@/lib/server/env";
import { logError } from "@/lib/server/redact";
import { readHubFile, readServiceFile } from "./files";
import { countBodyWords } from "./wordcount";
import type { ContentStatus, HubFrontmatter, ServiceFrontmatter } from "./schema";

export interface ContentDoc<T> {
  kind: "service" | "hub";
  slug: string;
  data: T;
  body: string;
  status: ContentStatus;
  wordCount: number;
  lastReviewedAt: string | null;
  source: "cms" | "file";
  /** Public visitors may see it. */
  visible: boolean;
  /** Search engines may index it (published only — drafts never). */
  indexable: boolean;
}

function visibility(status: ContentStatus) {
  const published = status === "published";
  return { visible: published || env.contentPreview, indexable: published };
}

async function fromCms<T>(kind: "service" | "hub", slug: string): Promise<ContentDoc<T> | null> {
  if (!isDbConfigured()) return null;
  try {
    const row = await q1<{ status: ContentStatus; frontmatter: T; body_md: string; word_count: number; last_reviewed_at: Date | null }>(
      `select p.status, r.frontmatter, r.body_md, r.word_count, p.last_reviewed_at
         from content_pages p join content_revisions r on r.id = p.current_revision_id
        where p.kind = $1 and p.slug = $2`,
      [kind, slug],
    );
    if (!row) return null;
    return {
      kind, slug, data: row.frontmatter, body: row.body_md, status: row.status, wordCount: row.word_count,
      lastReviewedAt: row.last_reviewed_at ? new Date(row.last_reviewed_at).toISOString() : null, source: "cms", ...visibility(row.status),
    };
  } catch (e) {
    logError("content.fromCms", e);
    return null;
  }
}

export async function getServiceDoc(slug: string): Promise<ContentDoc<ServiceFrontmatter> | null> {
  const cms = await fromCms<ServiceFrontmatter>("service", slug);
  if (cms) return cms;
  const f = readServiceFile(slug);
  if (!f) return null;
  return { kind: "service", slug, data: f.data, body: f.body, status: f.data.status, wordCount: countBodyWords(f.body), lastReviewedAt: f.data.lastReviewed, source: "file", ...visibility(f.data.status) };
}

export async function getHubDoc(slug: string): Promise<ContentDoc<HubFrontmatter> | null> {
  const cms = await fromCms<HubFrontmatter>("hub", slug);
  if (cms) return cms;
  const f = readHubFile(slug);
  if (!f) return null;
  return { kind: "hub", slug, data: f.data, body: f.body, status: f.data.status, wordCount: countBodyWords(f.body), lastReviewedAt: f.data.lastReviewed, source: "file", ...visibility(f.data.status) };
}
