import "server-only";
import { env } from "./env";

export class EmailNotConfiguredError extends Error {
  constructor() { super("Email delivery is not configured"); this.name = "EmailNotConfiguredError"; }
}

export function isEmailConfigured() {
  return !!(env.resendKey && env.emailFrom);
}

/**
 * Sends transactional email via Resend's HTTP API. In development without a
 * provider the message is printed to the server console instead; in
 * production an unconfigured provider is an error (never silently dropped).
 */
export async function sendEmail(to: string, subject: string, text: string): Promise<void> {
  if (!isEmailConfigured()) {
    if (env.isProduction) throw new EmailNotConfiguredError();
    console.info(`[dev-email] to=${to.replace(/(.).*@/, "$1***@")} subject=${subject}\n${text}`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.resendKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env.emailFrom, to: [to], subject, text }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Email provider error ${res.status}`);
}
