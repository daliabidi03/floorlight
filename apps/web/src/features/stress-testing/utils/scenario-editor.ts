import type {
  ScenarioRequest,
  ScenarioResponse,
  ShockVariable,
} from "@/shared/lib/api/generated/risk-lab";

/** Une trajectoire par variable ; une ligne vaut toujours trois années, l'horizon les coupe. */
export type ShockPaths = Partial<Record<ShockVariable, number[]>>;

const MAX_YEARS = 3;

export const MIN_NAME_LENGTH = 3;
/**
 * Les horizons possibles, dits en vraies années (EXT-70) : « jusqu'en 2025 », « jusqu'en 2026 »…
 * Les années viennent de l'API ; avant leur arrivée, le nombre d'années.
 */
export function horizonOptions(years: readonly number[] | undefined): {
  value: string;
  label: string;
}[] {
  return Array.from({ length: MAX_YEARS }, (_, index) => {
    const year = years?.[index];
    const count = index + 1;
    return {
      value: String(count),
      label:
        year === undefined
          ? `${String(count)} an${count > 1 ? "s" : ""}`
          : `jusqu'en ${String(year)}`,
    };
  });
}

/** Repartir d'un modèle (ST-SCN-03 à 10 : chaque modèle est modifiable). */
export function pathsOf(scenario: Pick<ScenarioResponse, "shocks"> | undefined): ShockPaths {
  const paths: ShockPaths = {};
  for (const shock of scenario?.shocks ?? []) {
    const variable = shock.variable as ShockVariable;
    paths[variable] = Array.from({ length: MAX_YEARS }, (_, year) => shock.values[year] ?? 0);
  }
  return paths;
}

/** Une variable à zéro partout ne compte pas : le scénario ne garde que ce qui bouge. */
export function toScenarioRequest(
  name: string,
  description: string,
  horizon: number,
  paths: ShockPaths,
): ScenarioRequest {
  const shocks = Object.entries(paths)
    .map(([variable, values]) => ({
      variable: variable as ShockVariable,
      values: values.slice(0, horizon),
    }))
    .filter((shock) => shock.values.some((value) => value !== 0));
  return { name, description, horizon, shocks };
}

/** « -4 points », « -30 % » : un écart se lit avec son signe et son unité. */
export function shockText(value: number, unit: string): string {
  const sign = value > 0 ? "+" : "";
  const text = String(value).replace(".", ",");
  return unit === "%"
    ? `${sign}${text} %`
    : `${sign}${text} point${Math.abs(value) >= 2 ? "s" : ""}`;
}
