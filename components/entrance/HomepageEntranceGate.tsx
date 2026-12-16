"use client";

import { useEffect, useState } from "react";
import { useCountry } from "@/components/country/CountryProvider";
import { Emblem } from "@/components/site/Emblem";

/**
 * Homepage-only gate. The server always renders the full homepage HTML
 * underneath (no crawler-specific cloaking). First-time visitors get a
 * pre-paint cover (hidden instantly for returning visitors by the inline
 * script in the root layout) and then the cinematic entrance.
 */
export function HomepageEntranceGate() {
  const { hydrated, country, openEntrance } = useCountry();
  const [decided, setDecided] = useState(false);

  useEffect(() => {
    if (!hydrated || decided) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- decide once after hydration
    setDecided(true);
    if (!country) openEntrance("auto");
  }, [hydrated, country, decided, openEntrance]);

  if (decided) return null;
  return (
    <div className="vc-preload fixed inset-0 z-[90] grid place-items-center bg-space" aria-hidden="true" data-testid="entrance-preload">
      <Emblem className="h-16 w-16 animate-pulse" />
    </div>
  );
}
