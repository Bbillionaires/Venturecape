"use client";

import type { ReactNode } from "react";
import { useCountry } from "@/components/country/CountryProvider";

/** Direct visitors may read freely, but must confirm a business country before applying. */
export function CountryRequired({ children }: { children: ReactNode }) {
  const { country, hydrated, openEntrance } = useCountry();
  if (!hydrated) return <p className="text-muted">Loading…</p>;
  if (!country) {
    return (
      <div className="card p-6" data-testid="country-required">
        <h2 className="font-display text-2xl text-white">First, confirm your business country</h2>
        <p className="mt-2 text-ink/80">We ask where your business is located before you apply. It shapes language, currency display and
        which legal review applies. It is never inferred from your IP address and does not set governing law.</p>
        <button type="button" className="btn-gold mt-5" onClick={() => openEntrance("globe")}>Select your country</button>
      </div>
    );
  }
  return <>{children}</>;
}
