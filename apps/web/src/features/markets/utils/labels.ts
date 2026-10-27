import type { AssetClass, SessionState } from "@/shared/lib/api/generated/market-engine";

/** Libellés des classes d'actifs, au pluriel (onglets) et au singulier (fiche). */
export const ASSET_CLASS_LABELS: Record<AssetClass, { plural: string; singular: string }> = {
  EQUITY: { plural: "Actions", singular: "Action" },
  BOND: { plural: "Obligations", singular: "Obligation" },
  COMMODITY: { plural: "Matières premières", singular: "Matière première" },
  FOREX: { plural: "Devises", singular: "Paire de devises" },
};

export const ASSET_CLASSES: AssetClass[] = ["EQUITY", "BOND", "COMMODITY", "FOREX"];

/** États d'une place de cotation (docs/02 §4 : Pré-ouverture / Séance / Clôture). */
export const SESSION_STATE_LABELS: Record<SessionState, string> = {
  OPEN: "En séance",
  PRE_OPEN: "Pré-ouverture",
  CLOSED: "Fermé",
};

const WEEKDAY_LABELS: Record<string, string> = {
  MON: "lundi",
  TUE: "mardi",
  WED: "mercredi",
  THU: "jeudi",
  FRI: "vendredi",
  SAT: "samedi",
  SUN: "dimanche",
};

/** « MON 09:30 » → « lundi 09:30 » (heure locale de la place). */
export function formatWeeklyTime(weeklyTime: string): string {
  const [day = "", time = ""] = weeklyTime.split(" ");
  return `${WEEKDAY_LABELS[day] ?? day} ${time}`;
}
