import { defineConfig, devices } from "@playwright/test";

/**
 * E2E-сценарії покупця. За замовчуванням — проти `npm run dev` на :3000
 * (якщо він уже запущений, тести використають його). Інша адреса:
 *   E2E_BASE_URL=https://… npm run test:e2e
 * Тести не створюють замовлень; кошик гостя прибирають за собою.
 */
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3000";

export default defineConfig({
  testDir: "./e2e",
  // Dev-сервер компілює сторінки при першому запиті — даємо час
  timeout: 120_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    locale: "pl-PL",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: "npm run dev",
        url: baseURL,
        reuseExistingServer: true,
        timeout: 180_000,
      },
});
