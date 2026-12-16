import "server-only";
import Decimal from "decimal.js";
import { env } from "./env";
import { isDbConfigured, q1 } from "./db";

export interface FxQuote {
  currency: string;
  usdPerUnit: string;
  source: string;
  asOf: string;
  fxRateId?: string;
}

export class FxUnavailableError extends Error {
  constructor(currency: string) {
    super(`No verified exchange rate is available for ${currency}. Please enter amounts in USD, or try again later.`);
    this.name = "FxUnavailableError";
  }
}

const ECB_URL = "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml";
const MAX_AGE_MS = 4 * 24 * 3600 * 1000; // ECB publishes on TARGET business days

/** Parses the ECB daily reference-rate XML (EUR base) into USD-per-unit rates. */
export function parseEcb(xml: string): { asOf: string; usdPerUnit: Record<string, string> } {
  const date = xml.match(/time=['"](\d{4}-\d{2}-\d{2})['"]/)?.[1];
  const rates: Record<string, Decimal> = { EUR: new Decimal(1) };
  for (const m of xml.matchAll(/currency=['"]([A-Z]{3})['"]\s+rate=['"]([\d.]+)['"]/g)) rates[m[1]] = new Decimal(m[2]);
  if (!date || !rates.USD) throw new Error("Unexpected ECB response");
  const usdPerEur = rates.USD;
  const out: Record<string, string> = {};
  for (const [cur, perEur] of Object.entries(rates)) out[cur] = usdPerEur.div(perEur).toSignificantDigits(12).toString();
  out.USD = "1";
  return { asOf: `${date}T16:00:00.000Z`, usdPerUnit: out };
}

/**
 * Returns a verified USD conversion with source and timestamp, or throws.
 * Non-USD quotes are blocked when no verified rate is available.
 */
export async function getFx(currency: string): Promise<FxQuote> {
  if (currency === "USD") return { currency, usdPerUnit: "1", source: "identity", asOf: new Date(0).toISOString() };
  if (env.fxProvider !== "ecb") throw new FxUnavailableError(currency);
  if (isDbConfigured()) {
    const cached = await q1<{ id: string; usd_per_unit: string; source: string; as_of: Date; fetched_at: Date }>(
      "select id, usd_per_unit, source, as_of, fetched_at from fx_rates where currency = $1 order by fetched_at desc limit 1",
      [currency],
    );
    if (cached && Date.now() - new Date(cached.fetched_at).getTime() < 6 * 3600 * 1000) {
      return { currency, usdPerUnit: cached.usd_per_unit, source: cached.source, asOf: new Date(cached.as_of).toISOString(), fxRateId: cached.id };
    }
  }
  let parsed;
  try {
    const res = await fetch(ECB_URL, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`ECB HTTP ${res.status}`);
    parsed = parseEcb(await res.text());
  } catch {
    throw new FxUnavailableError(currency);
  }
  const rate = parsed.usdPerUnit[currency];
  if (!rate || Date.now() - Date.parse(parsed.asOf) > MAX_AGE_MS) throw new FxUnavailableError(currency);
  const quote: FxQuote = { currency, usdPerUnit: rate, source: "European Central Bank euro foreign exchange reference rates", asOf: parsed.asOf };
  if (isDbConfigured()) {
    const row = await q1<{ id: string }>(
      "insert into fx_rates (currency, usd_per_unit, source, as_of) values ($1,$2,$3,$4) returning id",
      [currency, rate, quote.source, quote.asOf],
    );
    quote.fxRateId = row?.id;
  }
  return quote;
}

export function toUsd(amount: string, fx: FxQuote): string {
  return new Decimal(amount).mul(fx.usdPerUnit).toDecimalPlaces(2).toFixed(2);
}
