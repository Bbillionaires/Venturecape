/**
 * Per-page body word count and missing-metadata report.
 * Usage: npm run content:report [-- --json] [-- --strict]
 * Exit code 1 in --strict mode when any page fails.
 */
import { SERVICES, CATEGORIES } from "../lib/content/services";
import { readServiceFile, readHubFile, readArticleBriefs } from "../lib/content/files";
import { MIN_HUB_WORDS, MIN_SERVICE_WORDS } from "../lib/content/schema";

interface Row { kind: string; slug: string; words: number; status: string; issues: string[] }
const rows: Row[] = [];
const slugs = new Set(SERVICES.map((s) => s.slug));

for (const s of SERVICES) {
  const doc = readServiceFile(s.slug);
  if (!doc) { rows.push({ kind: "service", slug: s.slug, words: 0, status: "missing", issues: ["file missing"] }); continue; }
  const issues = [...doc.errors];
  if (doc.wordCount < MIN_SERVICE_WORDS) issues.push(`body ${doc.wordCount} < ${MIN_SERVICE_WORDS} words`);
  if (doc.data.slug !== s.slug) issues.push("slug mismatch");
  if (doc.data.category !== s.category) issues.push("category mismatch");
  if ((doc.data.faqs ?? []).length < 3) issues.push("fewer than 3 FAQs");
  for (const r of doc.data.relatedServices ?? []) if (!slugs.has(r)) issues.push(`unknown related slug ${r}`);
  for (const m of doc.body.matchAll(/\]\(\/services\/([a-z0-9-]+)\)/g)) if (!slugs.has(m[1])) issues.push(`broken internal link ${m[1]}`);
  const unverifiedRefs = (doc.data.externalReferences ?? []).filter((r) => !r.verified).length;
  if (unverifiedRefs) issues.push(`${unverifiedRefs} external reference(s) unverified (editorial)`);
  if (doc.data.keywordMetrics === "unverified") issues.push("keyword metrics unverified (research)");
  rows.push({ kind: "service", slug: s.slug, words: doc.wordCount, status: doc.data.status, issues });
}
for (const c of CATEGORIES) {
  const doc = readHubFile(c.slug);
  if (!doc) { rows.push({ kind: "hub", slug: c.slug, words: 0, status: "missing", issues: ["file missing"] }); continue; }
  const issues = [...doc.errors];
  if (doc.wordCount < MIN_HUB_WORDS) issues.push(`body ${doc.wordCount} < ${MIN_HUB_WORDS} words`);
  rows.push({ kind: "hub", slug: c.slug, words: doc.wordCount, status: doc.data.status, issues });
}
const briefs = readArticleBriefs();

const blocking = (r: Row) => r.issues.filter((i) => !i.includes("(editorial)") && !i.includes("(research)"));
if (process.argv.includes("--json")) {
  console.log(JSON.stringify({ rows, articleBriefs: briefs.length, articlesDrafted: 0 }, null, 2));
} else {
  console.log("kind     words  status   slug / issues");
  for (const r of rows) {
    const b = blocking(r);
    console.log(`${r.kind.padEnd(8)} ${String(r.words).padStart(5)}  ${r.status.padEnd(8)} ${b.length ? "✗" : "✓"} ${r.slug}${b.length ? "  — " + b.join("; ") : ""}`);
  }
  const svc = rows.filter((r) => r.kind === "service");
  console.log(`\nService pages: ${svc.length}/54 present, ${svc.filter((r) => !blocking(r).length).length} pass automated checks, total ${svc.reduce((a, r) => a + r.words, 0)} words`);
  console.log(`Hubs: ${rows.filter((r) => r.kind === "hub" && !blocking(r).length).length}/5 pass`);
  console.log(`Article briefs: ${briefs.length}/162 (articles drafted: 0 — briefs only)`);
  console.log(`Published: ${rows.filter((r) => r.status === "published").length} (publication requires founder, editorial and compliance approval)`);
  console.log("Non-blocking for drafts, blocking for approval: unverified external references and keyword metrics.");
}
if (process.argv.includes("--strict") && rows.some((r) => blocking(r).length)) process.exit(1);
