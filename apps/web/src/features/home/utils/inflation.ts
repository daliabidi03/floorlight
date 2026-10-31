import { formatNumber } from "@/shared/i18n/format";
import type { CountryInflationResponse } from "@/shared/lib/api/generated/market-engine";

/** Bornes hautes des classes de la carte (en %), dans l'ordre ; la dernière classe est ouverte. */
const UPPER_BOUNDS = [0, 2, 4, 6, 10, 20];

export interface InflationBin {
  token: string;
  label: string;
}

/** Sept classes, de la déflation à l'inflation très forte ; une teinte, de plus en plus marquée. */
export const INFLATION_BINS: InflationBin[] = [
  { token: "--seq-1", label: "0 % ou moins" },
  { token: "--seq-2", label: "de 0 à 2 %" },
  { token: "--seq-3", label: "de 2 à 4 %" },
  { token: "--seq-4", label: "de 4 à 6 %" },
  { token: "--seq-5", label: "de 6 à 10 %" },
  { token: "--seq-6", label: "de 10 à 20 %" },
  { token: "--seq-7", label: "plus de 20 %" },
];

/** La classe d'une inflation : la première dont la borne haute l'atteint. */
export function binOf(percent: number): number {
  const index = UPPER_BOUNDS.findIndex((bound) => percent <= bound);
  return index === -1 ? UPPER_BOUNDS.length : index;
}

function writtenPercent(percent: number): string {
  return `${formatNumber(percent, 1)} %`;
}

/**
 * « À retenir » de la carte, calculé sur les données : l'inflation médiane de l'année la plus
 * récente, et les pays aux extrêmes. Rien d'inventé sans données.
 */
export function inflationTakeaway(countries: CountryInflationResponse[]): string {
  const latestYear = Math.max(...countries.map((country) => country.year));
  const latest = countries
    .filter((country) => country.year === latestYear)
    .sort((left, right) => left.percent - right.percent);
  const highest = latest.at(-1);
  const lowest = latest[0];
  if (highest === undefined || lowest === undefined) {
    return "Aucune inflation publiée pour l'instant.";
  }
  const middle = latest[Math.floor(latest.length / 2)] ?? highest;
  return `En ${String(latestYear)}, l'inflation médiane des ${String(latest.length)} pays publiés est de ${writtenPercent(middle.percent)} ; la plus forte : ${highest.countryName} (${writtenPercent(highest.percent)}), la plus faible : ${lowest.countryName} (${writtenPercent(lowest.percent)}).`;
}

export { writtenPercent as formatInflation };
