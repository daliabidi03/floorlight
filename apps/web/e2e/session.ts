import { expect, type Page } from "@playwright/test";

/** Plateforme réelle (task up) si E2E_BASE_URL est défini ; sinon interface seule, API simulée. */
export const isAgainstRunningStack = process.env.E2E_BASE_URL !== undefined;

/**
 * Raison de réserver un test à l'interface seule : il vérifie la structure de l'interface (clavier,
 * affichage, barre latérale), identique avec l'API simulée. Sur la plateforme réelle, chacun de ces
 * tests demanderait une vraie connexion, au-delà du quota de connexions par adresse IP (ADR-005 §6).
 * Ils tournent à chaque exécution de la CI ; les parcours réels sont dans identity.spec.ts.
 */
export const INTERFACE_STRUCTURE_ONLY =
  "Structure de l'interface, vérifiée avec l'API simulée (CI) ; parcours réels dans identity.spec.ts.";

/** Mot de passe des comptes de démonstration (task seed), lu dans .env par « task test:e2e:stack ». */
const DEMO_PASSWORD = process.env.DEMO_ACCOUNTS_PASSWORD ?? "";

const ADMIN_PERMISSIONS = [
  "market:read",
  "order:place",
  "portfolio:manage",
  "strategy:run",
  "ai:use",
  "academy:learn",
  "arena:compete",
  "stress_test:run",
  "actuarial:use",
  "learning_content:manage",
  "competition:manage",
  "market_scenario:manage",
  "learner_progress:read",
  "user:read",
  "user:manage",
  "audit:read",
  "audit:verify",
  "market_data:manage",
  "simulation_settings:manage",
  "ai_model:manage",
  "ai_data:manage",
  "stress_scenario:manage",
  "results:read",
  "statistics:read",
  "supervision:read",
];

/**
 * Session simulée d'un administrateur : renouvellement du jeton, profil, préférences. Les
 * préférences enregistrées sont relues ensuite, comme le ferait le serveur.
 */
async function mockAdminSession(page: Page): Promise<void> {
  let savedPreferences = {
    theme: "DARK",
    interfaceMode: "DISCOVERY",
    isColorblindPalette: false,
    referenceCurrency: "USD",
    timezone: "Africa/Tunis",
  };
  // Ce navigateur a déjà ouvert une session : l'interface demande donc à la renouveler
  await page.addInitScript(() => {
    localStorage.setItem("floorlight.session", "1");
  });
  await page.route("**/api/v1/auth/refresh", (route) =>
    route.fulfill({
      json: { accessToken: "jeton-e2e", accessTokenExpiresAt: "2099-01-01T00:00:00Z" },
    }),
  );
  await page.route("**/api/v1/me", (route) =>
    route.fulfill({
      json: {
        id: "11111111-2222-3333-4444-555555555555",
        email: "admin@floorlight.test",
        displayName: "Admin (démo)",
        accountType: "COLLABORATOR",
        status: "ACTIVE",
        roles: ["ADMIN"],
        permissions: ADMIN_PERMISSIONS,
        isTotpEnabled: false,
        isLocked: false,
        lockedUntil: null,
        failedLoginCount: 0,
        createdAt: "2026-10-27T08:00:00Z",
        lastLoginAt: "2026-10-27T09:00:00Z",
      },
    }),
  );
  await mockMarketData(page);
  // WebSocket simulé : la connexion s'ouvre sans serveur STOMP, donc sans cotation en direct
  // (les parcours réels, eux, utilisent le vrai WebSocket : realtime.spec.ts).
  await page.routeWebSocket("**/ws", () => undefined);
  await page.route("**/api/v1/me/preferences", async (route) => {
    if (route.request().method() === "PUT") {
      savedPreferences = route.request().postDataJSON() as typeof savedPreferences;
    }
    await route.fulfill({ json: savedPreferences });
  });
}

/** Extrait du catalogue du moteur de marché, pour l'interface seule (API simulée). */
const INTERFACE_MARKETS = [
  {
    code: "NYSE",
    name: "New York Stock Exchange",
    timezone: "America/New_York",
    sessionState: "OPEN",
    nextChangeAt: "2099-01-01T00:00:00Z",
    nextSessionState: "CLOSED",
    sessions: [{ opens: "MON 09:30", closes: "MON 16:00", preOpenMinutes: 180 }],
  },
];
const INTERFACE_INSTRUMENTS = [
  {
    symbol: "KO",
    name: "Coca-Cola",
    assetClass: "EQUITY",
    marketCode: "NYSE",
    currency: "USD",
    tickSize: "0.01",
    lotSize: "1",
  },
];

const INTERFACE_COCA_COLA = {
  ...INTERFACE_INSTRUMENTS[0],
  description: "Action : une part du capital de l'entreprise, cotée en bourse.",
  market: INTERFACE_MARKETS[0],
  equity: { sector: "Consommation de base" },
  bond: null,
  currencyPair: null,
  commodity: null,
};

/** Trois journées synthétiques de Coca-Cola, pour le graphique de la fiche actif. */
const INTERFACE_CANDLES = {
  symbol: "KO",
  timeframe: "D1",
  candles: [
    ["2026-10-22", "90.10", "91.20", "89.80", "91.00"],
    ["2026-10-23", "91.00", "91.60", "90.40", "90.70"],
    ["2026-10-26", "90.70", "91.40", "90.50", "91.18"],
  ].map(([day, open, high, low, close]) => ({
    time: `${String(day)}T00:00:00Z`,
    open,
    high,
    low,
    close,
    volume: 15_000_000,
    source: "SYNTHETIC",
  })),
  sources: [
    {
      code: "SYNTHETIC",
      name: "Historique synthétique Floorlight",
      url: null,
      licence: "Généré avec une graine fixe, calibré sur la volatilité réelle",
      retrievedAt: null,
    },
  ],
};

async function mockMarketData(page: Page): Promise<void> {
  await page.route("**/api/v1/market/markets", (route) =>
    route.fulfill({ json: INTERFACE_MARKETS }),
  );
  await page.route("**/api/v1/market/instruments", (route) =>
    route.fulfill({ json: INTERFACE_INSTRUMENTS }),
  );
  await page.route("**/api/v1/market/instruments/KO", (route) =>
    route.fulfill({ json: INTERFACE_COCA_COLA }),
  );
  await page.route(
    (url) => url.pathname.endsWith("/api/v1/market/instruments/KO/candles"),
    (route) => route.fulfill({ json: INTERFACE_CANDLES }),
  );
}

/**
 * Relève les erreurs et avertissements de la console du navigateur (règle d'or 16 : une tranche
 * n'est terminée que si la console reste propre).
 */
export function collectConsoleProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning") {
      problems.push(`${message.type()} : ${message.text()}`);
    }
  });
  page.on("pageerror", (error) => {
    problems.push(`exception : ${error.message}`);
  });
  return problems;
}

/** Connexion réelle avec un compte de démonstration (plateforme démarrée et task seed lancé). */
export async function signIn(page: Page, email: string, password = DEMO_PASSWORD): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.getByRole("navigation", { name: "Navigation principale" })).toBeVisible();
}

/** Ouvre une session d'administrateur : réelle sur la plateforme, simulée sinon. */
export async function openAdminSession(page: Page): Promise<void> {
  if (isAgainstRunningStack) {
    await signIn(page, "admin@floorlight.test");
  } else {
    await mockAdminSession(page);
  }
}
