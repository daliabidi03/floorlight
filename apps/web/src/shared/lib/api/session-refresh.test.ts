import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { hasSessionHint, rememberSessionHint } from "@/shared/lib/session-hint";
import { jsonResponse } from "@/test/render";

/**
 * Renouvellement de la session entre plusieurs onglets (ADR-005 §1, problème n° 6 de la Phase 3).
 * Chaque « onglet » est une copie indépendante des modules (session, renouvellement) ; les onglets
 * partagent le verrou Web Locks (faux, en mémoire) et le canal BroadcastChannel (celui de Node).
 */

type RefreshModule = typeof import("./session-refresh");
type StoreModule = typeof import("../session-store");

interface Tab {
  refreshAccessToken: RefreshModule["refreshAccessToken"];
  session: () => ReturnType<StoreModule["useSessionStore"]["getState"]>;
}

async function openTab(): Promise<Tab> {
  vi.resetModules();
  const { refreshAccessToken } = await import("./session-refresh");
  const { useSessionStore } = await import("../session-store");
  return { refreshAccessToken, session: () => useSessionStore.getState() };
}

const SERVER_WAIT_MS = 3_000;

type LockTask<T> = (lock: { name: string } | null) => Promise<T>;

/**
 * Verrou partagé par les onglets, comme Web Locks : chaque demande attend la fin de la précédente ;
 * avec `ifAvailable`, une demande sur un verrou déjà pris reçoit `null` tout de suite.
 */
function installSharedLock(): void {
  let queue: Promise<unknown> = Promise.resolve();
  let isHeld = false;
  function request<T>(
    name: string,
    optionsOrTask: { ifAvailable?: boolean } | LockTask<T>,
    maybeTask?: LockTask<T>,
  ): Promise<T> {
    const options = typeof optionsOrTask === "function" ? {} : optionsOrTask;
    const task = typeof optionsOrTask === "function" ? optionsOrTask : maybeTask;
    if (task === undefined) {
      throw new Error("tâche manquante");
    }
    if (options.ifAvailable === true && isHeld) {
      return task(null);
    }
    isHeld = true;
    const run = queue.then(async () => {
      isHeld = true;
      try {
        return await task({ name });
      } finally {
        isHeld = false;
      }
    });
    queue = run.catch(() => undefined);
    return run;
  }
  Object.defineProperty(navigator, "locks", { configurable: true, value: { request } });
}

/** Serveur lent : chaque renouvellement attend que le test le libère. */
function slowRefreshServer(answer: () => Promise<Response>) {
  const releases: (() => void)[] = [];
  const fetchMock = vi.fn(
    () =>
      new Promise<Response>((resolve, reject) => {
        releases.push(() => {
          answer().then(resolve, reject);
        });
      }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return {
    fetchMock,
    releaseNext: async () => {
      // Au-delà du délai laissé à l'annonce d'un onglet disparu (1 s)
      await vi.waitFor(
        () => {
          expect(releases.length).toBeGreaterThan(0);
        },
        { timeout: SERVER_WAIT_MS },
      );
      releases.shift()?.();
    },
  };
}

const RENEWED = () =>
  Promise.resolve(
    jsonResponse(200, { accessToken: "jeton-neuf", accessTokenExpiresAt: "2026-10-28T10:00:00Z" }),
  );

describe("renouvellement de la session entre onglets", () => {
  beforeEach(() => {
    rememberSessionHint();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(navigator, "locks");
  });

  it("deux onglets qui renouvellent en même temps : une seule requête, le jeton est partagé", async () => {
    installSharedLock();
    const server = slowRefreshServer(RENEWED);
    const firstTab = await openTab();
    const secondTab = await openTab();

    const first = firstTab.refreshAccessToken();
    const second = secondTab.refreshAccessToken();
    await server.releaseNext();

    expect(await first).toBe("jeton-neuf");
    expect(await second).toBe("jeton-neuf");
    expect(server.fetchMock).toHaveBeenCalledTimes(1);
    expect(secondTab.session()).toMatchObject({
      status: "authenticated",
      accessToken: "jeton-neuf",
    });
  });

  it("un refus du serveur, annoncé par l'autre onglet, ferme aussi la session de celui-ci", async () => {
    installSharedLock();
    const server = slowRefreshServer(() =>
      Promise.resolve(jsonResponse(401, { code: "SESSION_EXPIRED" })),
    );
    const firstTab = await openTab();
    const secondTab = await openTab();

    const first = firstTab.refreshAccessToken();
    const second = secondTab.refreshAccessToken();
    await server.releaseNext();

    expect(await first).toBeNull();
    expect(await second).toBeNull();
    expect(server.fetchMock).toHaveBeenCalledTimes(1);
    expect(secondTab.session().status).toBe("anonymous");
  });

  it("sans réponse du serveur pour le premier onglet, le second renouvelle lui-même", async () => {
    installSharedLock();
    let isFirstRequest = true;
    const server = slowRefreshServer(() => {
      const answer = isFirstRequest ? Promise.reject(new TypeError("Failed to fetch")) : RENEWED();
      isFirstRequest = false;
      return answer;
    });
    const firstTab = await openTab();
    const secondTab = await openTab();

    const first = firstTab.refreshAccessToken();
    const second = secondTab.refreshAccessToken();
    await server.releaseNext();
    await server.releaseNext();

    expect(await first).toBeNull();
    expect(await second).toBe("jeton-neuf");
    expect(server.fetchMock).toHaveBeenCalledTimes(2);
  });

  it("si l'onglet qui renouvelait disparaît sans rien annoncer, l'onglet renouvelle lui-même", async () => {
    installSharedLock();
    const server = slowRefreshServer(RENEWED);
    // Un onglet tient le verrou, puis est fermé pendant sa requête : il ne rend aucun résultat
    let closeTab: () => void = () => undefined;
    void navigator.locks.request(
      "floorlight-session-refresh",
      () =>
        new Promise<void>((resolve) => {
          closeTab = resolve;
        }),
    );
    const tab = await openTab();

    const renewal = tab.refreshAccessToken();
    closeTab();
    await server.releaseNext();

    expect(await renewal).toBe("jeton-neuf");
    expect(server.fetchMock).toHaveBeenCalledTimes(1);
  });

  it("repli sans Web Locks : chaque onglet renouvelle (la fenêtre de grâce du serveur protège la session)", async () => {
    const server = slowRefreshServer(RENEWED);
    const firstTab = await openTab();
    const secondTab = await openTab();

    const first = firstTab.refreshAccessToken();
    const second = secondTab.refreshAccessToken();
    await server.releaseNext();
    await server.releaseNext();

    expect(await first).toBe("jeton-neuf");
    expect(await second).toBe("jeton-neuf");
    expect(server.fetchMock).toHaveBeenCalledTimes(2);
  });

  it("une erreur passagère du serveur (504) est réessayée : la session continue (EXT-241, V-16)", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(504, { title: "Délai dépassé" }))
      .mockImplementationOnce(RENEWED);
    vi.stubGlobal("fetch", fetchMock);
    const tab = await openTab();

    expect(await tab.refreshAccessToken()).toBe("jeton-neuf");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(tab.session().status).toBe("authenticated");
  });

  it("un serveur qui reste indisponible ne ferme pas la session : elle reprendra (EXT-241, V-16)", async () => {
    const fetchMock = vi.fn(() => Promise.resolve(jsonResponse(503, { title: "Indisponible" })));
    vi.stubGlobal("fetch", fetchMock);
    const tab = await openTab();

    expect(await tab.refreshAccessToken()).toBeNull();
    // Trois essais, puis l'indice de session reste : un rechargement la redemandera
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(hasSessionHint()).toBe(true);
  });

  it("un vrai refus (401) ferme la session sans réessayer", async () => {
    const fetchMock = vi.fn(() => Promise.resolve(jsonResponse(401, { title: "Session expirée" })));
    vi.stubGlobal("fetch", fetchMock);
    const tab = await openTab();

    expect(await tab.refreshAccessToken()).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(hasSessionHint()).toBe(false);
  });

  it("sans indice de session, aucune requête n'est envoyée", async () => {
    localStorage.clear();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const tab = await openTab();

    expect(await tab.refreshAccessToken()).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(tab.session().status).toBe("anonymous");
  });
});
