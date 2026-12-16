"use client";

import { useState, type FormEvent } from "react";
import { SERVICES, isRegulated } from "@/lib/content/services";
import { useCountry } from "@/components/country/CountryProvider";
import { track } from "@/lib/analytics-client";
import { SelectField, TextField, fieldErrorsFrom, postJson, type FieldErrors } from "./Field";

interface Display {
  gated: boolean; reason?: string; provisional?: boolean; formulaVersion?: string;
  rates?: Record<string, string>; illustrative?: { revenue: string; profit: string };
  fx?: { currency: string; usdPerUnit: string; source: string; asOf: string };
}

export function Calculator() {
  const { country } = useCountry();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Display | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const body = {
      serviceSlug: fd.get("serviceSlug"), currency: fd.get("currency"),
      grossAnnualRevenue: fd.get("grossAnnualRevenue"), annualNetProfit: fd.get("annualNetProfit"), amountSought: fd.get("amountSought"),
      priority: fd.get("priority") === "on",
    };
    setBusy(true); setErrors({}); setError(null);
    const res = await postJson("/api/calculate", body);
    setBusy(false);
    if (!res.ok) { setErrors(fieldErrorsFrom(res.data)); setError((res.data.error as string) ?? "Could not calculate"); setResult(null); return; }
    track("calculator_run", { gated: String(res.data.gated) });
    setResult(res.data as unknown as Display);
  }

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <form onSubmit={onSubmit} noValidate className="card space-y-5 p-6" data-testid="calculator-form">
        <SelectField label="Service" name="serviceSlug" required defaultValue="business-growth-consulting" error={errors.serviceSlug}>
          {SERVICES.map((s) => <option key={s.slug} value={s.slug}>{s.name}{isRegulated(s) ? " (regulated — review required)" : ""}</option>)}
        </SelectField>
        <SelectField label="Currency" name="currency" defaultValue="USD" error={errors.currency}>
          <option value="USD">USD</option>
          {country && country.currency !== "USD" && <option value={country.currency}>{country.currency}</option>}
        </SelectField>
        <TextField label="Gross annual revenue" name="grossAnnualRevenue" inputMode="decimal" required defaultValue="75000" error={errors.grossAnnualRevenue} />
        <TextField label="Annual net profit" name="annualNetProfit" inputMode="decimal" required defaultValue="20000" error={errors.annualNetProfit} hint="May be negative. Never verified here — the reduced floor can only apply after we verify profit." />
        <TextField label="Opportunity amount sought" name="amountSought" inputMode="decimal" required defaultValue="250000" error={errors.amountSought} hint="Minimum USD 250,000." />
        <label className="flex items-start gap-3 text-sm"><input type="checkbox" name="priority" className="mt-1 h-4 w-4 accent-[#D4AF37]" /><span>Priority option (equity and eligible upfront set to 50%)</span></label>
        <button className="btn-gold w-full" disabled={busy} data-testid="calculate">{busy ? "Calculating…" : "Show illustration"}</button>
        {error && <p className="field-error" role="alert">{error}</p>}
      </form>

      <section aria-live="polite" aria-label="Illustration result" className="space-y-4" data-testid="calculator-result">
        {!result && <p className="text-muted">Enter figures to see an illustration. Calculations run on our server using the current formula version; you cannot edit percentages.</p>}
        {result?.gated && (
          <div className="card border-amber-400/40 p-6">
            <h2 className="font-display text-xl text-amber-100">Review required</h2>
            <p className="mt-2 text-ink/85">{result.reason}</p>
            <a href="/apply" className="btn-outline mt-4">Apply for a human review</a>
          </div>
        )}
        {result && !result.gated && result.rates && (
          <div className="card p-6">
            <h2 className="font-display text-xl text-gold-light">Illustration — not a quote</h2>
            <dl className="mt-4 grid grid-cols-2 gap-4">
              {[
                ["Equity participation", result.rates.equity], ["Eligible upfront", result.rates.upfront],
                ["Combined backend", result.rates.backend], ["Revenue share", result.rates.revenueShare],
                ["Profit share", result.rates.profitShare], ["Score", result.rates.score],
              ].map(([k, v]) => (
                <div key={k} className="rounded-lg bg-black/30 p-3"><dt className="text-xs text-muted">{k}</dt><dd className="text-2xl font-semibold text-white">{v}</dd></div>
              ))}
            </dl>
            {result.illustrative && (
              <p className="mt-4 text-sm text-ink/85">Illustrative annual backend payments on the figures entered: revenue share <strong>{result.illustrative.revenue}</strong>,
              profit share <strong>{result.illustrative.profit}</strong> (profit share is zero when net profit is zero or negative).</p>
            )}
            <p className="mt-3 text-xs text-muted">The revenue and profit rates apply to different bases, so their sum is not a cap on cash paid relative to profit. Payment order and overlap require legal and accounting approval.</p>
            <p className="mt-2 text-xs text-muted">Formula {result.formulaVersion}{result.provisional ? " — working assumption pending owner approval" : ""}.
              {result.fx && result.fx.currency !== "USD" && ` Converted at ${result.fx.usdPerUnit} USD per ${result.fx.currency} (${result.fx.source}, ${result.fx.asOf.slice(0, 10)}).`}</p>
          </div>
        )}
      </section>
    </div>
  );
}
