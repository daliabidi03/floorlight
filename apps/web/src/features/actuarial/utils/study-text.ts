import { formatNumber, formatRate } from "@/shared/i18n/format";
import type {
  ReservingStudyResponse,
  RuinStudyResponse,
} from "@/shared/lib/api/generated/risk-lab";

import { moneyOf } from "./product-text";

const RATE_DIGITS = 2;

interface Method {
  key: string;
  label: string;
  predicted: number;
}

/** Les trois méthodes face à la dernière diagonale, de la plus proche à la plus éloignée. */
export function backtestMethods(study: ReservingStudyResponse): Method[] {
  const methods = [
    { key: "ladder", label: "Chain-Ladder", predicted: study.ladderDiagonal },
    { key: "ferguson", label: "Bornhuetter-Ferguson", predicted: study.fergusonDiagonal },
    { key: "boosted", label: "Apprentissage", predicted: study.boostedDiagonal },
  ];
  return methods.sort(
    (first, second) =>
      Math.abs(first.predicted - study.actualDiagonal) -
      Math.abs(second.predicted - study.actualDiagonal),
  );
}

/** Une erreur de prévision, en part de ce qui est arrivé : +20 % : trop prudent. */
export function backtestError(predicted: number, actual: number): number {
  return actual === 0 ? 0 : (predicted - actual) / actual;
}

/** ST-RES-07 appliqué à la provision : le montant, son incertitude, la méthode la plus proche. */
export function reservingTakeaway(study: ReservingStudyResponse): string {
  const total = formatNumber(study.totalReserve, 0);
  const error = formatNumber(study.totalMackError, 0);
  const best = backtestMethods(study)[0];
  const ending =
    best === undefined ? "" : ` Sur la dernière diagonale, ${best.label} tombe le plus près.`;
  return `Chain-Ladder provisionne ${total}, à ${error} près selon Mack.${ending}`;
}

/** La ruine, avec son intervalle et ce qu'elle veut dire pour ce capital. */
export function ruinTakeaway(study: RuinStudyResponse): string {
  const { result, assumptions, currency } = study;
  const margin = result.netPremium - result.expectedClaims;
  // Le verdict d'abord : le titre de la carte donne déjà la probabilité (EXT-87)
  const verdict =
    margin >= 0
      ? `Les primes dépassent les sinistres attendus de ${moneyOf(margin, currency)} par an.`
      : `Les primes manquent ${moneyOf(-margin, currency)} par an : le capital s'use.`;
  return `${verdict} Probabilité de ruine de ${formatRate(result.ruinProbability, RATE_DIGITS)} sur ${String(assumptions.years)} ${assumptions.years === 1 ? "an" : "ans"}.`;
}
