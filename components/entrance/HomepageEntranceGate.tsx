"use client";

import { useEffect } from "react";
import { useCountry } from "@/components/country/CountryProvider";

// Start downloading the entrance as soon as the homepage script runs, so the
// cover is replaced by the intro without a gap.
if (typeof window !== "undefined") void import("@/components/entrance/CinematicEntrance");

/**
 * Homepage-only gate. The server always renders the full homepage HTML
 * underneath (no crawler-specific cloaking). Visitors without a confirmed
 * country see a starfield cover until the cinematic entrance is on screen
 * and until they confirm a country, so the homepage never flashes before
 * the intro. Returning visitors never see the cover: the inline script in
 * the root layout hides it before first paint.
 */
export function HomepageEntranceGate() {
  const { hydrated, country, entranceOpen, openEntrance } = useCountry();

  useEffect(() => {
    if (hydrated && !country && !entranceOpen) openEntrance("auto");
  }, [hydrated, country, entranceOpen, openEntrance]);

  if (hydrated && country) return null;
  return (
    <div className="vc-preload fixed inset-0 z-[90] bg-space" aria-hidden="true" data-testid="entrance-preload">
      <div className="starfield" />
    </div>
  );
}
