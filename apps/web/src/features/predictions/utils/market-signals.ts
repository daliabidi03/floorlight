import type { ChartMarker } from "@/features/markets/components/PriceChart";
import type { ChartBar } from "@/features/markets/utils/chart-data";
import type {
  DetectorComparisonResponse,
  MarketAnomalyResponse,
} from "@/shared/lib/api/generated/ai-service";

type AnomalyDetector = MarketAnomalyResponse["detectors"][number];

/** Le texte du repère : un point d'exclamation, lisible sans dépendre de sa couleur. */
const MARKER_TEXT = "!";
const SECONDS_PER_MILLISECOND = 1_000;

export const DETECTOR_LABELS: Record<AnomalyDetector, string> = {
  ZSCORE: "Z-score",
  ISOLATION_FOREST: "Isolation Forest",
};

function dayOf(bar: ChartBar): string {
  return new Date(bar.time * SECONDS_PER_MILLISECOND).toISOString().slice(0, 10);
}

/** Un repère par anomalie dont la séance est sur le graphique, dans l'ordre des bougies. */
export function anomalyMarkers(
  anomalies: MarketAnomalyResponse[],
  bars: ChartBar[],
): ChartMarker[] {
  const days = new Set(anomalies.map((anomaly) => anomaly.day));
  return bars
    .filter((bar) => days.has(dayOf(bar)))
    .map((bar) => ({ time: bar.time, text: MARKER_TEXT }));
}

/** Dernière séance repérée par la forêt : la seule à avoir une explication SHAP. */
export function latestExplainedAnomaly(
  anomalies: MarketAnomalyResponse[],
): MarketAnomalyResponse | null {
  return anomalies.find((anomaly) => anomaly.contributions.length > 0) ?? null;
}

/** Importance de chaque variable : moyenne de |SHAP| sur les séances repérées par la forêt. */
export function anomalyImportance(
  anomalies: MarketAnomalyResponse[],
): { key: string; label: string; importance: number }[] {
  const explained = anomalies.filter((anomaly) => anomaly.contributions.length > 0);
  const totals = new Map<string, { label: string; sum: number }>();
  for (const anomaly of explained) {
    for (const item of anomaly.contributions) {
      const known = totals.get(item.feature) ?? { label: item.label, sum: 0 };
      totals.set(item.feature, {
        label: known.label,
        sum: known.sum + Math.abs(item.contribution),
      });
    }
  }
  return [...totals.entries()]
    .map(([key, { label, sum }]) => ({ key, label, importance: sum / explained.length }))
    .sort((first, second) => second.importance - first.importance);
}

/** Phrase « À retenir » : ce que chaque détecteur a vu, sur les mêmes séances. */
export function comparisonSentence(comparison: DetectorComparisonResponse): string {
  const { testedSessions, zscoreAnomalies, forestAnomalies, commonAnomalies } = comparison;
  return (
    `sur ${String(testedSessions)} séances jugées, le z-score en signale ` +
    `${String(zscoreAnomalies)}, l'Isolation Forest ${String(forestAnomalies)}, ` +
    `dont ${String(commonAnomalies)} en commun.`
  );
}
