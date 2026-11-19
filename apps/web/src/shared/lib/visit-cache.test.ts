import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";

import { keep, keepForVisit, readKept, type VisitKeptQuery } from "./visit-cache";

const CATALOGUE: VisitKeptQuery = {
  queryKey: ["/api/v1/market/instruments"],
  storageKey: "instruments",
  maxAgeMs: 5 * 60_000,
};
const NOW = Date.parse("2026-11-18T10:00:00Z");
const ONE_MINUTE_AGO = NOW - 60_000;
const TEN_MINUTES_AGO = NOW - 10 * 60_000;

function response(data: unknown) {
  return { data, status: 200, headers: new Headers() };
}

describe("lectures gardées le temps de la visite (NFR-01, ADR-094)", () => {
  afterEach(() => {
    sessionStorage.clear();
    vi.useRealTimers();
  });

  it("rend une copie encore fraîche, jamais une copie périmée", () => {
    keep("instruments", { data: ["KO"], status: 200 }, ONE_MINUTE_AGO);
    expect(readKept("instruments", CATALOGUE.maxAgeMs, NOW)).toEqual({
      data: { data: ["KO"], status: 200 },
      savedAt: ONE_MINUTE_AGO,
    });

    keep("instruments", { data: ["KO"], status: 200 }, TEN_MINUTES_AGO);
    expect(readKept("instruments", CATALOGUE.maxAgeMs, NOW)).toBeNull();
  });

  it("remet la copie fraîche dans le cache avec sa date : aucune requête tant qu'elle est fraîche", async () => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
    keep("instruments", { data: ["KO"], status: 200 }, ONE_MINUTE_AGO);
    const queryClient = new QueryClient();
    keepForVisit(queryClient, [CATALOGUE]);
    const queryFn = vi.fn(() => Promise.resolve(response(["AAPL"])));

    const observer = new QueryObserver(queryClient, {
      queryKey: CATALOGUE.queryKey,
      queryFn,
      staleTime: CATALOGUE.maxAgeMs,
    });
    const unsubscribe = observer.subscribe(() => undefined);

    expect(observer.getCurrentResult().data).toMatchObject({ data: ["KO"], status: 200 });
    expect(queryClient.getQueryState(CATALOGUE.queryKey)?.dataUpdatedAt).toBe(ONE_MINUTE_AGO);
    await Promise.resolve();
    expect(queryFn).not.toHaveBeenCalled();
    unsubscribe();
  });

  it("garde chaque réponse venue du serveur, pas une valeur rangée à la main", async () => {
    const queryClient = new QueryClient();
    keepForVisit(queryClient, [CATALOGUE]);

    queryClient.setQueryData(CATALOGUE.queryKey, response(["à la main"]));
    expect(readKept("instruments", CATALOGUE.maxAgeMs)).toBeNull();

    await queryClient.query({
      queryKey: CATALOGUE.queryKey,
      queryFn: () => Promise.resolve(response(["KO", "AAPL"])),
    });
    expect(readKept("instruments", CATALOGUE.maxAgeMs)?.data).toEqual({
      data: ["KO", "AAPL"],
      status: 200,
    });
  });

  it("une lecture inconnue de la liste n'est jamais gardée", async () => {
    const queryClient = new QueryClient();
    keepForVisit(queryClient, [CATALOGUE]);

    await queryClient.query({
      queryKey: ["/api/v1/me"],
      queryFn: () => Promise.resolve(response({ id: "moi" })),
    });

    expect(sessionStorage.length).toBe(0);
  });
});
