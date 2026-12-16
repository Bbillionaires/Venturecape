"use client";

import { useState, type FormEvent } from "react";
import { useCountry } from "@/components/country/CountryProvider";
import { COUNTRIES } from "@/lib/countries";
import { RELATIONSHIP_TYPES } from "@/lib/validation/forms";
import { track } from "@/lib/analytics-client";
import { Honeypot, SelectField, TextArea, TextField, fieldErrorsFrom, postJson, type FieldErrors } from "./Field";

export function NetworkForm() {
  const { country } = useCountry();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const s = (k: string) => (fd.get(k) as string | null) ?? "";
    const body = {
      fullName: s("fullName"), company: s("company"), country: s("country"), industry: s("industry"), roleTitle: s("roleTitle"),
      email: s("email"), phone: s("phone"), relationshipTypes: fd.getAll("relationshipTypes"), resources: s("resources"),
      geographicReach: s("geographicReach"), experience: s("experience"),
      consentContact: fd.get("consentContact") === "on", consentPrivacy: fd.get("consentPrivacy") === "on", website: s("website"),
    };
    setBusy(true); setErrors({}); setFormError(null);
    const res = await postJson("/api/network", body);
    setBusy(false);
    if (res.ok) { track("network_submitted"); setDone(String(res.data.reference)); return; }
    setErrors(fieldErrorsFrom(res.data));
    setFormError((res.data.error as string) ?? "Submission failed");
  }

  if (done) {
    return (
      <div className="card p-6" role="status" data-testid="network-done">
        <h2 className="font-display text-2xl text-gold-light">Thank you — application received</h2>
        <p className="mt-2 text-ink/85">Your reference is <strong className="text-white">{done}</strong>. Network membership is private and by review; we will contact you if there is a fit.</p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="relative space-y-8" data-testid="network-form">
      <Honeypot />
      <div aria-live="assertive">{formError && <p className="rounded-lg border border-red-400/50 bg-red-500/10 p-3 text-red-100">{formError}</p>}</div>
      <fieldset className="grid gap-5 md:grid-cols-2">
        <legend className="mb-3 font-display text-xl text-gold-light">About you</legend>
        <TextField label="Full name" name="fullName" required autoComplete="name" error={errors.fullName} />
        <TextField label="Company (optional)" name="company" autoComplete="organization" error={errors.company} />
        <SelectField label="Country" name="country" required defaultValue={country?.code ?? ""} error={errors.country}>
          <option value="" disabled>Select…</option>
          {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
        </SelectField>
        <TextField label="Industry" name="industry" required error={errors.industry} />
        <TextField label="Role / title" name="roleTitle" required error={errors.roleTitle} />
        <TextField label="Email" name="email" type="email" required autoComplete="email" error={errors.email} />
        <TextField label="Phone (optional)" name="phone" type="tel" autoComplete="tel" error={errors.phone} />
      </fieldset>
      <fieldset>
        <legend className="mb-3 font-display text-xl text-gold-light">Relationship types you can support *</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {RELATIONSHIP_TYPES.map((r) => (
            <label key={r} className="flex items-center gap-2 text-sm"><input type="checkbox" name="relationshipTypes" value={r} className="h-4 w-4 accent-[#D4AF37]" />{r}</label>
          ))}
        </div>
        {errors.relationshipTypes && <p className="field-error">{errors.relationshipTypes}</p>}
      </fieldset>
      <fieldset className="grid gap-5">
        <legend className="mb-3 font-display text-xl text-gold-light">What you bring</legend>
        <TextArea label="Resources (capabilities, channels, assets)" name="resources" required error={errors.resources} />
        <TextField label="Geographic reach" name="geographicReach" required error={errors.geographicReach} />
        <TextArea label="Relevant experience" name="experience" required error={errors.experience} />
      </fieldset>
      <fieldset className="space-y-3">
        <legend className="sr-only">Consent</legend>
        <label className="flex items-start gap-3 text-sm"><input type="checkbox" name="consentContact" className="mt-1 h-4 w-4 accent-[#D4AF37]" /><span>VentureCape may contact me about network opportunities. *</span></label>
        {errors.consentContact && <p className="field-error">{errors.consentContact}</p>}
        <label className="flex items-start gap-3 text-sm"><input type="checkbox" name="consentPrivacy" className="mt-1 h-4 w-4 accent-[#D4AF37]" /><span>I have read the <a href="/privacy" className="underline">privacy notice</a>. *</span></label>
        {errors.consentPrivacy && <p className="field-error">{errors.consentPrivacy}</p>}
      </fieldset>
      <button type="submit" className="btn-gold" disabled={busy}>{busy ? "Submitting…" : "Apply to join the network"}</button>
    </form>
  );
}
