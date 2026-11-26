import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createTestQueryClient, jsonResponse } from "@/test/render";

import { useInstrumentCatalogue, useTickSizes } from "./useInstrumentCatalogue";

function catalogueRequests(fetchMock: ReturnType<typeof vi.fn>): number {
  return fetchMock.mock.calls.filter(([input]) => {
    const url = new URL(input instanceof Request ? input.url : String(input), "https://test");
    return url.pathname === "/api/v1/market/instruments" && url.search === "";
  }).length;
}

describe("le catalogue complet après le premier affichage (EXT-241, AUD-12)", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("n'est pas demandé avant que l'écran soit peint, puis l'est une fois", async () => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "setTimeout"] });
    const fetchMock = vi.fn(() => Promise.resolve(jsonResponse(200, [])));
    vi.stubGlobal("fetch", fetchMock);
    const client = createTestQueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    renderHook(() => useInstrumentCatalogue(), { wrapper });
    // Plus de 1 000 instruments, 380 Ko : lus avant le premier affichage, ils le retardaient
    // de près de 2 s sur un téléphone (Lighthouse, /markets à 83).
    expect(catalogueRequests(fetchMock)).toBe(0);

    await act(async () => {
      vi.advanceTimersToNextFrame();
      await vi.runOnlyPendingTimersAsync();
    });
    expect(catalogueRequests(fetchMock)).toBe(1);
  });

  it("est lu sans attendre pour écrire les prix : « 112,00 USD » ne passe jamais par « 112 USD »", () => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "setTimeout"] });
    const fetchMock = vi.fn(() => Promise.resolve(jsonResponse(200, [])));
    vi.stubGlobal("fetch", fetchMock);
    const client = createTestQueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    renderHook(() => useTickSizes(), { wrapper });
    expect(catalogueRequests(fetchMock)).toBe(1);
  });
});
