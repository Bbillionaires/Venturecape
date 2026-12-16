import { marked } from "marked";
import sanitizeHtml from "sanitize-html";
import YAML from "yaml";

export interface ParsedDoc<T> {
  data: T;
  body: string;
}

export function parseFrontmatter<T = Record<string, unknown>>(source: string): ParsedDoc<T> {
  const m = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { data: {} as T, body: source };
  return { data: (YAML.parse(m[1]) ?? {}) as T, body: m[2] };
}

function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/<[^>]+>/g, "")
    .replace(/&[a-z]+;/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 80);
}

export interface Heading {
  level: 2 | 3;
  text: string;
  id: string;
}

/**
 * Markdown → sanitised HTML. Content may come from the CMS (admin-edited), so
 * output is always sanitised: no scripts, no inline handlers, safe URL schemes,
 * external links get rel="noopener noreferrer".
 */
export function renderMarkdown(md: string): { html: string; headings: Heading[] } {
  const headings: Heading[] = [];
  const used = new Set<string>();
  const renderer = new marked.Renderer();
  renderer.heading = function ({ tokens, depth }) {
    const text = this.parser.parseInline(tokens);
    const level = Math.min(Math.max(depth, 2), 4);
    let id = slugifyHeading(text) || "section";
    while (used.has(id)) id += "-x";
    used.add(id);
    if (level === 2 || level === 3) headings.push({ level, text: text.replace(/<[^>]+>/g, ""), id });
    return `<h${level} id="${id}">${text}</h${level}>`;
  };
  const raw = marked.parse(md, { renderer, async: false, gfm: true }) as string;
  const html = sanitizeHtml(raw, {
    allowedTags: [
      "h2", "h3", "h4", "p", "a", "ul", "ol", "li", "strong", "em", "blockquote", "code", "pre",
      "table", "thead", "tbody", "tr", "th", "td", "hr", "br", "del",
    ],
    allowedAttributes: { a: ["href", "title", "rel", "target"], h2: ["id"], h3: ["id"], h4: ["id"], th: ["align"], td: ["align"] },
    allowedSchemes: ["https", "http", "mailto"],
    transformTags: {
      a: (tagName, attribs) => {
        const href = attribs.href ?? "";
        const external = /^https?:\/\//i.test(href);
        return {
          tagName,
          attribs: external ? { ...attribs, rel: "noopener noreferrer", target: "_blank" } : attribs,
        };
      },
    },
  });
  return { html, headings };
}
