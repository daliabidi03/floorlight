import type { ThresholdUnit } from "@/shared/lib/api/generated/ai-service";
import { formatPlainNumber, formatRate } from "@/shared/i18n/format";

/** Un réglage du guide écrit avec son unité : « 50 séances », « × 1,25 », « 1 % ». */
export function thresholdText(value: number, unit: ThresholdUnit): string {
  switch (unit) {
    case "SESSIONS":
      return `${formatPlainNumber(value)} séances`;
    case "RATIO":
      return `× ${formatPlainNumber(value)}`;
    case "SHARE":
      return formatRate(value, 0);
    case "STANDARD_DEVIATIONS":
      return `${formatPlainNumber(value)} écarts types`;
    case "TREES":
      return `${formatPlainNumber(value)} arbres`;
  }
}
