import { defineConfig } from "@playwright/test";

// Testler aynı veritabanını değiştirir; dosya adı sırasıyla tek tek çalışır. Sunucuyu `npm run test:e2e` açar.
export default defineConfig({
  testDir: "e2e",
  testMatch: "*.e2e.ts",
  workers: 1,
  reporter: [["list"]],
  timeout: 60_000,
  use: {
    baseURL: process.env.E2E_URL ?? "http://127.0.0.1:18080",
    viewport: { width: 1366, height: 900 },
    locale: "tr-TR",
    timezoneId: "Europe/Istanbul"
  }
});
