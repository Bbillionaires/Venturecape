"use client";

import { useCountry } from "@/components/country/CountryProvider";
import { flagEmoji } from "@/lib/countries";

export function CountryChip() {
  const { country, hydrated, openEntrance } = useCountry();
  if (!hydrated) return <span className="inline-block h-8 w-28" aria-hidden="true" />;
  return (
    <button
      type="button"
      onClick={() => openEntrance("globe")}
      className="inline-flex items-center gap-2 rounded-full border border-gold/40 px-3 py-1.5 text-sm text-gold-light hover:bg-gold/10"
      data-testid="country-chip"
      aria-label={country ? `Business country: ${country.name}. Change country` : "Select your business country"}
    >
      <span aria-hidden="true">{country ? flagEmoji(country.code) || "🌐" : "🌐"}</span>
      <span className="max-w-[10rem] truncate">{country ? country.name : "Select country"}</span>
    </button>
  );
}

export function ReplayIntroButton() {
  const { openEntrance } = useCountry();
  return (
    <button type="button" onClick={() => openEntrance("intro")} className="text-left hover:text-gold-light" data-testid="replay-intro">
      Replay intro
    </button>
  );
}
