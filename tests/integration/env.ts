// Per-file setup: point the server layer at the test database.
if (process.env.TEST_DATABASE_URL) {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  process.env.APP_SECRET ||= "integration-test-secret-0123456789abcdef";
  process.env.DATA_ENCRYPTION_KEY ||= Buffer.alloc(32, 7).toString("base64");
  delete process.env.RESEND_API_KEY;
  delete process.env.OPENAI_API_KEY;
  process.env.FX_PROVIDER = "none";
}
export const hasDb = !!process.env.TEST_DATABASE_URL;
