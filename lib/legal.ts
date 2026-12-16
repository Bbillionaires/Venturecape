import "server-only";
import fs from "node:fs";
import path from "node:path";
import { parseFrontmatter } from "@/lib/content/markdown";

export interface LegalDoc { key: string; version: string; title: string; status: string; body: string }

export function readMasterTermsFile(): LegalDoc {
  const src = fs.readFileSync(path.join(process.cwd(), "content/legal/master-terms-v0.1.md"), "utf8");
  const { data, body } = parseFrontmatter<Omit<LegalDoc, "body">>(src);
  return { ...data, body };
}
