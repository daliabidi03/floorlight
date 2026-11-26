import { describe, expect, it } from "vitest";

import type {
  ServiceMetricsResponse,
  StatisticsResponse,
  SupervisionResponse,
} from "@/shared/lib/api/generated/core-api";
import type { AdminDataSourceResponse } from "@/shared/lib/api/generated/market-engine";

import { adminReadings, sourceProblems } from "./admin-readings";

const normalized = (text: string | undefined) => text?.replace(/[\u202f\u00a0]/g, " ");

function service(job: string, changes: Partial<ServiceMetricsResponse> = {}) {
  return {
    job,
    isUp: true,
    availability24h: 1,
    requestsPerSecond: 3,
    errorRatio: 0,
    p95LatencyMilliseconds: 40,
    ...changes,
  };
}

function supervision(
  services: ServiceMetricsResponse[],
  sources: SupervisionResponse["sources"] = [],
): SupervisionResponse {
  return {
    metrics: {
      isAvailable: true,
      services,
      apiP95LatencyMilliseconds: 80,
      apiLatencyTargetMilliseconds: 300,
    },
    sources,
  } as SupervisionResponse;
}

const STATISTICS = {
  activeClients: { today: 12, last7Days: 48, last30Days: 90 },
  days: [
    { day: "2026-11-05", ordersPlaced: 3, ordersFilled: 3, ordersRejected: 0 },
    { day: "2026-11-06", ordersPlaced: 1234, ordersFilled: 1200, ordersRejected: 4 },
  ],
} as StatisticsResponse;

function byKey(readings: ReturnType<typeof adminReadings>, key: string) {
  return readings.find((reading) => reading.key === key);
}

describe("la plateforme en un coup d'œil", () => {
  it("compte les services qui répondent et nomme ceux qui se taisent", () => {
    const readings = adminReadings(
      supervision([service("core-api"), service("risk-lab", { isUp: false })]),
      null,
      [],
    );

    expect(byKey(readings, "services")).toMatchObject({
      value: "1/2",
      detail: "Ne répond pas : risk-lab.",
      tone: "bad",
    });
  });

  it("ne prétend rien quand les mesures manquent", () => {
    const readings = adminReadings(null, null, []);

    expect(byKey(readings, "services")?.value).toBe("—");
    expect(byKey(readings, "services")?.tone).toBe("neutral");
    expect(byKey(readings, "clients")?.value).toBe("—");
    expect(byKey(readings, "errors")?.value).toBe("—");
  });

  it("donne les clients actifs et les ordres du jour, la dernière journée de la statistique", () => {
    const readings = adminReadings(null, STATISTICS, []);

    expect(byKey(readings, "clients")).toMatchObject({ value: "12" });
    // Le filtre est écrit (EXT-242)
    expect(normalized(byKey(readings, "clients")?.detail)).toBe(
      "48 sur 7 jours, clients réels seulement.",
    );
    expect(normalized(byKey(readings, "orders")?.value)).toBe("1 234");
    expect(normalized(byKey(readings, "orders")?.detail)).toBe("1 200 exécutés, 4 refusés.");
  });

  it("retient le service le plus touché par les erreurs, en alerte à partir de 1 %", () => {
    const readings = adminReadings(
      supervision([
        service("core-api", { errorRatio: 0.002 }),
        service("gateway", { errorRatio: 0.015 }),
      ]),
      null,
      [],
    );

    expect(normalized(byKey(readings, "errors")?.value)).toBe("1,50 %");
    expect(byKey(readings, "errors")).toMatchObject({
      detail: "Le plus touché : gateway, sur 5 minutes.",
      tone: "bad",
    });
  });

  it("liste les sources à revoir, le direct d'abord", () => {
    const problems = sourceProblems(
      supervision(
        [],
        [
          {
            code: "A",
            name: "Fil des prix",
            state: "OK",
            lastSuccessAt: null,
            detail: null,
            instruments: null,
            realPrices: null,
          },
          {
            code: "B",
            name: "Yahoo Finance",
            state: "SILENT",
            lastSuccessAt: null,
            detail: null,
            instruments: null,
            realPrices: null,
          },
        ],
      ),
      [
        { name: "BBC News", state: "LATE" },
        { name: "Natural Earth", state: "IMPORT" },
      ] as AdminDataSourceResponse[],
    );

    expect(problems).toEqual([
      { name: "Yahoo Finance", state: "muette" },
      { name: "BBC News", state: "en retard" },
    ]);
  });
});
