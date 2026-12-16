import fs from "node:fs";
import path from "node:path";
import { parseFrontmatter } from "./markdown";
import { countBodyWords } from "./wordcount";
import { ArticleBrief, HubFrontmatter, ServiceFrontmatter } from "./schema";
import { z } from "zod";

const ROOT = path.join(process.cwd(), "content");

export interface FileDoc<T> {
  kind: "service" | "hub";
  slug: string;
  data: T;
  body: string;
  wordCount: number;
  errors: string[];
}

function readDoc<T>(kind: "service" | "hub", dir: string, slug: string, schema: z.ZodType<T>): FileDoc<T> | null {
  const file = path.join(ROOT, dir, `${slug}.md`);
  if (!fs.existsSync(file)) return null;
  const { data, body } = parseFrontmatter(fs.readFileSync(file, "utf8"));
  const parsed = schema.safeParse(data);
  const errors = parsed.success ? [] : parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
  return { kind, slug, data: (parsed.success ? parsed.data : data) as T, body, wordCount: countBodyWords(body), errors };
}

export function readServiceFile(slug: string) {
  return readDoc("service", "services", slug, ServiceFrontmatter);
}
export function readHubFile(slug: string) {
  return readDoc("hub", "hubs", slug, HubFrontmatter);
}
export function listContentSlugs(dir: "services" | "hubs"): string[] {
  const d = path.join(ROOT, dir);
  if (!fs.existsSync(d)) return [];
  return fs.readdirSync(d).filter((f) => f.endsWith(".md")).map((f) => f.replace(/\.md$/, "")).sort();
}
export function readArticleBriefs(): ArticleBrief[] {
  const f = path.join(ROOT, "articles/briefs.json");
  if (!fs.existsSync(f)) return [];
  return z.array(ArticleBrief).parse(JSON.parse(fs.readFileSync(f, "utf8")));
}
