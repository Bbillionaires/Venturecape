// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { clearStoredCountry, COUNTRY_STORAGE_KEY, readStoredCountry, writeStoredCountry } from "@/lib/country-storage";

describe("country storage", () => {
  beforeEach(() => localStorage.clear());
  it("persists a confirmed country with a timestamp", () => {
    const v = writeStoredCountry("KE");
    expect(readStoredCountry()).toEqual(v);
    expect(Date.parse(v.confirmedAt)).not.toBeNaN();
  });
  it("discards tampered or invalid values", () => {
    localStorage.setItem(COUNTRY_STORAGE_KEY, JSON.stringify({ code: "ZZ", confirmedAt: new Date().toISOString() }));
    expect(readStoredCountry()).toBeNull();
    expect(localStorage.getItem(COUNTRY_STORAGE_KEY)).toBeNull();
    localStorage.setItem(COUNTRY_STORAGE_KEY, "{not json");
    expect(readStoredCountry()).toBeNull();
  });
  it("refuses to write invalid codes and can be cleared", () => {
    expect(() => writeStoredCountry("XX")).toThrow();
    writeStoredCountry("GH");
    clearStoredCountry();
    expect(readStoredCountry()).toBeNull();
  });
});
