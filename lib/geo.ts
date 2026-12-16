import { isValidCountryCode } from "@/lib/countries";

export interface CountryFeature {
  type: "Feature";
  properties: { iso_a2: string | null; name: string; selectable: boolean };
  geometry: { type: "Polygon" | "MultiPolygon"; coordinates: number[][][] | number[][][][] };
}

export interface ValidatedGeo {
  features: CountryFeature[];
  /** Features whose ISO mapping could not be validated (rendered neutral, not selectable). */
  unmapped: number;
}

/**
 * Validates the locally hosted GeoJSON: every feature must be a polygon whose
 * `iso_a2` is either null (explicitly unmapped / disputed) or a code present in
 * the independent bundled country list. Invalid mappings are demoted to
 * non-selectable neutral features; malformed features are dropped.
 */
export function validateCountryGeoJson(input: unknown): ValidatedGeo {
  if (!input || typeof input !== "object" || (input as { type?: string }).type !== "FeatureCollection") {
    throw new Error("GeoJSON is not a FeatureCollection");
  }
  const raw = (input as { features?: unknown }).features;
  if (!Array.isArray(raw)) throw new Error("GeoJSON has no features array");
  let unmapped = 0;
  const features: CountryFeature[] = [];
  for (const f of raw) {
    const geom = f?.geometry;
    if (!geom || (geom.type !== "Polygon" && geom.type !== "MultiPolygon") || !Array.isArray(geom.coordinates)) continue;
    const props = f.properties ?? {};
    const code = typeof props.iso_a2 === "string" ? props.iso_a2 : null;
    const valid = code !== null && isValidCountryCode(code) && props.selectable !== false;
    if (!valid) unmapped++;
    features.push({
      type: "Feature",
      properties: {
        iso_a2: valid ? code : null,
        name: typeof props.name === "string" ? props.name.slice(0, 120) : "Unmapped area",
        selectable: valid,
      },
      geometry: geom,
    });
  }
  if (features.length === 0) throw new Error("GeoJSON contains no usable features");
  return { features, unmapped };
}

/** Approximate visual centre (bbox centre of the largest ring) for camera moves. */
export function featureCentroid(f: CountryFeature): { lat: number; lng: number } {
  const polys: number[][][][] =
    f.geometry.type === "Polygon" ? [f.geometry.coordinates as number[][][]] : (f.geometry.coordinates as number[][][][]);
  let best: number[][] = [];
  for (const p of polys) if (p[0] && p[0].length > best.length) best = p[0];
  if (best.length === 0) return { lat: 0, lng: 0 };
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of best) {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  return { lat: (minY + maxY) / 2, lng: (minX + maxX) / 2 };
}

export function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return !!(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}
