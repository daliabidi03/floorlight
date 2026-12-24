import { availableParallelism } from "node:os";

import { defineConfig, devices } from "@playwright/test";

/**
 * Tests de bout en bout.
 * - Par défaut : construit l'interface et la sert avec « vite preview » (aucun service démarré).
 * - Avec E2E_BASE_URL (ex. https://localhost:5443 après « task up » et « task seed ») : teste la
 *   plateforme complète. En CI, le certificat HTTPS est autosigné (pas de mkcert, ADR-005 §3) :
 *   il est accepté ici. Sur un poste, celui de « task cert » est reconnu par le système.
 */
const STACK_URL = process.env.E2E_BASE_URL;
const PREVIEW_URL = "http://localhost:5174";
/** Le port 9 (« discard ») est fermé : le relais de l'aperçu y échoue tout de suite. */
const ISOLATED_GATEWAY_URL = "http://127.0.0.1:9";
const isContinuousIntegration = process.env.CI !== undefined;
/** Valeur par défaut de Playwright : un navigateur pour deux cœurs (1 en CI, sur 2 processeurs). */
const DEFAULT_WORKERS = Math.max(1, Math.floor(availableParallelism() / 2));
/**
 * Un seul navigateur sur la plateforme réelle, comme en CI. Ils tournent sur la même machine que ses
 * conteneurs. Mesuré le 05/11/2026 sur un poste à 10 cœurs, avec une base bien remplie : à 2, 30
 * parcours sur 147 échouaient au premier essai (504, charge 29) et l'ensemble durait 37 minutes ; à
 * 1, 2 échecs sans lien avec la charge, en 30 minutes.
 */
const MAX_STACK_WORKERS = 1;
/**
 * Navigateurs en parallèle pour l'interface seule : 3 au plus. Mesuré le 03/11/2026 sur un poste à
 * 10 cœurs où la plateforme tourne aussi : à 5, la charge montait de 50 à 110 et un test lourd de
 * la page Découvrir (planète, défilement mesuré) échouait à chaque passage, jamais le même ; à 3,
 * 167 tests sur 167 dans le même temps (2,4 min), charge 16. La CI n'en a qu'un (2 processeurs).
 */
const MAX_INTERFACE_WORKERS = 3;
const DESKTOP = { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } };
/** La mesure des temps de réponse de l'API, lancée seule avant les autres parcours. */
const LATENCY_SPEC = /api-latency\.spec\.ts$/;
/**
 * Les requêtes par page et la navigation rapide (NFR-01, ADR-094), lancées seules après tous les
 * autres parcours : à côté d'eux, elles compteraient aussi leurs requêtes sur les mêmes comptes.
 */
const REQUEST_BUDGET_SPEC = /request-budget\.spec\.ts$/;

export default defineConfig({
  testDir: "./e2e",
  outputDir: process.env.PLAYWRIGHT_OUTPUT_DIR ?? "test-results",
  fullyParallel: true,
  forbidOnly: isContinuousIntegration,
  // Sur la plateforme réelle, un parcours enchaîne inscription, ordres, contrôles d'accessibilité
  // et captures : les 30 s et 5 s par défaut ne tiennent pas sur la machine de la CI (24/12/2026)
  ...(STACK_URL === undefined ? {} : { timeout: 90_000, expect: { timeout: 10_000 } }),
  retries: isContinuousIntegration ? 1 : 0,
  workers: Math.min(
    STACK_URL === undefined ? MAX_INTERFACE_WORKERS : MAX_STACK_WORKERS,
    DEFAULT_WORKERS,
  ),
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: STACK_URL ?? PREVIEW_URL,
    locale: "fr-FR",
    timezoneId: "Africa/Tunis",
    trace: "retain-on-failure",
    ignoreHTTPSErrors: STACK_URL !== undefined,
  },
  // Sur la plateforme réelle :
  // - la mesure des temps de réponse (NFR-01) passe d'abord, seule : lancée à côté des autres
  //   parcours, elle mesurait aussi leur charge (constaté le 31/10/2026 : 95e centile de la route du
  //   risque à 323 ms en parallèle, 148 ms seule). En CI, c'est déjà le premier fichier, sur un seul
  //   navigateur : son relevé de référence a été pris ainsi ;
  // - les parcours du compte administrateur partagent son quota : un à la fois (ADMIN_ACCOUNT,
  //   e2e/session.ts) ; les autres comptes restent en parallèle ;
  // - les requêtes par page passent en dernier, seules (REQUEST_BUDGET_SPEC).
  projects:
    STACK_URL === undefined
      ? [{ name: "chromium", use: DESKTOP }]
      : [
          { name: "latency", use: DESKTOP, testMatch: LATENCY_SPEC },
          {
            name: "chromium",
            use: DESKTOP,
            grepInvert: /@admin/,
            testIgnore: [LATENCY_SPEC, REQUEST_BUDGET_SPEC],
            dependencies: ["latency"],
          },
          {
            name: "chromium-admin",
            use: DESKTOP,
            grep: /@admin/,
            workers: 1,
            testIgnore: [LATENCY_SPEC, REQUEST_BUDGET_SPEC],
            dependencies: ["latency"],
          },
          {
            name: "request-budget",
            use: DESKTOP,
            testMatch: REQUEST_BUDGET_SPEC,
            workers: 1,
            dependencies: ["chromium", "chromium-admin"],
          },
        ],
  ...(STACK_URL === undefined
    ? {
        webServer: {
          command: "npm run build && npm run preview",
          url: PREVIEW_URL,
          reuseExistingServer: !isContinuousIntegration,
          timeout: 180_000,
          // Interface seule : une route non simulée ne doit jamais atteindre une plateforme
          // démarrée. Le vrai gateway répondait 401 au jeton factice, la session se relançait sans
          // fin et la page n'était jamais au repos (thème, 12/11/2026). Un port fermé rend 502.
          env: { GATEWAY_URL: ISOLATED_GATEWAY_URL },
        },
      }
    : {}),
});
