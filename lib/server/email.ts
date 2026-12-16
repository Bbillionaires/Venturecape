import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { env } from "./env";

export class EmailNotConfiguredError extends Error {
  constructor() { super("Email delivery is not configured"); this.name = "EmailNotConfiguredError"; }
}

export function isEmailConfigured() {
  return env.emailProvider !== "none" && !!env.emailFrom;
}

export function emailProviderLabel(): string {
  switch (env.emailProvider) {
    case "smtp": return `SMTP (${env.smtp.host})`;
    case "resend": return "Resend";
    default: return "none";
  }
}

let transport: Transporter | null = null;
function smtpTransport() {
  if (!transport) {
    const { host, port, user, password } = env.smtp;
    transport = nodemailer.createTransport({
      host,
      port,
      secure: port === 465, // 587 upgrades with STARTTLS (required below)
      requireTLS: port !== 465,
      auth: { user, pass: password },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
      // Message content is plain text built by the server; never let the
      // library read local files or fetch URLs while building a message.
      disableFileAccess: true,
      disableUrlAccess: true,
    });
  }
  return transport;
}

/**
 * Sends a transactional plain-text email. Providers:
 *  - SMTP (Google Workspace: smtp.gmail.com:465 with an app password, or
 *    smtp-relay.gmail.com) when SMTP_HOST/SMTP_USER/SMTP_PASSWORD are set;
 *  - otherwise Resend's HTTP API when RESEND_API_KEY is set.
 * In development without a provider the message is printed to the server
 * console; in production an unconfigured provider is an error (never
 * silently dropped).
 */
export async function sendEmail(to: string, subject: string, text: string): Promise<void> {
  if (/[\r\n]/.test(to) || /[\r\n]/.test(subject)) throw new Error("Invalid email header value");
  if (!isEmailConfigured()) {
    if (env.isProduction) throw new EmailNotConfiguredError();
    console.info(`[dev-email] to=${to.replace(/(.).*@/, "$1***@")} subject=${subject}\n${text}`);
    return;
  }
  if (env.emailProvider === "smtp") {
    await smtpTransport().sendMail({ from: env.emailFrom!, to, subject, text });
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
