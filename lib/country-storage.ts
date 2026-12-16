import { isValidCountryCode } from "@/lib/countries";

export const COUNTRY_STORAGE_KEY = "vc.country.v1";

export interface StoredCountry {
  code: string;
  confirmedAt: string; // ISO timestamp (UTC)
}

/** Reads and validates the saved choice against the bundled list. Invalid data is discarded. */
export function readStoredCountry(): StoredCountry | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(COUNTRY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredCountry>;
    if (!isValidCountryCode(parsed.code) || typeof parsed.confirmedAt !== "string" || Number.isNaN(Date.parse(parsed.confirmedAt))) {
      window.localStorage.removeItem(COUNTRY_STORAGE_KEY);
      return null;
    }
    return { code: parsed.code, confirmedAt: parsed.confirmedAt };
  } catch {
    return null;
  }
}

export function writeStoredCountry(code: string): StoredCountry {
  if (!isValidCountryCode(code)) throw new Error("Invalid country code");
  const value: StoredCountry = { code, confirmedAt: new Date().toISOString() };
  try {
    window.localStorage.setItem(COUNTRY_STORAGE_KEY, JSON.stringify(value));
  } catch {
    // Storage unavailable (private mode): choice persists for this session only.
  }
  return value;
}

export function clearStoredCountry() {
  try {
    window.localStorage.removeItem(COUNTRY_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * Inline script (runs before paint) that marks <html data-vc-country="set"> if a
 * syntactically valid choice exists, so returning visitors never see the
 * entrance overlay flash. Full validation happens again on hydration.
 */
export const PREPAINT_SCRIPT = `try{var v=JSON.parse(localStorage.getItem(${JSON.stringify(
  COUNTRY_STORAGE_KEY,
)})||"null");if(v&&/^[A-Z]{2}$/.test(v.code)&&v.confirmedAt)document.documentElement.setAttribute("data-vc-country","set")}catch(e){}`;
