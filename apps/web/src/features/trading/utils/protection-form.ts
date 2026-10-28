import { normalizeDecimalInput } from "@/shared/i18n/decimal-input";

/** Saisie des protections : prix et stop suiveur en pourcentage (« 5 » = 5 %). */
export interface ProtectionInputs {
  stopLossPrice: string;
  takeProfitPrice: string;
  trailingPercent: string;
}

export const EMPTY_PROTECTION: ProtectionInputs = {
  stopLossPrice: "",
  takeProfitPrice: "",
  trailingPercent: "",
};

/** Bornes du stop suiveur, les mêmes que core-api : de 0,1 % à 50 % sous le plus haut. */
const MIN_TRAILING_PERCENT = 0.1;
const MAX_TRAILING_PERCENT = 50;

export function hasProtection(inputs: ProtectionInputs): boolean {
  return [inputs.stopLossPrice, inputs.takeProfitPrice, inputs.trailingPercent].some(
    (value) => value.trim() !== "",
  );
}

/** Erreurs de saisie vérifiées dans le navigateur ; le serveur compare ensuite au dernier cours. */
export function protectionProblems(
  inputs: ProtectionInputs,
): Partial<Record<keyof ProtectionInputs, string>> {
  const problems: Partial<Record<keyof ProtectionInputs, string>> = {};
  for (const field of ["stopLossPrice", "takeProfitPrice"] as const) {
    const value = normalizeDecimalInput(inputs[field]);
    if (value !== "" && (!/^\d+(\.\d+)?$/.test(value) || Number(value) <= 0)) {
      problems[field] = "Un prix positif, en chiffres.";
    }
  }
  const trailing = normalizeDecimalInput(inputs.trailingPercent);
  if (trailing !== "") {
    const percent = Number(trailing);
    if (
      !/^\d+(\.\d+)?$/.test(trailing) ||
      percent < MIN_TRAILING_PERCENT ||
      percent > MAX_TRAILING_PERCENT
    ) {
      problems.trailingPercent = "De 0,1 à 50 %.";
    }
  }
  const stop = Number(normalizeDecimalInput(inputs.stopLossPrice));
  const target = Number(normalizeDecimalInput(inputs.takeProfitPrice));
  if (inputs.stopLossPrice !== "" && inputs.takeProfitPrice !== "" && stop >= target) {
    problems.takeProfitPrice = "Le take-profit doit dépasser le stop-loss.";
  }
  return problems;
}

/** Champs de la requête : prix en texte décimal, stop suiveur en part (5 % → « 0.05 »). */
export function protectionRequest(inputs: ProtectionInputs): {
  stopLossPrice?: string;
  takeProfitPrice?: string;
  trailingPercent?: string;
} {
  const stopLoss = normalizeDecimalInput(inputs.stopLossPrice);
  const takeProfit = normalizeDecimalInput(inputs.takeProfitPrice);
  const trailing = normalizeDecimalInput(inputs.trailingPercent);
  return {
    ...(stopLoss === "" ? {} : { stopLossPrice: stopLoss }),
    ...(takeProfit === "" ? {} : { takeProfitPrice: takeProfit }),
    ...(trailing === ""
      ? {}
      : { trailingPercent: String(Number((Number(trailing) / 100).toFixed(4))) }),
  };
}
