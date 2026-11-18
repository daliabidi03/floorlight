import type { StressRunResponse } from "@/shared/lib/api/generated/risk-lab";

/**
 * Les champs ajoutés au résumé d'un stress test (EXT-135, EXT-138, EXT-174) : niveau joué,
 * publication, banques testées.
 */
export const SUMMARY_EXTRAS: Pick<StressRunResponse, "severity" | "isPublished" | "testedBanks"> = {
  severity: "MODERATE",
  isPublished: false,
  testedBanks: [],
};

/** Un test d'avant le 17/11/2026 : ni niveaux ni analyses (EXT-135 à EXT-141). */
export const NO_ANALYSES: Pick<
  StressRunResponse,
  "severityLevels" | "breakingPoints" | "tornadoes" | "credit" | "liquidity" | "peers"
> = {
  severityLevels: [],
  breakingPoints: [],
  tornadoes: [],
  credit: [],
  liquidity: [],
  peers: [],
};
