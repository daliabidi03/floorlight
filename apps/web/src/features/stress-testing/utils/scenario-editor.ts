import type {
  DerivedScenarioResponse,
  DeriveRequest,
  ScenarioRequest,
  ScenarioResponse,
  ShockVariable,
  VariableLinkResponse,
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

/** Les variables que le modèle sait déduire : les conséquences des relations retenues (EXT-167). */
export function deducibleVariables(
  links: readonly Pick<VariableLinkResponse, "target" | "isRetained">[] | null,
): ReadonlySet<ShockVariable> {
  return new Set((links ?? []).filter((link) => link.isRetained).map((link) => link.target));
}

/**
 * Ce que l'auteur fixe : tout, sauf les variables déduites qu'il laisse au modèle. Ce sont les
 * seules entrées de la déduction ; les variables déduites en sont la sortie.
 */
export function authorPaths(
  paths: ShockPaths,
  deducible: ReadonlySet<ShockVariable>,
  locked: readonly ShockVariable[],
): ShockPaths {
  return Object.fromEntries(
    Object.entries(paths).filter(
      ([variable]) =>
        !deducible.has(variable as ShockVariable) || locked.includes(variable as ShockVariable),
    ),
  );
}

/** Repartir d'un modèle : ce que son auteur a fixé reste verrouillé, ce qu'il a déduit non. */
export function lockedOf(
  scenario: Pick<ScenarioResponse, "shocks" | "derivedVariables"> | undefined,
  deducible: ReadonlySet<ShockVariable>,
): ShockVariable[] {
  const derived = scenario?.derivedVariables ?? [];
  return (scenario?.shocks ?? [])
    .map((shock) => shock.variable as ShockVariable)
    .filter((variable) => deducible.has(variable) && !derived.includes(variable));
}

/** La demande de déduction : les chocs de l'auteur sur l'horizon, et ses verrous. */
export function toDeriveRequest(
  horizon: number,
  inputs: ShockPaths,
  locked: readonly ShockVariable[],
): DeriveRequest {
  const { shocks } = toScenarioRequest("", "", horizon, inputs);
  return { horizon, shocks, locked: locked.filter((variable) => variable in inputs) };
}

/** Les chocs de l'auteur, complétés par ce que le modèle a déduit, sur trois années. */
export function mergeDerived(inputs: ShockPaths, result: DerivedScenarioResponse): ShockPaths {
  const merged: ShockPaths = { ...inputs };
  for (const shock of result.shocks) {
    const variable = shock.variable;
    if (result.derivedVariables.includes(variable)) {
      merged[variable] = Array.from({ length: MAX_YEARS }, (_, year) => shock.values[year] ?? 0);
    }
  }
  return merged;
}
