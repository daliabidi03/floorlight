import { StatusPill, type StatusTone } from "./StatusPill";

/** Un niveau de risque, du plus calme au plus grave. */
export type RiskLevel = "LOW" | "MODERATE" | "HIGH" | "CRITICAL";

const LEVELS: Record<RiskLevel, { tone: StatusTone; label: string }> = {
  LOW: { tone: "positive", label: "Risque faible" },
  MODERATE: { tone: "info", label: "Risque modéré" },
  HIGH: { tone: "warning", label: "Risque élevé" },
  CRITICAL: { tone: "negative", label: "Risque critique" },
};

/** Le niveau de risque en mots et en icône (EXT-193) : jamais une couleur seule. */
export function RiskBadge({ level }: { level: RiskLevel }) {
  const { tone, label } = LEVELS[level];
  return <StatusPill tone={tone}>{label}</StatusPill>;
}
