import type {
  ParameterLimitsResponse,
  ParameterName,
  ParameterValue,
  SimulationModel,
} from "@/shared/lib/api/generated/market-engine";
import { formatNumber, formatRate } from "@/shared/i18n/format";
import type { GlossaryCode } from "@/shared/lib/glossary";

/**
 * Unité affichée d'un paramètre. Le moteur reçoit des décimales (0.19) ; l'administrateur saisit
 * des pourcentages (19) ou des points de taux (0,80) : la conversion se fait ici seulement.
 */
type DisplayUnit = "percent" | "points" | "per-year" | "price";

interface ParameterDisplay {
  label: string;
  /** Ce que le réglage change, en une phrase (ADR-022 D11). */
  explanation: string;
  unit: DisplayUnit;
  /** Définition et exemple : glossaire central (EXT-08). */
  glossaryCode: GlossaryCode;
}

export const PARAMETER_DISPLAY: Record<ParameterName, ParameterDisplay> = {
  drift: {
    label: "Dérive annuelle",
    explanation: "Rendement moyen par an que le modèle vise, hors hasard.",
    unit: "percent",
    glossaryCode: "drift",
  },
  volatility: {
    label: "Volatilité annuelle",
    explanation: "Ampleur des variations au hasard : plus elle est haute, plus le prix bouge.",
    unit: "percent",
    glossaryCode: "volatility",
  },
  jumpIntensity: {
    label: "Fréquence des sauts",
    explanation: "Nombre moyen de sauts brusques par an, comme une annonce ou un krach.",
    unit: "per-year",
    glossaryCode: "jump-intensity",
  },
  jumpMean: {
    label: "Saut moyen",
    explanation:
      "Taille moyenne d'un saut, en logarithme du prix : négative, les sauts sont surtout des chutes.",
    unit: "percent",
    glossaryCode: "jump-mean",
  },
  jumpVolatility: {
    label: "Dispersion des sauts",
    explanation: "Dispersion de la taille des sauts autour de leur moyenne.",
    unit: "percent",
    glossaryCode: "jump-volatility",
  },
  meanReversion: {
    label: "Vitesse de retour",
    explanation:
      "Force qui ramène la valeur vers son équilibre : plus elle est haute, plus le retour est rapide.",
    unit: "per-year",
    glossaryCode: "mean-reversion",
  },
  longTermPrice: {
    label: "Prix d'équilibre",
    explanation: "Prix vers lequel la matière première revient avec le temps.",
    unit: "price",
    glossaryCode: "long-term-price",
  },
  levelVolatility: {
    label: "Volatilité du niveau",
    explanation: "Ampleur des déplacements du niveau des taux, c'est-à-dire du taux long.",
    unit: "points",
    glossaryCode: "level-volatility",
  },
  slopeVolatility: {
    label: "Volatilité de la pente",
    explanation: "Ampleur des changements d'écart entre taux courts et taux longs.",
    unit: "points",
    glossaryCode: "slope-volatility",
  },
  curvatureVolatility: {
    label: "Volatilité de la courbure",
    explanation: "Ampleur des déformations du milieu de la courbe.",
    unit: "points",
    glossaryCode: "curvature-volatility",
  },
};

export const MODEL_LABELS: Record<SimulationModel, string> = {
  GBM: "Brownien géométrique",
  MERTON: "Merton (avec sauts)",
  MEAN_REVERTING: "Retour à la moyenne",
  YIELD_CURVE: "Courbe des taux",
};

/** Facteur entre la valeur du moteur et la valeur saisie : 100 pour % et points. */
function scaleOf(name: ParameterName): number {
  const unit = PARAMETER_DISPLAY[name].unit;
  return unit === "percent" || unit === "points" ? 100 : 1;
}

/** Arrondi qui efface les restes binaires (0.07 × 100 = 7.000000000000001). */
function clean(value: number): number {
  return Math.round(value * 1e8) / 1e8;
}

/** Valeur du moteur → valeur saisie (0.19 → 19). */
export function toEntered(name: ParameterName, value: number): number {
  return clean(value * scaleOf(name));
}

/** Valeur saisie → valeur du moteur (19 → 0.19). */
export function fromEntered(name: ParameterName, entered: number): number {
  return clean(entered / scaleOf(name));
}

/** Unité à côté du champ de saisie. */
export function enteredUnit(name: ParameterName, currency: string): string {
  const unit = PARAMETER_DISPLAY[name].unit;
  if (unit === "percent") {
    return "%";
  }
  if (unit === "points") {
    return "points";
  }
  return unit === "price" ? currency : "par an";
}

/** Valeur lisible dans un tableau : « 19,00 % », « 0,80 pt », « 0,50 par an », « 100,15 USD ». */
export function formatParameter(name: ParameterName, value: number, currency: string): string {
  switch (PARAMETER_DISPLAY[name].unit) {
    case "percent":
      return formatRate(value);
    case "points":
      return `${formatNumber(value * 100, 2)} pt`;
    case "per-year":
      return `${formatNumber(value, 2)} par an`;
    case "price":
      return `${formatNumber(value, 2)} ${currency}`;
  }
}

/** Bornes dans l'unité saisie, pour le formulaire et son aide. */
export function enteredLimits(limit: ParameterLimitsResponse): {
  minimum: number;
  maximum: number;
} {
  return {
    minimum: toEntered(limit.name, limit.minimum),
    maximum: toEntered(limit.name, limit.maximum),
  };
}

/** Vrai si un paramètre s'écarte de sa valeur par défaut (« réglé » dans le tableau). */
export function isAdjusted(parameters: ParameterValue[], defaults: ParameterValue[]): boolean {
  return parameters.some(
    ({ name, value }) => defaults.find((item) => item.name === name)?.value !== value,
  );
}
