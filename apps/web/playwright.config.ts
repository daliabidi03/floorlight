import { defineConfig, devices } from "@playwright/test";

/**
 * Tests de bout en bout.
 * - Par défaut : construit l'interface et la sert avec « vite preview » (aucun service démarré).
 * - Avec E2E_BASE_URL (ex. https://localhost:5443 après « task up » et « task seed ») : teste la
 *   plateforme complète ; le certificat HTTPS local est autosigné, il est accepté ici.
 */
const STACK_URL = process.env.E2E_BASE_URL;
const PREVIEW_URL = "http://localhost:5174";
const isContinuousIntegration = process.env.CI !== undefined;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: isContinuousIntegration,
  retries: isContinuousIntegration ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: STACK_URL ?? PREVIEW_URL,
    locale: "fr-FR",
    timezoneId: "Africa/Tunis",
    trace: "retain-on-failure",
    ignoreHTTPSErrors: STACK_URL !== undefined,
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
  ],
  ...(STACK_URL === undefined
    ? {
        webServer: {
          command: "npm run build && npm run preview",
          url: PREVIEW_URL,
          reuseExistingServer: !isContinuousIntegration,
          timeout: 180_000,
        },
      }
    : {}),
});
