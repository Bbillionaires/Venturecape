import "server-only";

export const env = {
  get databaseUrl() { return process.env.DATABASE_URL || null; },
  get isProduction() { return process.env.NODE_ENV === "production"; },
  get appUrl() { return (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, ""); },
  get openaiKey() { return process.env.OPENAI_API_KEY || null; },
  get openaiModel() { return process.env.OPENAI_MODEL || "gpt-5"; },
  get contentPreview() { return process.env.CONTENT_PREVIEW === "1"; },
  get fxProvider() { return (process.env.FX_PROVIDER || "none") as "none" | "ecb"; },
  /** SMTP (e.g. Google Workspace) takes precedence over Resend when both are set. */
  get emailProvider(): "smtp" | "resend" | "none" {
    if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD) return "smtp";
    return process.env.RESEND_API_KEY ? "resend" : "none";
  },
  get smtp() {
    return {
      host: process.env.SMTP_HOST || "",
      port: Number(process.env.SMTP_PORT || 465),
      user: process.env.SMTP_USER || "",
      password: process.env.SMTP_PASSWORD || "",
    };
  },
  /** One-time code for creating the first owner account at /admin/setup (>= 32 chars). */
  get setupToken() {
    const t = process.env.SETUP_TOKEN || "";
    return t.length >= 32 ? t : null;
  },
  /** When "1", every page is noindex (staging/preview deployments). */
  get siteNoindex() { return process.env.SITE_NOINDEX === "1"; },
  get resendKey() { return process.env.RESEND_API_KEY || null; },
  get emailFrom() { return process.env.EMAIL_FROM || null; },
  /** 32-byte base64 key for AES-256-GCM field encryption. */
  get encryptionKey() { return process.env.DATA_ENCRYPTION_KEY || null; },
  /** Secret for HMACs (IP hashing, audit chain). */
  get appSecret() {
    const s = process.env.APP_SECRET;
    if (!s || s.length < 32) {
      if (process.env.NODE_ENV === "production") throw new Error("APP_SECRET (>=32 chars) is required in production");
      return "dev-only-insecure-secret-change-me-0123456789";
    }
    return s;
  },
};
