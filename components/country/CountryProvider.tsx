"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { getCountry, type Country } from "@/lib/countries";
import { clearStoredCountry, readStoredCountry, writeStoredCountry } from "@/lib/country-storage";

export type EntranceMode = "auto" | "intro" | "globe";

interface CountryContextValue {
  /** null until hydrated and validated, or when no valid choice exists. */
  country: Country | null;
  confirmedAt: string | null;
  /** true once localStorage has been read on the client. */
  hydrated: boolean;
  confirmCountry: (code: string) => void;
  clearCountry: () => void;
  openEntrance: (mode: EntranceMode) => void;
  entranceOpen: boolean;
}

const CountryContext = createContext<CountryContextValue | null>(null);

// The overlay only loads on demand — never on unrelated pages unless requested.
const CinematicEntrance = dynamic(() => import("@/components/entrance/CinematicEntrance"), { ssr: false });

export function CountryProvider({ children, hasIntroVideo }: { children: ReactNode; hasIntroVideo: boolean }) {
  const [country, setCountry] = useState<Country | null>(null);
  const [confirmedAt, setConfirmedAt] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [entrance, setEntrance] = useState<EntranceMode | null>(null);

  useEffect(() => {
    const stored = readStoredCountry();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from localStorage
    if (stored) {
      setCountry(getCountry(stored.code) ?? null);
      setConfirmedAt(stored.confirmedAt);
    }
    setHydrated(true);
  }, []);

  const confirmCountry = useCallback((code: string) => {
    const saved = writeStoredCountry(code);
    setCountry(getCountry(saved.code) ?? null);
    setConfirmedAt(saved.confirmedAt);
    document.documentElement.setAttribute("data-vc-country", "set");
  }, []);

  const clearCountry = useCallback(() => {
    clearStoredCountry();
    setCountry(null);
    setConfirmedAt(null);
    document.documentElement.removeAttribute("data-vc-country");
  }, []);

  const openEntrance = useCallback((mode: EntranceMode) => setEntrance(mode), []);
  const closeEntrance = useCallback(() => setEntrance(null), []);

  const value = useMemo(
    () => ({ country, confirmedAt, hydrated, confirmCountry, clearCountry, openEntrance, entranceOpen: entrance !== null }),
    [country, confirmedAt, hydrated, confirmCountry, clearCountry, openEntrance, entrance],
  );

  return (
    <CountryContext.Provider value={value}>
      {children}
      {entrance && (
        <CinematicEntrance
          mode={entrance}
          hasIntroVideo={hasIntroVideo}
          currentCode={country?.code ?? null}
          onConfirm={(code) => {
            confirmCountry(code);
            closeEntrance();
          }}
          onClose={country ? closeEntrance : undefined}
        />
      )}
    </CountryContext.Provider>
  );
}

export function useCountry(): CountryContextValue {
  const ctx = useContext(CountryContext);
  if (!ctx) throw new Error("useCountry must be used inside <CountryProvider>");
  return ctx;
}
