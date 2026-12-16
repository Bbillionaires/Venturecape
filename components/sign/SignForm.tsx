"use client";

import { useEffect, useRef, useState } from "react";
import { postJson } from "@/components/forms/Field";

interface Props {
  token: string;
  html: string;
  documentSha256: string;
  acknowledgments: { key: string; label: string }[];
  maskedEmail: string;
}

export function SignForm({ token, html, documentSha256, acknowledgments, maskedEmail }: Props) {
  const docRef = useRef<HTMLDivElement>(null);
  const [scrolledAt, setScrolledAt] = useState<string | null>(null);
  const [acks, setAcks] = useState<Record<string, string>>({});
  const [name, setName] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  // Unlock only after the reader reaches the end. Works with mouse, touch and keyboard
  // (the container is focusable, so arrows / Page Down / End scroll it).
  useEffect(() => {
    const el = docRef.current;
    if (!el) return;
    const check = () => {
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 24) setScrolledAt((v) => v ?? new Date().toISOString());
    };
    check();
    el.addEventListener("scroll", check, { passive: true });
    return () => el.removeEventListener("scroll", check);
  }, []);

  const allAcked = acknowledgments.every((a) => acks[a.key]);
  const ready = !!scrolledAt && allAcked && name.trim().length >= 3 && /^\d{6}$/.test(otp);

  async function requestOtp() {
    setBusy(true); setError(null);
    const r = await postJson(`/api/sign/${token}/otp`, {});
    setBusy(false);
    if (r.ok) setOtpSent(true); else setError(String(r.data.error ?? "Could not send a code"));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) return;
    setBusy(true); setError(null);
    const r = await postJson(`/api/sign/${token}`, {
      typedName: name.trim(), otp, documentSha256, acknowledgments: acks, scrollCompletedAt: scrolledAt,
      signingIntent: `I, ${name.trim()}, intend to sign this agreement electronically.`,
    });
    setBusy(false);
    if (r.ok) setDone(String(r.data.recordSha ?? "")); else setError(String(r.data.error ?? "Signing failed"));
  }

  if (done) {
    return (
      <div role="status" className="card mt-8 p-8">
        <h2 className="font-display text-2xl text-white">Thank you — your signature is recorded</h2>
        <p className="mt-3 text-ink/90">VentureCape will review and countersign. The agreement becomes effective only after countersignature and confirmation of any required corporate approvals.</p>
        <p className="mt-3 break-all font-mono text-xs text-muted">Signature record SHA-256: {done}</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-8 space-y-6" noValidate>
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <a className="text-gold-light underline" href={`/api/sign/${token}/document`} download>Download this exact version (.md)</a>
        <span className="font-mono text-xs text-muted">SHA-256 {documentSha256.slice(0, 20)}…</span>
      </div>
      <div
        ref={docRef}
        tabIndex={0}
        role="document"
        aria-label="Agreement text. Scroll to the end to continue."
        data-testid="agreement-scroll"
        className="prose-vc h-[60vh] overflow-y-auto rounded-xl border border-white/15 bg-black/30 p-6"
        dangerouslySetInnerHTML={{ __html: html }}
      />
      <p aria-live="polite" className="text-sm text-muted">{scrolledAt ? "You have reached the end of the document." : "Scroll to the end of the document to unlock signing."}</p>

      <fieldset disabled={!scrolledAt} className="space-y-3 disabled:opacity-50">
        <legend className="mb-2 font-display text-xl text-white">Acknowledgments</legend>
        {acknowledgments.map((a) => (
          <label key={a.key} className="flex items-start gap-3 text-sm">
            <input type="checkbox" className="mt-1" checked={!!acks[a.key]}
              onChange={(e) => setAcks((s) => { const n = { ...s }; if (e.target.checked) n[a.key] = new Date().toISOString(); else delete n[a.key]; return n; })} />
            <span>{a.label}</span>
          </label>
        ))}
      </fieldset>

      <fieldset disabled={!scrolledAt || !allAcked} className="space-y-4 disabled:opacity-50">
        <legend className="mb-2 font-display text-xl text-white">Sign</legend>
        <div>
          <label htmlFor="typed-name" className="field-label">Type your full legal name</label>
          <input id="typed-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className="field-input" />
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <button type="button" onClick={requestOtp} disabled={busy} className="btn-outline">{otpSent ? "Resend code" : "Email me a verification code"}</button>
          {otpSent && <span className="text-sm text-muted">Code sent to {maskedEmail}. It expires in 10 minutes.</span>}
        </div>
        <div>
          <label htmlFor="otp" className="field-label">Verification code</label>
          <input id="otp" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" className="field-input !w-40" />
        </div>
      </fieldset>

      {error && <p role="alert" className="field-error">{error}</p>}
      <button type="submit" disabled={!ready || busy} className="btn-gold" data-testid="sign-submit">Sign agreement</button>
    </form>
  );
}
