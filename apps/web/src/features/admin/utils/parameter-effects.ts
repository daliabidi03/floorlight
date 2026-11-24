import type { ParameterName } from "@/shared/lib/api/generated/market-engine";
import { formatNumber, formatPercent } from "@/shared/i18n/format";
import { TRADING_DAYS_PER_YEAR } from "@/shared/lib/trading-calendar";

/**
 * Aperçu de l'effet d'un réglage (refonte 2, ADR-022 D11 ; docs/formules.md F-ADM-02 à 04) :
 * ce que la valeur saisie change concrètement, en une phrase, avant de l'appliquer.
 */

/** Une séance de New York, de 9 h 30 à 16 h : 6 h 30. */
const NEW_YORK_SESSION_SECONDS = 23_400;
/** L'ordre type de l'aperçu des coûts : 1 % du volume quotidien. */
export const EXAMPLE_PARTICIPATION = 0.01;
/** Le glissement est plafonné à 5 % (F-TRD-05). */
const MAX_IMPACT = 0.05;
const BASIS_POINTS = 10_000;

/** F-ADM-02 : écart-type d'une séance, σ / √252. */
export function dailyVolatility(annualVolatility: number): number {
  return annualVolatility / Math.sqrt(TRADING_DAYS_PER_YEAR);
}

/** F-ADM-02 : variation moyenne du prix sur un an, e^μ − 1 (GBM et Merton compensé). */
export function changeOverOneYear(drift: number): number {
  return Math.exp(drift) - 1;
}

/** F-ADM-02 : séances entre deux sauts, en moyenne : 252 / λ ; aucun saut si λ = 0. */
export function sessionsBetweenJumps(jumpIntensity: number): number | null {
  return jumpIntensity === 0 ? null : TRADING_DAYS_PER_YEAR / jumpIntensity;
}

/** F-ADM-02 : saut moyen du prix, κ = e^(μJ + σJ²/2) − 1 (F-MKT-02). */
export function averageJump(jumpMean: number, jumpVolatility: number): number {
  return Math.exp(jumpMean + (jumpVolatility * jumpVolatility) / 2) - 1;
}

/** F-ADM-02 : deux sauts sur trois (un écart-type) restent entre e^(μJ − σJ) − 1 et e^(μJ + σJ) − 1. */
export function typicalJumpRange(
  jumpMean: number,
  jumpVolatility: number,
): { low: number; high: number } {
  return {
    low: Math.exp(jumpMean - jumpVolatility) - 1,
    high: Math.exp(jumpMean + jumpVolatility) - 1,
  };
}

/** F-ADM-02 : demi-vie d'un écart à l'équilibre, en séances : ln 2 / κ × 252. */
export function halfLifeInSessions(meanReversion: number): number {
  return (Math.LN2 / meanReversion) * TRADING_DAYS_PER_YEAR;
}

/** F-ADM-02 : mouvement typique d'un facteur de la courbe en une séance, en points de base. */
export function dailyMoveInBasisPoints(annualVolatility: number): number {
  return dailyVolatility(annualVolatility) * BASIS_POINTS;
}

export interface OrderCost {
  halfSpread: number;
  commission: number;
  impact: number;
  total: number;
}

/**
 * F-ADM-03 : coût d'un ordre égal à 1 % du volume quotidien, en points de base : la moitié de la
 * fourchette, les frais, et le glissement k × σ/√252 × √0,01 plafonné à 5 % (F-TRD-04 à 06).
 */
export function typicalOrderCost(
  spreadBps: number,
  commissionBps: number,
  impactCoefficient: number,
  annualVolatility: number,
): OrderCost {
  const impactRatio = Math.min(
    impactCoefficient * dailyVolatility(annualVolatility) * Math.sqrt(EXAMPLE_PARTICIPATION),
    MAX_IMPACT,
  );
  const halfSpread = spreadBps / 2;
  const impact = impactRatio * BASIS_POINTS;
  return {
    halfSpread,
    commission: commissionBps,
    impact,
    total: halfSpread + commissionBps + impact,
  };
}

/** F-ADM-04 : durée d'une séance de New York rejouée à v secondes par seconde, en secondes. */
export function replayedSessionSeconds(replaySpeed: number): number {
  return NEW_YORK_SESSION_SECONDS / replaySpeed;
}

/** 23,4 → « 23 s » ; 390 → « 6 min 30 s » ; 23 400 → « 6 h 30 min ». */
export function formatDuration(seconds: number): string {
  const rounded = Math.round(seconds);
  const hours = Math.floor(rounded / 3_600);
  const minutes = Math.floor((rounded % 3_600) / 60);
  const rest = rounded % 60;
  if (hours > 0) {
    return minutes === 0 ? `${String(hours)} h` : `${String(hours)} h ${String(minutes)} min`;
  }
  if (minutes > 0) {
    return rest === 0 ? `${String(minutes)} min` : `${String(minutes)} min ${String(rest)} s`;
  }
  return `${String(rest)} s`;
}

/** 349 séances → « 349 séances, environ 1,4 an ». */
function sessionsText(sessions: number): string {
  const years = sessions / TRADING_DAYS_PER_YEAR;
  const rounded = Math.round(sessions);
  const unit = rounded > 1 ? "séances" : "séance";
  return years >= 1
    ? `${formatNumber(rounded, 0)} ${unit}, environ ${formatNumber(years, 1)} an${years >= 2 ? "s" : ""}`
    : `${formatNumber(rounded, 0)} ${unit}`;
}

/**
 * La phrase d'aperçu d'un paramètre de modèle, calculée sur les valeurs saisies (dans l'unité du
 * moteur : 0.19 pour 19 %) ; null si une valeur manque ou si le paramètre n'a pas d'aperçu.
 */
export function parameterEffect(
  name: ParameterName,
  values: Partial<Record<ParameterName, number>>,
  currency: string,
): string | null {
  const value = values[name];
  if (value === undefined || !Number.isFinite(value)) {
    return null;
  }
  switch (name) {
    case "drift":
      return `En moyenne ${formatPercent(changeOverOneYear(value))} sur un an, hors hasard.`;
    case "volatility":
      return `Une séance typique : ±${formatNumber(dailyVolatility(value) * 100, 2)} % (un écart-type).`;
    case "jumpIntensity": {
      const sessions = sessionsBetweenJumps(value);
      return sessions === null
        ? "Aucun saut : le prix suit un mouvement continu."
        : `Un saut en moyenne toutes les ${sessionsText(sessions)}.`;
    }
    case "jumpMean": {
      const dispersion = values.jumpVolatility;
      return dispersion === undefined || !Number.isFinite(dispersion)
        ? null
        : `Saut moyen du prix : ${formatPercent(averageJump(value, dispersion))}.`;
    }
    case "jumpVolatility": {
      const mean = values.jumpMean;
      if (mean === undefined || !Number.isFinite(mean)) {
        return null;
      }
      const range = typicalJumpRange(mean, value);
      return `Deux sauts sur trois entre ${formatPercent(range.low)} et ${formatPercent(range.high)}.`;
    }
    case "meanReversion":
      return value <= 0
        ? null
        : `La moitié d'un écart à l'équilibre se résorbe en ${sessionsText(halfLifeInSessions(value))}.`;
    case "longTermPrice":
      return `Le prix est attiré vers ${formatNumber(value, 2)} ${currency}.`;
    case "levelVolatility":
    case "slopeVolatility":
    case "curvatureVolatility":
      return `Une séance typique : ±${formatNumber(dailyMoveInBasisPoints(value), 1)} points de base.`;
  }
}
