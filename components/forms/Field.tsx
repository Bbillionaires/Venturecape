"use client";

import { useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";

type Common = { label: string; name: string; error?: string; hint?: ReactNode; required?: boolean };

export function TextField({ label, name, error, hint, required, ...rest }: Common & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="field-label">{label}{required && <span className="text-gold" aria-hidden="true"> *</span>}</label>
      <input id={id} name={name} required={required} aria-invalid={!!error} aria-describedby={`${id}-h ${id}-e`} className="field-input" {...rest} />
      {hint && <p id={`${id}-h`} className="field-hint">{hint}</p>}
      {error && <p id={`${id}-e`} className="field-error" role="alert">{error}</p>}
    </div>
  );
}

export function TextArea({ label, name, error, hint, required, ...rest }: Common & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="field-label">{label}{required && <span className="text-gold" aria-hidden="true"> *</span>}</label>
      <textarea id={id} name={name} required={required} rows={5} aria-invalid={!!error} aria-describedby={`${id}-h ${id}-e`} className="field-input" {...rest} />
      {hint && <p id={`${id}-h`} className="field-hint">{hint}</p>}
      {error && <p id={`${id}-e`} className="field-error" role="alert">{error}</p>}
    </div>
  );
}

export function SelectField({ label, name, error, hint, required, children, ...rest }: Common & { children: ReactNode } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="field-label">{label}{required && <span className="text-gold" aria-hidden="true"> *</span>}</label>
      <select id={id} name={name} required={required} aria-invalid={!!error} aria-describedby={`${id}-h ${id}-e`} className="field-input" {...rest}>{children}</select>
      {hint && <p id={`${id}-h`} className="field-hint">{hint}</p>}
      {error && <p id={`${id}-e`} className="field-error" role="alert">{error}</p>}
    </div>
  );
}

export function Honeypot() {
  return (
    <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
      <label>Leave this empty<input type="text" name="website" tabIndex={-1} autoComplete="off" /></label>
    </div>
  );
}

export type FieldErrors = Record<string, string>;

export async function postJson(url: string, body: unknown): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  let data: Record<string, unknown> = {};
  try { data = await res.json(); } catch {}
  return { ok: res.ok, status: res.status, data };
}

export function fieldErrorsFrom(data: Record<string, unknown>): FieldErrors {
  const out: FieldErrors = {};
  for (const f of (data.fields as { path: string; message: string }[] | undefined) ?? []) if (!out[f.path]) out[f.path] = f.message;
  return out;
}
