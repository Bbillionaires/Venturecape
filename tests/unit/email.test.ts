import { afterEach, describe, expect, it } from "vitest";
import { env } from "@/lib/server/env";
import { emailProviderLabel, isEmailConfigured, sendEmail } from "@/lib/server/email";

const KEYS = ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD", "RESEND_API_KEY", "EMAIL_FROM"] as const;
const saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));
afterEach(() => { for (const k of KEYS) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; } });
function clear() { for (const k of KEYS) delete process.env[k]; }

describe("email provider selection", () => {
  it("is unconfigured without a provider or sender", () => {
    clear();
    expect(env.emailProvider).toBe("none");
    expect(isEmailConfigured()).toBe(false);
    process.env.SMTP_HOST = "smtp.gmail.com"; process.env.SMTP_USER = "a@example.test"; process.env.SMTP_PASSWORD = "x";
    expect(isEmailConfigured()).toBe(false); // EMAIL_FROM still missing
  });
  it("prefers Google Workspace SMTP over Resend", () => {
    clear();
    process.env.RESEND_API_KEY = "re_test"; process.env.EMAIL_FROM = "VentureCape <a@example.test>";
    expect(env.emailProvider).toBe("resend");
    process.env.SMTP_HOST = "smtp.gmail.com"; process.env.SMTP_USER = "a@example.test"; process.env.SMTP_PASSWORD = "x";
    expect(env.emailProvider).toBe("smtp");
    expect(env.smtp.port).toBe(465);
    expect(emailProviderLabel()).toBe("SMTP (smtp.gmail.com)");
    expect(isEmailConfigured()).toBe(true);
  });
  it("rejects header injection in recipient or subject", async () => {
    clear();
    await expect(sendEmail("a@example.test\r\nBcc: x@example.test", "s", "t")).rejects.toThrow(/Invalid/);
    await expect(sendEmail("a@example.test", "s\nBcc: x", "t")).rejects.toThrow(/Invalid/);
  });
});
