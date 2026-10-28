import type {
  ParameterLimitsResponse,
  ParameterName,
  SimulationModel,
} from "@/shared/lib/api/generated/market-engine";
import { formatNumber, formatRate } from "@/shared/i18n/format";

/**
 * Unité affichée d'un paramètre. Le moteur reçoit des décimales (0.19) ; l'administrateur saisit
 * des pourcentages (19) ou des points de taux (0,80) : la conversion se fait ici seulement.
 */
type DisplayUnit = "percent" | "points" | "per-year" | "price";

interface ParameterDisplay {
  label: string;
  unit: DisplayUnit;
  definition: string;
  example: string;
}

export const PARAMETER_DISPLAY: Record<ParameterName, ParameterDisplay> = {
  drift: {
    label: "Dérive annuelle",
    unit: "percent",
    definition: "Tendance moyenne du prix sur un an (μ).",
    example: "6 % : le prix monte en moyenne de 6 % par an, hors hasard.",
  },
  volatility: {
    label: "Volatilité annuelle",
    unit: "percent",
    definition: "Ampleur des variations du prix sur un an (σ).",
    example: "19 % : sur un an, le prix s'écarte typiquement de 19 % de sa tendance.",
  },
  jumpIntensity: {
    label: "Fréquence des sauts",
    unit: "per-year",
    definition: "Nombre moyen de chocs soudains par an (λ, modèle de Merton).",
    example: "0,5 : un saut tous les deux ans en moyenne.",
  },
  jumpMean: {
    label: "Saut moyen",
    unit: "percent",
    definition: "Taille moyenne d'un saut, en logarithme du prix.",
    example: "−4 % : un saut fait en moyenne baisser le prix d'environ 4 %.",
  },
  jumpVolatility: {
    label: "Dispersion des sauts",
    unit: "percent",
    definition: "Écart-type de la taille des sauts.",
    example: "6 % : la plupart des sauts vont de −10 % à +2 % si le saut moyen est de −4 %.",
  },
  meanReversion: {
    label: "Vitesse de retour",
    unit: "per-year",
    definition: "Force qui ramène vers l'équilibre (κ, Ornstein-Uhlenbeck ou Vasicek).",
    example: "1 : un écart à l'équilibre diminue de moitié en 8 mois environ (ln 2 / κ ans).",
  },
  longTermPrice: {
    label: "Prix d'équilibre",
    unit: "price",
    definition: "Prix vers lequel la matière première revient à long terme.",
    example: "100 USD le baril : un pétrole à 120 USD tend à redescendre.",
  },
  levelVolatility: {
    label: "Volatilité du niveau",
    unit: "points",
    definition: "Variation annuelle typique du niveau des taux (β0 de Nelson-Siegel).",
    example: "0,80 point : tous les taux bougent ensemble d'environ 0,8 point par an.",
  },
  slopeVolatility: {
    label: "Volatilité de la pente",
    unit: "points",
    definition: "Variation annuelle typique de l'écart entre taux courts et longs (β1).",
    example: "1 point : la courbe se pentifie ou s'aplatit d'environ 1 point par an.",
  },
  curvatureVolatility: {
    label: "Volatilité de la courbure",
    unit: "points",
    definition: "Variation annuelle typique de la bosse des taux moyens (β2).",
    example: "1,5 point : les taux à 2-5 ans s'écartent des autres d'environ 1,5 point par an.",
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
