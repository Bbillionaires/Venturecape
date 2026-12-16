import { z } from "zod";
import { isValidCountryCode } from "@/lib/countries";

/** Plain text: trimmed, length-bounded, control characters stripped. */
export const text = (min: number, max: number) =>
  z.string().transform((s) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim()).pipe(z.string().min(min).max(max));
export const optionalText = (max: number) => text(0, max).optional().transform((v) => (v ? v : undefined));
export const countryCode = z.string().refine(isValidCountryCode, "Select a valid country");
export const currencyCode = z.string().regex(/^[A-Z]{3}$/, "Use a 3-letter ISO currency code");
/** Money as a decimal string (no floats on the wire). */
export const money = z
  .union([z.string(), z.number()])
  .transform((v) => String(v).replace(/[,\s$]/g, ""))
  .pipe(z.string().regex(/^-?\d{1,15}(\.\d{1,2})?$/, "Enter an amount with at most 2 decimal places"));
export const nonNegativeMoney = money.refine((v) => !v.startsWith("-"), "Cannot be negative");
