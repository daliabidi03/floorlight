import { afterEach, describe, expect, it, vi } from "vitest";

import { hasSessionHint, rememberSessionHint } from "@/shared/lib/session-hint";
import { useSessionStore } from "@/shared/lib/session-store";
import { jsonResponse } from "@/test/render";

import { ApiError, httpClient } from "./http-client";
import { refreshAccessToken } from "./session-refresh";

type FetchMock = ReturnType<typeof vi.fn<(url: string, init: RequestInit) => Promise<Response>>>;

function authorizationOf(fetchMock: FetchMock, callIndex: number): string | null {
  return new Headers(fetchMock.mock.calls[callIndex]?.[1].headers).get("Authorization");
}

/** Fausse plateforme : /refresh donne « jeton-neuf » ; /me exige ce jeton-là (l'ancien a expiré). */
function platformWithExpiredToken(isRefreshAllowed = true): FetchMock {
  const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>((url, init) => {
    if (url === "/api/v1/auth/refresh") {
      return Promise.resolve(
        isRefreshAllowed
          ? jsonResponse(200, {
              accessToken: "jeton-neuf",
              accessTokenExpiresAt: "2026-10-27T10:00:00Z",
            })
          : jsonResponse(401, { code: "SESSION_EXPIRED", detail: "Votre session a expiré." }),
      );
    }
    const isFresh = new Headers(init.headers).get("Authorization") === "Bearer jeton-neuf";
    return Promise.resolve(
      isFresh
        ? jsonResponse(200, { displayName: "Yasmine" })
        : jsonResponse(401, { code: "UNAUTHENTICATED" }),
    );
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("session dans le client HTTP (ADR-005 §1)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("envoie le jeton d'accès de la session", async () => {
    const fetchMock = platformWithExpiredToken();
    useSessionStore.getState().startSession("jeton-neuf");

    await httpClient("/api/v1/me", { method: "GET" });

    expect(authorizationOf(fetchMock, 0)).toBe("Bearer jeton-neuf");
  });

  it("n'envoie jamais de jeton aux routes d'authentification", async () => {
    const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(() =>
      Promise.resolve(jsonResponse(202, { message: "ok" })),
    );
    vi.stubGlobal("fetch", fetchMock);
    useSessionStore.getState().startSession("jeton-quelconque");

    await httpClient("/api/v1/auth/register", { method: "POST", body: "{}" });

    expect(authorizationOf(fetchMock, 0)).toBeNull();
  });

  it("renouvelle un jeton expiré puis rejoue la requête une seule fois", async () => {
    const fetchMock = platformWithExpiredToken();
    useSessionStore.getState().startSession("jeton-expire");

    const result = await httpClient<{ data: { displayName: string } }>("/api/v1/me", {
      method: "GET",
    });

    expect(result.data.displayName).toBe("Yasmine");
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/api/v1/me",
      "/api/v1/auth/refresh",
      "/api/v1/me",
    ]);
    expect(useSessionStore.getState().accessToken).toBe("jeton-neuf");
  });

  it("partage un seul renouvellement entre des requêtes simultanées", async () => {
    const fetchMock = platformWithExpiredToken();
    useSessionStore.getState().startSession("jeton-expire");

    await Promise.all([
      httpClient("/api/v1/me", { method: "GET" }),
      httpClient("/api/v1/me", { method: "GET" }),
      httpClient("/api/v1/me", { method: "GET" }),
    ]);

    expect(fetchMock.mock.calls.filter(([url]) => url === "/api/v1/auth/refresh")).toHaveLength(1);
  });

  it("ferme la session si le renouvellement est refusé, et transmet l'erreur 401", async () => {
    platformWithExpiredToken(false);
    useSessionStore.getState().startSession("jeton-expire");

    const failure = httpClient("/api/v1/me", { method: "GET" });

    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toMatchObject({ status: 401 });
    expect(useSessionStore.getState()).toMatchObject({ status: "anonymous", accessToken: null });
    expect(hasSessionHint()).toBe(false); // le serveur a dit non : plus de session à redemander
  });

  it("garde l'indice de session quand le renouvellement n'obtient aucune réponse", async () => {
    // Plateforme injoignable, ou requête interrompue par un rechargement de la page : la session
    // existe peut-être encore. Le prochain chargement doit la redemander, pas renvoyer à la
    // connexion (défaut constaté en Phase 3 sur la plateforme réelle).
    rememberSessionHint();
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new TypeError("Failed to fetch"))),
    );

    expect(await refreshAccessToken()).toBeNull();

    expect(useSessionStore.getState()).toMatchObject({ status: "anonymous", accessToken: null });
    expect(hasSessionHint()).toBe(true);
  });
});
