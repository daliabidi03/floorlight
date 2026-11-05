import { describe, expect, it } from "vitest";

import { fakeMarketSignals } from "@/test/fake-ai";
import type { ChartBar } from "@/features/markets/utils/chart-data";

import {
  anomalyImportance,
  anomalyMarkers,
  comparisonSentence,
  latestExplainedAnomaly,
} from "./market-signals";

function barOn(day: string): ChartBar {
  return {
    time: Date.parse(`${day}T00:00:00Z`) / 1_000,
    open: 1,
    high: 1,
    low: 1,
    close: 1,
    volume: 1,
    source: "YAHOO_FINANCE",
  };
}

describe("signaux de marché", () => {
  const { anomalies, comparison } = fakeMarketSignals();

  it("pose un repère sur la bougie de chaque séance inhabituelle affichée", () => {
    const bars = [barOn("2026-08-03"), barOn("2026-08-04"), barOn("2026-10-12")];

    expect(anomalyMarkers(anomalies, bars)).toEqual([
      { time: bars[0]?.time, text: "!" },
      { time: bars[2]?.time, text: "!" },
    ]);
  });

  it("ne pose aucun repère hors du graphique : un repère doit tomber sur une bougie", () => {
    expect(anomalyMarkers(anomalies, [barOn("2026-01-05")])).toEqual([]);
  });

  it("explique la dernière séance vue par la forêt, seule à avoir des contributions", () => {
    const onlyByZscore = anomalies.filter((anomaly) => anomaly.contributions.length === 0);

    expect(latestExplainedAnomaly(anomalies)?.day).toBe("2026-10-12");
    expect(latestExplainedAnomaly(onlyByZscore)).toBeNull();
  });

  it("calcule l'importance comme la moyenne des contributions en valeur absolue", () => {
    expect(anomalyImportance(anomalies).map(({ key, importance }) => [key, importance])).toEqual([
      ["rendement_1j", 2.1],
      ["volume_relatif_20j", 1.2],
    ]);
  });

  it("résume ce que chaque détecteur a vu", () => {
    expect(comparisonSentence(comparison)).toBe(
      "sur 440 séances jugées, le z-score en signale 2, l'Isolation Forest 1, dont 1 en commun.",
    );
  });
});
