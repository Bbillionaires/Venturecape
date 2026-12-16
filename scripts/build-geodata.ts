/**
 * Builds the locally hosted geographic assets used by the entrance globe and
 * the independent country selector. Run with `npm run geodata`.
 *
 * Sources (see public/data/ATTRIBUTION.md):
 *  - Country list: i18n-iso-countries (MIT) — ISO 3166-1 codes + English names.
 *  - Geometry: Natural Earth 1:110m Admin 0 (public domain) via world-atlas (ISC).
 *  - Texture: three-globe example "earth-blue-marble.jpg" (owner must confirm licence).
 *
 * Output:
 *  - lib/countries/data.json         bundled list (no runtime network dependency)
 *  - public/data/countries.geojson   polygons keyed by ISO alpha-2
 *  - public/textures/earth.jpg       globe texture
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";

const require = createRequire(import.meta.url);
const countries = require("i18n-iso-countries");
countries.registerLocale(require("i18n-iso-countries/langs/en.json"));

const root = path.resolve(__dirname, "..");

// Neutral, commonly used short names. ISO names are kept as search aliases.
const NAME_OVERRIDES: Record<string, string> = {
  US: "United States",
  GB: "United Kingdom",
  TW: "Taiwan",
  KR: "South Korea",
  KP: "North Korea",
  RU: "Russia",
  IR: "Iran",
  SY: "Syria",
  VE: "Venezuela",
  BO: "Bolivia",
  TZ: "Tanzania",
  VN: "Vietnam",
  LA: "Laos",
  MD: "Moldova",
  FM: "Micronesia",
  PS: "Palestine",
  VA: "Vatican City",
  CD: "Congo (Democratic Republic)",
  CG: "Congo (Republic)",
  MK: "North Macedonia",
  CZ: "Czechia",
  BN: "Brunei",
  CV: "Cabo Verde",
  SZ: "Eswatini",
  TR: "Türkiye",
  CI: "Côte d'Ivoire",
  KN: "Saint Kitts and Nevis",
  LC: "Saint Lucia",
  VC: "Saint Vincent and the Grenadines",
  VG: "British Virgin Islands",
  VI: "U.S. Virgin Islands",
  FK: "Falkland Islands",
  MO: "Macao",
  HK: "Hong Kong",
  BQ: "Caribbean Netherlands",
  SX: "Sint Maarten",
  MF: "Saint Martin (French part)",
};

// Territories (non-sovereign) — still selectable as business locations.
const TERRITORIES = new Set([
  "AS","AI","AQ","AW","AX","BL","BM","BQ","BV","CC","CK","CW","CX","EH","FK","FO","GF","GG","GI",
  "GL","GP","GS","GU","HK","HM","IM","IO","JE","KY","MF","MO","MP","MQ","MS","NC","NF","NU","PF",
  "PM","PN","PR","RE","SH","SJ","SX","TC","TF","TK","UM","VG","VI","WF","YT",
]);

interface CountryRecord {
  code: string;
  alpha3: string;
  numeric: string;
  name: string;
  aliases: string[];
  territory: boolean;
  /** Primary ISO 4217 currency (country-to-currency, MIT). Informational only. */
  currency: string;
  /** ISO user-assigned code rather than an officially assigned one. */
  userAssigned?: boolean;
}

async function loadCurrencies(): Promise<Record<string, string>> {
  const mod = await import("country-to-currency");
  return (mod.default ?? mod) as Record<string, string>;
}

function buildList(currencies: Record<string, string>): CountryRecord[] {
  const codes = Object.keys(countries.getAlpha2Codes()) as string[];
  const official = countries.getNames("en", { select: "official" }) as Record<string, string>;
  const all = countries.getNames("en", { select: "all" }) as Record<string, string[]>;
  const list: CountryRecord[] = codes.map((code) => {
    const name = NAME_OVERRIDES[code] ?? (countries.getName(code, "en", { select: "alias" }) as string) ?? official[code];
    const aliases = Array.from(new Set([official[code], ...(all[code] ?? [])].filter((n) => n && n !== name)));
    return {
      code,
      alpha3: countries.alpha2ToAlpha3(code) ?? "",
      numeric: countries.alpha2ToNumeric(code) ?? "",
      name,
      aliases,
      territory: TERRITORIES.has(code),
      currency: currencies[code] ?? "USD",
      ...(code === "XK" ? { userAssigned: true } : {}),
    };
  });
  list.sort((a, b) => a.name.localeCompare(b.name, "en"));
  return list;
}

function roundCoords(value: unknown): unknown {
  if (Array.isArray(value)) {
    if (typeof value[0] === "number") return (value as number[]).map((n) => Math.round(n * 1000) / 1000);
    return value.map(roundCoords);
  }
  return value;
}

function buildGeo(list: CountryRecord[]) {
  const topo = require("world-atlas/countries-110m.json") as Topology;
  const byNumeric = new Map(list.map((c) => [c.numeric, c]));
  const fc = feature(topo, topo.objects.countries as GeometryCollection) as unknown as GeoJSON.FeatureCollection;
  const unmapped: string[] = [];
  const features = fc.features.map((f) => {
    const neName = (f.properties as { name?: string })?.name ?? "Unknown";
    let rec = f.id ? byNumeric.get(String(f.id).padStart(3, "0")) : undefined;
    if (!rec && neName === "Kosovo") rec = list.find((c) => c.code === "XK");
    if (!rec) unmapped.push(neName);
    return {
      type: "Feature" as const,
      properties: rec
        ? { iso_a2: rec.code, name: rec.name, selectable: true }
        : // Disputed / unmapped areas: neutral label, not selectable on the globe.
          { iso_a2: null, name: `${neName} (not selectable — use the country list)`, selectable: false },
      geometry: { ...f.geometry, coordinates: roundCoords((f.geometry as GeoJSON.Polygon).coordinates) },
    };
  });
  return { geo: { type: "FeatureCollection", features }, unmapped };
}

async function main() {
  const list = buildList(await loadCurrencies());
  fs.mkdirSync(path.join(root, "lib/countries"), { recursive: true });
  fs.writeFileSync(path.join(root, "lib/countries/data.json"), JSON.stringify(list, null, 0) + "\n");

  const { geo, unmapped } = buildGeo(list);
  fs.mkdirSync(path.join(root, "public/data"), { recursive: true });
  fs.writeFileSync(path.join(root, "public/data/countries.geojson"), JSON.stringify(geo));

  const tex = path.join(root, "node_modules/three-globe/example/img/earth-blue-marble.jpg");
  fs.mkdirSync(path.join(root, "public/textures"), { recursive: true });
  const out = path.join(root, "public/textures/earth.jpg");
  if (fs.existsSync(tex)) {
    fs.copyFileSync(tex, out);
    try {
      // Optimise for the web (2048x1024) when ImageMagick is available.
      execFileSync("convert", [out, "-resize", "2048x1024", "-quality", "82", "-strip", out]);
    } catch {
      console.warn("ImageMagick not available — texture left at original size");
    }
  }

  console.log(`countries: ${list.length}; geo features: ${geo.features.length}; unmapped: ${unmapped.join(", ") || "none"}`);
}

main();
