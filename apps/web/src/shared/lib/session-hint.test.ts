import { afterEach, describe, expect, it, vi } from "vitest";

import { refreshAccessToken } from "./api/session-refresh";
import { hasSessionHint } from "./session-hint";
import { useSessionStore } from "./session-store";

describe("indice de session", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("n'appelle pas le serveur pour un visiteur qui ne s'est jamais connecté", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    await expect(refreshAccessToken()).resolves.toBeNull();

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(useSessionStore.getState().status).toBe("anonymous");
  });

  it("est posé à la connexion et retiré à la déconnexion", () => {
    useSessionStore.getState().startSession("jeton");
    expect(hasSessionHint()).toBe(true);

    useSessionStore.getState().endSession();
    expect(hasSessionHint()).toBe(false);
  });
});
