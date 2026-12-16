import data from "./data.json";

export interface Country {
  code: string;
  alpha3: string;
  numeric: string;
  name: string;
  aliases: string[];
  territory: boolean;
  currency: string;
  userAssigned?: boolean;
}

/** Independent bundled list — no runtime network dependency, no WebGL. */
export const COUNTRIES: readonly Country[] = data as Country[];

const BY_CODE = new Map(COUNTRIES.map((c) => [c.code, c]));

export function getCountry(code: string | null | undefined): Country | undefined {
  if (!code || typeof code !== "string") return undefined;
  return BY_CODE.get(code.toUpperCase());
}

export function isValidCountryCode(code: unknown): code is string {
  return typeof code === "string" && /^[A-Z]{2}$/.test(code) && BY_CODE.has(code);
}

function normalise(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Ranked search: exact code, prefix of name, word prefix, then substring (names and aliases). */
export function searchCountries(query: string, limit = 300): Country[] {
  const q = normalise(query);
  if (!q) return COUNTRIES.slice(0, limit);
  const scored: { c: Country; score: number }[] = [];
  for (const c of COUNTRIES) {
    const names = [c.name, ...c.aliases].map(normalise);
    let score = -1;
    if (q.length <= 3 && (c.code.toLowerCase() === q || c.alpha3.toLowerCase() === q)) score = 100;
    for (const n of names) {
      if (n === q) score = Math.max(score, 90);
      else if (n.startsWith(q)) score = Math.max(score, 80);
      else if (n.split(" ").some((w) => w.startsWith(q))) score = Math.max(score, 60);
      else if (n.includes(q)) score = Math.max(score, 40);
    }
    if (score >= 0) scored.push({ c, score });
  }
  scored.sort((a, b) => b.score - a.score || a.c.name.localeCompare(b.c.name));
  return scored.slice(0, limit).map((x) => x.c);
}

/** Emoji flag from alpha-2 (decorative only; always paired with the name). */
export function flagEmoji(code: string): string {
  if (!/^[A-Z]{2}$/.test(code) || code === "XK") return "";
  return String.fromCodePoint(...[...code].map((ch) => 0x1f1a5 + ch.charCodeAt(0)));
}
