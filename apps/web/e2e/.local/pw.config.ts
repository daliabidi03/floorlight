import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: ".",
  outputDir: "../../../../../pwout",
  workers: 2,
  fullyParallel: true,
  reporter: [["line"]],
  timeout: 55000,
  use: {
    ...devices["Desktop Chrome"],
    baseURL: "http://localhost:5183",
    locale: "fr-FR",
    timezoneId: "Africa/Tunis",
    trace: "off",
    viewport: { width: 1440, height: 900 },
  },
});
