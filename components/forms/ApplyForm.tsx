"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useCountry } from "@/components/country/CountryProvider";
import { COUNTRIES } from "@/lib/countries";
import { SERVICES } from "@/lib/content/services";
import { track } from "@/lib/analytics-client";
import { Honeypot, SelectField, TextArea, TextField, fieldErrorsFrom, postJson, type FieldErrors } from "./Field";

export function ApplyForm({ defaultService }: { defaultService?: string }) {
  const { country } = useCountry();
  const router = useRouter();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!country) return;
    const fd = new FormData(e.currentTarget);
    const s = (k: string) => (fd.get(k) as string | null) ?? "";
    const body = {
      selectedCountry: country.code,
      legalName: s("legalName"), companyName: s("companyName"), registrationNumber: s("registrationNumber"),
      registrationJurisdiction: s("registrationJurisdiction"), operatingCountry: s("operatingCountry"),
      transactionJurisdictions: s("transactionJurisdictions").split(",").map((x) => x.trim()).filter(Boolean),
      addressLine1: s("addressLine1"), addressLine2: s("addressLine2"), city: s("city"), region: s("region"), postalCode: s("postalCode"),
      email: s("email"), phone: s("phone"), capacityAuthority: s("capacityAuthority"), industry: s("industry"), sector: s("sector"),
      serviceSlug: s("serviceSlug") || undefined,
      grossAnnualRevenue: s("grossAnnualRevenue"), annualNetProfit: s("annualNetProfit"), amountSought: s("amountSought"), currency: s("currency"),
      opportunityDescription: s("opportunityDescription"), desiredRelationships: s("desiredRelationships"),
      priority: fd.get("priority") === "on", consentPrivacy: fd.get("consentPrivacy") === "on", consentContact: fd.get("consentContact") === "on",
      website: s("website"),
    };
    setBusy(true); setErrors({}); setFormError(null);
    const res = await postJson("/api/applications", body);
    setBusy(false);
    if (res.ok && typeof res.data.reference === "string") {
      track("application_submitted");
      router.push(`/apply/confirmation?ref=${encodeURIComponent(res.data.reference)}`);
      return;
    }
    setErrors(fieldErrorsFrom(res.data));
    setFormError((res.data.error as string) ?? "Submission failed");
    document.getElementById("form-status")?.focus();
  }

  return (
    <form onSubmit={onSubmit} noValidate className="relative space-y-10" data-testid="apply-form">
      <Honeypot />
      <div id="form-status" tabIndex={-1} aria-live="assertive">
        {formError && <p className="rounded-lg border border-red-400/50 bg-red-500/10 p-3 text-red-100">{formError}{Object.keys(errors).length ? " — please check the highlighted fields." : ""}</p>}
      </div>
      <p className="text-sm text-muted">Business country confirmed: <strong className="text-white">{country?.name}</strong>. This is used for language, currency and review routing only.</p>

      <fieldset className="grid gap-5 md:grid-cols-2">
        <legend className="mb-3 font-display text-xl text-gold-light">You and your authority</legend>
        <TextField label="Your full legal name" name="legalName" required autoComplete="name" error={errors.legalName} />
        <TextField label="Email" name="email" type="email" required autoComplete="email" error={errors.email} />
        <TextField label="Phone (with country code)" name="phone" type="tel" required autoComplete="tel" error={errors.phone} />
        <TextField label="Your capacity / authority" name="capacityAuthority" required placeholder="e.g. CEO and authorized signatory" error={errors.capacityAuthority}
          hint="We verify identity and authority before issuing any terms. Do not enter ID numbers here." />
      </fieldset>

      <fieldset className="grid gap-5 md:grid-cols-2">
        <legend className="mb-3 font-display text-xl text-gold-light">Business and jurisdictions</legend>
        <TextField label="Company legal name" name="companyName" required autoComplete="organization" error={errors.companyName} />
        <TextField label="Registration number (optional)" name="registrationNumber" error={errors.registrationNumber} />
        <TextField label="Registration jurisdiction" name="registrationJurisdiction" required placeholder="e.g. Delaware, USA" error={errors.registrationJurisdiction} />
        <SelectField label="Operating country" name="operatingCountry" required defaultValue={country?.code} error={errors.operatingCountry}>
          {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
        </SelectField>
        <TextField label="Transaction jurisdictions (comma separated, optional)" name="transactionJurisdictions" placeholder="e.g. Florida, United Kingdom" error={errors.transactionJurisdictions} />
        <TextField label="Industry" name="industry" required error={errors.industry} />
        <TextField label="Sector (optional)" name="sector" error={errors.sector} />
        <SelectField label="Service of interest (optional)" name="serviceSlug" defaultValue={defaultService ?? ""} error={errors.serviceSlug}>
          <option value="">Not sure yet</option>
          {SERVICES.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}
        </SelectField>
        <TextField label="Address line 1" name="addressLine1" required autoComplete="address-line1" error={errors.addressLine1} />
        <TextField label="Address line 2 (optional)" name="addressLine2" autoComplete="address-line2" error={errors.addressLine2} />
        <TextField label="City" name="city" required autoComplete="address-level2" error={errors.city} />
        <TextField label="State / region (optional)" name="region" autoComplete="address-level1" error={errors.region} />
        <TextField label="Postal code (optional)" name="postalCode" autoComplete="postal-code" error={errors.postalCode} />
      </fieldset>

      <fieldset className="grid gap-5 md:grid-cols-2">
        <legend className="mb-3 font-display text-xl text-gold-light">Financials</legend>
        <SelectField label="Currency" name="currency" required defaultValue={country?.currency === "USD" ? "USD" : "USD"} error={errors.currency}
          hint={country && country.currency !== "USD" ? `Your local currency is ${country.currency}. Non-USD figures are accepted only when a verified exchange rate is available.` : undefined}>
          <option value="USD">USD</option>
          {country && country.currency !== "USD" && <option value={country.currency}>{country.currency}</option>}
        </SelectField>
        <TextField label="Gross annual revenue" name="grossAnnualRevenue" inputMode="decimal" required error={errors.grossAnnualRevenue} />
        <TextField label="Annual net profit (may be negative)" name="annualNetProfit" inputMode="decimal" required error={errors.annualNetProfit} />
        <TextField label="Opportunity amount sought" name="amountSought" inputMode="decimal" required hint="Minimum USD 250,000 equivalent." error={errors.amountSought} />
      </fieldset>

      <fieldset className="grid gap-5">
        <legend className="mb-3 font-display text-xl text-gold-light">The opportunity</legend>
        <TextArea label="Describe the opportunity" name="opportunityDescription" required minLength={50} error={errors.opportunityDescription}
          hint="At least 50 characters. Do not include confidential third-party information." />
        <TextArea label="Relationships you are looking for" name="desiredRelationships" required error={errors.desiredRelationships} />
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="priority" className="mt-1 h-4 w-4 accent-[#D4AF37]" />
          <span><strong>Request priority option.</strong> Sets equity and eligible upfront participation to 50% each; backend participation is unchanged.</span>
        </label>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="mb-3 font-display text-xl text-gold-light">Consent</legend>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="consentPrivacy" required className="mt-1 h-4 w-4 accent-[#D4AF37]" />
          <span>I have read the <a href="/privacy" className="underline">privacy notice</a> and confirm the information is accurate and that I am authorized to submit it. *</span>
        </label>
        {errors.consentPrivacy && <p className="field-error">{errors.consentPrivacy}</p>}
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="consentContact" className="mt-1 h-4 w-4 accent-[#D4AF37]" />
          <span>VentureCape may contact me about this application by email or phone.</span>
        </label>
      </fieldset>

      <p className="text-xs text-muted">Submitting an application does not create any agreement, obligation or guarantee. Any terms are offered only after human review.</p>
      <button type="submit" className="btn-gold" disabled={busy}>{busy ? "Submitting…" : "Submit application"}</button>
    </form>
  );
}
