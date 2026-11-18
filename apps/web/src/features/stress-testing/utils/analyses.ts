import type {
  BreakingPointResponse,
  CreditRiskResponse,
  PeerPositionResponse,
  Severity,
  ShockResponse,
} from "@/shared/lib/api/generated/risk-lab";
import { formatNumber, formatRate } from "@/shared/i18n/format";

/** Les trois niveaux, dans l'ordre du sélecteur (EXT-135). */
export const SEVERITY_ORDER: Severity[] = ["LOW", "MODERATE", "SEVERE"];
export const SEVERITY_LABELS: Record<Severity, string> = {
  LOW: "Faible",
  MODERATE: "Modéré",
  SEVERE: "Sévère",
};
/** Les variables mesurées en pourcentage ; les autres en points (`SHOCK_UNITS` du risk-lab). */
/** L'unité d'une variation relative, telle que l'API la donne avec chaque choc. */
const PERCENT_UNIT = "%";
/** Au-delà d'un million d'années, la fréquence n'a plus de sens (borne du risk-lab). */
const MAX_RETURN_PERIOD = 1_000_000;

/** Un écart de scénario avec son signe et l'unité que donne l'API : « −4,0 pt », « −30 % ». */
export function shockValue(unit: string, value: number): string {
  const isPercent = unit === PERCENT_UNIT;
  const signed = new Intl.NumberFormat("fr-FR", {
    signDisplay: "exceptZero",
    minimumFractionDigits: isPercent ? 0 : 1,
    maximumFractionDigits: 1,
  }).format(value);
  return isPercent ? `${signed} %` : `${signed} pt`;
}

/** Le chiffre le plus parlant d'un choc : l'écart le plus fort de ses années. */
export function peakShock(shock: ShockResponse): string {
  const peak = shock.values.reduce(
    (worst, value) => (Math.abs(value) > Math.abs(worst) ? value : worst),
    0,
  );
  return shockValue(shock.unit, peak);
}

/** « ×2,35 » ; « déjà sous le minimum » ; « résiste à 8 fois ». */
export function breakingText(point: BreakingPointResponse): string {
  if (point.isAlreadyBelow) {
    return "déjà sous le minimum";
  }
  if (point.multiple === null) {
    return "résiste à 8 fois ce scénario";
  }
  return `×${formatNumber(point.multiple, 2)}`;
}

/** « 1 an sur 40 », « plus rare qu'une fois par million d'années ». */
export function returnPeriodText(years: number): string {
  if (years >= MAX_RETURN_PERIOD) {
    return "plus rare qu'une fois par million d'années";
  }
  return `1 an sur ${formatNumber(Math.max(years, 1), 0)}`;
}

/** La pire année de crédit : la PD la plus haute. */
export function worstCreditYear(risk: CreditRiskResponse) {
  return risk.years.reduce((worst, year) =>
    year.probabilityOfDefault > worst.probabilityOfDefault ? year : worst,
  );
}

/** « Plus forte que 80 % des banques de l'EBA (médiane 2,6 pt). » */
export function peerSentence(position: PeerPositionResponse, depletion: number): string {
  const share = Math.round(position.shareLessHit * 100);
  const median = formatNumber(position.medianDepletion, 1);
  const word = depletion >= position.medianDepletion ? "Plus forte" : "Plus faible";
  const compared = depletion >= position.medianDepletion ? share : 100 - share;
  return `${word} que ${String(compared)} % des banques (médiane ${median} pt).`;
}

/** Une part en pourcentage sans signe : 0,1287 → « 12,9 % ». */
export function ratio(value: number, digits = 1): string {
  return formatRate(value, digits);
}
