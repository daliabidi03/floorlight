import type {
  QuoteProvider,
  AssetClass,
  DataSource,
  MarketMode,
  Sector,
  SessionState,
} from "@/shared/lib/api/generated/market-engine";
import type { DataKind } from "@/shared/ui/DataBadge";
import type { GlossaryCode } from "@/shared/lib/glossary";

/** Libellés des classes d'actifs, au pluriel (onglets) et au singulier (fiche). */
export const ASSET_CLASS_LABELS: Record<AssetClass, { plural: string; singular: string }> = {
  EQUITY: { plural: "Actions", singular: "Action" },
  BOND: { plural: "Obligations", singular: "Obligation" },
  COMMODITY: { plural: "Matières premières", singular: "Matière première" },
  FOREX: { plural: "Devises", singular: "Paire de devises" },
  INDEX: { plural: "Indices", singular: "Indice" },
};

/**
 * Les zones géographiques des places de cotation, comme market-engine les nomme
 * (`geographic_zones.py`, ADR-090) ; « Autre zone » n'est jamais la cible d'une limite.
 */
export const ZONE_LABELS = {
  NORTH_AMERICA: "Amérique du Nord",
  LATIN_AMERICA: "Amérique latine",
  EUROPE: "Europe",
  ASIA_PACIFIC: "Asie-Pacifique",
  AFRICA_MIDDLE_EAST: "Afrique et Moyen-Orient",
  GLOBAL: "Mondial (devises, matières premières)",
} as const;

export type GeographicZone = keyof typeof ZONE_LABELS;

/** Terme du glossaire central qui explique chaque classe d'actifs (EXT-08). */
export const ASSET_CLASS_GLOSSARY_CODES: Record<AssetClass, GlossaryCode> = {
  EQUITY: "equity",
  BOND: "bond",
  COMMODITY: "commodity",
  FOREX: "currency-pair",
  INDEX: "stock-index",
};

export const ASSET_CLASSES: AssetClass[] = ["EQUITY", "BOND", "COMMODITY", "FOREX", "INDEX"];

/** Les 11 secteurs communs du catalogue (GICS, ADR-016 D3), dans l'ordre de la classification. */
export const SECTOR_LABELS: Record<Sector, string> = {
  ENERGY: "Énergie",
  MATERIALS: "Matériaux",
  INDUSTRIALS: "Industrie",
  CONSUMER_DISCRETIONARY: "Consommation discrétionnaire",
  CONSUMER_STAPLES: "Consommation de base",
  HEALTH_CARE: "Santé",
  FINANCIALS: "Finance",
  INFORMATION_TECHNOLOGY: "Technologies de l'information",
  COMMUNICATION_SERVICES: "Services de communication",
  UTILITIES: "Services aux collectivités",
  REAL_ESTATE: "Immobilier",
};

/** Les 11 secteurs en options de liste déroulante, dans l'ordre de la classification. */
export const SECTOR_OPTIONS = Object.entries(SECTOR_LABELS).map(([value, label]) => ({
  value,
  label,
}));

/** États d'une place de cotation (docs/02 §4 : Pré-ouverture / Séance / Clôture). */
export const SESSION_STATE_LABELS: Record<SessionState, string> = {
  OPEN: "En séance",
  PRE_OPEN: "Pré-ouverture",
  CLOSED: "Fermé",
};

/** Terme du glossaire central qui explique chaque état de séance (EXT-08). */
export const SESSION_STATE_GLOSSARY_CODES: Record<SessionState, GlossaryCode> = {
  OPEN: "trading-session",
  PRE_OPEN: "pre-open",
  CLOSED: "market-closed",
};

/** Les 3 modes du moteur de marché (CLAUDE.md §5). */
export const MODE_LABELS: Record<MarketMode, string> = {
  SIMULATED: "Simulé",
  HISTORICAL_REPLAY: "Rejeu historique",
  REAL_DELAYED: "Réel différé",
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

/** Badge de l'origine d'un prix (règle d'or 6). */
export const DATA_KIND_OF_SOURCE: Record<DataSource, DataKind> = {
  SIMULATED: "simulated",
  HISTORICAL_REPLAY: "replay",
  REAL_DELAYED: "real-delayed",
  // Obligation : prix calculé sur la courbe de taux officielle publiée, pas une cotation
  COMPUTED_FROM_CURVE: "computed",
};

/** La catégorie d'un cours (règle d'or 19) : celui de la BCT est officiel, pas une cotation différée. */
export function quoteDataKind(source: DataSource, provider?: QuoteProvider | null): DataKind {
  return source === "REAL_DELAYED" && provider === "BCT" ? "official" : DATA_KIND_OF_SOURCE[source];
}

/** L'origine d'un prix, en toutes lettres : « au cours de 94,36 (Réel différé) ». */
export const SOURCE_LABELS: Record<DataSource, string> = {
  SIMULATED: "Simulé",
  HISTORICAL_REPLAY: "Rejeu historique",
  REAL_DELAYED: "Réel différé",
  COMPUTED_FROM_CURVE: "calculé sur la courbe officielle",
};

/** « ETF » pour un fonds coté (EXT-244), sinon la classe d'actif : « Action », « Devise »… */
export function instrumentKind(instrument: { assetClass: AssetClass; isEtf?: boolean }): string {
  return instrument.isEtf === true ? "ETF" : ASSET_CLASS_LABELS[instrument.assetClass].singular;
}
