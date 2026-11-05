import type { AssetAnalysisResponseKind } from "@/shared/lib/api/generated/ai-service";

export const ASSET_ANALYSIS_LABELS: Record<AssetAnalysisResponseKind, string> = {
  MARKET_SIGNALS: "Régime et séances inhabituelles",
  ASSET_SCORE: "Risque et performance attendue",
};
