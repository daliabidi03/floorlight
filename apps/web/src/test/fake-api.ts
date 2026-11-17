import { vi } from "vitest";

import { ALL_SCREENS } from "@/app/navigation";
import type { AccountResponse } from "@/shared/lib/api/generated/core-api";
import { rememberSessionHint } from "@/shared/lib/session-hint";

import glossary from "./fixtures/glossary.json";
import { jsonResponse } from "./render";

/** Réponse simulée à un appel « MÉTHODE /chemin » (sans les paramètres de requête). */
/** Réponse d'une route ; une promesse laisse la requête en cours tant que le test ne la résout pas. */
export type FakeHandler = (init: RequestInit | undefined, url: URL) => Response | Promise<Response>;

/** Toutes les permissions que l'interface utilise : celles des écrans et des actions d'administration. */
export const EVERY_PERMISSION = [
  ...new Set([
    ...ALL_SCREENS.flatMap((screen) =>
      screen.permission === undefined ? [] : [screen.permission].flat(),
    ),
    "user:manage",
    "audit:verify",
  ]),
];

export const TRADER_PERMISSIONS = [
  "market:read",
  "order:place",
  "portfolio:manage",
  "strategy:run",
  "ai:use",
  "academy:learn",
  "game_room:play",
  "arena:compete",
  // Lire les stress tests publiés (V91, EXT-138), comme chaque rôle
  "stress_results:read",
  // Lire les portefeuilles modèles et politiques publiés (V93, EXT-145)
  "structuring:read",
];

/** Les permissions du formateur (migration V90) : il suit les apprenants, il ne joue ni ne concourt. */
export const INSTRUCTOR_PERMISSIONS = [
  "market:read",
  "academy:learn",
  "learner_progress:read",
  "learning_content:manage",
  "market_scenario:manage",
  "competition:manage",
  "stress_results:read",
  "structuring:read",
];

/** Les permissions de l'analyste de risque (migration V90) : ni ordre, ni portefeuille, ni jeu. */
export const ANALYST_PERMISSIONS = [
  "market:read",
  "strategy:run",
  "ai:use",
  "academy:learn",
  "stress_test:run",
  "actuarial:use",
  "stress_results:read",
  "structuring:manage",
  "structuring:read",
];

export function fakeAccount(overrides: Partial<AccountResponse> = {}): AccountResponse {
  return {
    id: "11111111-2222-3333-4444-555555555555",
    email: "admin@floorlight.test",
    displayName: "Admin (démo)",
    accountType: "COLLABORATOR",
    status: "ACTIVE",
    roles: ["ADMIN"],
    permissions: EVERY_PERMISSION,
    isTotpEnabled: false,
    isLocked: false,
    isDemo: false,
    isExampleAccount: false,
    lockedUntil: null,
    failedLoginCount: 0,
    createdAt: "2026-10-27T08:00:00Z",
    lastLoginAt: "2026-10-27T09:00:00Z",
    ...overrides,
  };
}

type SessionRoute =
  | "POST /api/v1/auth/refresh"
  | "GET /api/v1/me"
  | "GET /api/v1/me/preferences"
  | "GET /api/v1/me/permissions";

/**
 * Réponses d'une session ouverte pour ce compte : renouvellement du jeton, profil, préférences.
 * Le navigateur simulé a déjà ouvert une session (indice de session présent).
 */
export function sessionHandlers(account: AccountResponse): Record<SessionRoute, FakeHandler> {
  rememberSessionHint();
  return {
    "POST /api/v1/auth/refresh": () =>
      jsonResponse(200, {
        accessToken: "jeton-de-test",
        accessTokenExpiresAt: "2026-10-27T10:00:00Z",
      }),
    "GET /api/v1/me": () => jsonResponse(200, account),
    // « Mes droits » (EXT-125) : la description vient du catalogue du serveur
    "GET /api/v1/me/permissions": () =>
      jsonResponse(
        200,
        [...account.permissions].sort().map((code) => ({ code, description: `Droit ${code}` })),
      ),
    "GET /api/v1/me/preferences": () =>
      jsonResponse(200, {
        theme: null,
        referenceCurrency: "USD",
        timezone: "Africa/Tunis",
      }),
  };
}

/** Pas de session : le renouvellement est refusé (cookie absent ou expiré). */
export const ANONYMOUS_HANDLERS: Record<string, FakeHandler> = {
  "POST /api/v1/auth/refresh": () =>
    jsonResponse(401, { status: 401, code: "SESSION_EXPIRED", detail: "Votre session a expiré." }),
};

/**
 * Remplace fetch par une fausse plateforme : chaque appel connu reçoit sa réponse, les autres
 * échouent comme si le réseau était coupé. Renvoie l'espion pour vérifier les appels.
 */
export function stubPlatform(handlers: Record<string, FakeHandler>) {
  // Le glossaire central (bulles « C'est quoi ? ») répond toujours, sauf s'il est remplacé
  const withGlossary: Record<string, FakeHandler> = {
    "GET /api/v1/glossary": () => jsonResponse(200, glossary),
    ...handlers,
  };
  const fetchSpy = vi.fn((input: string, init?: RequestInit) => {
    const url = new URL(input, "http://localhost");
    const handler = withGlossary[`${init?.method ?? "GET"} ${url.pathname}`];
    return handler === undefined
      ? Promise.reject(new TypeError("Failed to fetch"))
      : Promise.resolve(handler(init, url));
  });
  vi.stubGlobal("fetch", fetchSpy);
  return fetchSpy;
}

/** Corps JSON envoyé dans un appel simulé (les écrans envoient toujours du JSON en texte). */
export function sentJson(init: RequestInit | undefined): unknown {
  return typeof init?.body === "string" ? JSON.parse(init.body) : null;
}
