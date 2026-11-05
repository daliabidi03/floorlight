import { formatDayWithWeekday } from "@/shared/i18n/format";
import type { SentimentDayResponse } from "@/shared/lib/api/generated/ai-service";
import { LineChart } from "@/shared/ui/charts/LineChart";

import { formatAxisDay, formatSentiment } from "../utils/sentiment-text";

/** Un seul jour ne fait pas une courbe. */
const MIN_DAYS_FOR_CURVE = 2;

interface SentimentCurveProps {
  label: string;
  days: SentimentDayResponse[];
  /** Ajouter la moyenne de chaque jour : lisible sur un actif, trop agitée sur tout le marché. */
  isDailyShown?: boolean;
}

/** La moyenne glissante sur 7 jours (F-AI-11), de -1 à +1 : un jour à un titre ne fait pas la courbe. */
export function SentimentCurve({ label, days, isDailyShown = false }: SentimentCurveProps) {
  if (days.length < MIN_DAYS_FOR_CURVE) {
    return null;
  }
  const rolling = {
    key: "rolling",
    label: "Moyenne 7 jours",
    values: days.map((day) => day.rollingScore),
  };
  const daily = { key: "daily", label: "Moyenne du jour", values: days.map((day) => day.score) };
  return (
    <LineChart
      label={label}
      dates={days.map((day) => day.day)}
      series={isDailyShown ? [rolling, daily] : [rolling]}
      formatValue={formatSentiment}
      formatAxisValue={formatSentiment}
      formatAxisDate={formatAxisDay}
      formatDate={formatDayWithWeekday}
    />
  );
}
