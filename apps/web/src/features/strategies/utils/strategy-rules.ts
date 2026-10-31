import type {
  Comparison,
  ConditionSchema,
  OperandKind,
  OperandSchema,
  StrategyRulesSchemaInput,
} from "@/shared/lib/api/generated/market-engine";

/** Au plus 4 conditions d'entrée et 4 de sortie (comme le serveur). */
export const MAX_CONDITIONS = 4;

/** Libellés des opérandes, dans l'ordre des listes du constructeur. */
export const OPERAND_LABELS: Record<OperandKind, string> = {
  PRICE: "Cours de clôture",
  SMA: "Moyenne mobile simple",
  EMA: "Moyenne mobile exponentielle",
  RSI: "RSI",
  MOMENTUM: "Momentum (variation sur N séances)",
  BOLLINGER_UPPER: "Bande haute de Bollinger",
  BOLLINGER_LOWER: "Bande basse de Bollinger",
  CONSTANT: "Un nombre fixe",
};

export const COMPARISON_LABELS: Record<Comparison, string> = {
  ABOVE: "est au-dessus de",
  BELOW: "est au-dessous de",
  CROSSES_ABOVE: "passe au-dessus de",
  CROSSES_BELOW: "passe au-dessous de",
};

const DEFAULT_PERIODS: Partial<Record<OperandKind, number>> = {
  SMA: 20,
  EMA: 20,
  RSI: 14,
  MOMENTUM: 60,
  BOLLINGER_UPPER: 20,
  BOLLINGER_LOWER: 20,
};
const DEFAULT_WIDTH = 2;
/** Bornes des périodes et largeurs (comme le serveur, `backtest/rules.py`). */
export const PERIOD_BOUNDS = { minimum: 2, maximum: 250 };
export const WIDTH_CHOICES = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4];

export function hasPeriod(kind: OperandKind): boolean {
  return DEFAULT_PERIODS[kind] !== undefined;
}

export function hasWidth(kind: OperandKind): boolean {
  return kind === "BOLLINGER_UPPER" || kind === "BOLLINGER_LOWER";
}

/** Un opérande de ce type, avec ses valeurs par défaut (une moyenne sur 20 séances…). */
export function operandOf(kind: OperandKind): OperandSchema {
  return {
    kind,
    period: DEFAULT_PERIODS[kind] ?? null,
    width: hasWidth(kind) ? DEFAULT_WIDTH : null,
    value: kind === "CONSTANT" ? 0 : null,
  };
}

/**
 * L'unité d'un nombre fixe, selon ce à quoi il est comparé : un momentum est une variation en %
 * (saisie 5, envoyée 0,05), un RSI va de 0 à 100 points, le reste est un prix.
 */
export function constantUnit(comparedTo: OperandKind): "percent" | "points" | "price" {
  if (comparedTo === "MOMENTUM") {
    return "percent";
  }
  return comparedTo === "RSI" ? "points" : "price";
}

export function newCondition(): ConditionSchema {
  return { left: operandOf("PRICE"), comparison: "CROSSES_ABOVE", right: operandOf("SMA") };
}

/** Le point de départ d'une stratégie vide : le cours qui croise sa moyenne, dans un sens puis
 * dans l'autre. */
export function startingRules(): StrategyRulesSchemaInput {
  return {
    entry: [newCondition()],
    entryMatch: "ALL",
    exit: [{ ...newCondition(), comparison: "CROSSES_BELOW" }],
    exitMatch: "ANY",
    stopLoss: null,
    takeProfit: null,
  };
}

/** Une condition en cours d'édition : un identifiant stable (jamais envoyé) garde l'état de
 * chaque ligne quand une autre est retirée. */
export type DraftCondition = ConditionSchema & { id: string };

export interface DraftRules {
  entry: DraftCondition[];
  entryMatch: StrategyRulesSchemaInput["entryMatch"];
  exit: DraftCondition[];
  exitMatch: StrategyRulesSchemaInput["exitMatch"];
  stopLoss: StrategyRulesSchemaInput["stopLoss"];
  takeProfit: StrategyRulesSchemaInput["takeProfit"];
}

export function draftCondition(condition: ConditionSchema): DraftCondition {
  return { ...condition, id: crypto.randomUUID() };
}

export function draftOf(rules: StrategyRulesSchemaInput): DraftRules {
  return {
    entry: rules.entry.map(draftCondition),
    entryMatch: rules.entryMatch,
    exit: rules.exit.map(draftCondition),
    exitMatch: rules.exitMatch,
    stopLoss: rules.stopLoss ?? null,
    takeProfit: rules.takeProfit ?? null,
  };
}

/** Les règles envoyées au serveur, sans les identifiants de l'écran. */
export function rulesOf(draft: DraftRules): StrategyRulesSchemaInput {
  const strip = ({ left, comparison, right }: DraftCondition): ConditionSchema => ({
    left,
    comparison,
    right,
  });
  return {
    entry: draft.entry.map(strip),
    entryMatch: draft.entryMatch,
    exit: draft.exit.map(strip),
    exitMatch: draft.exitMatch,
    stopLoss: draft.stopLoss,
    takeProfit: draft.takeProfit,
  };
}

const PERCENT = 100;
const SIGNIFICANT_DIGITS = 10;

/**
 * Une protection saisie en % (« 5 », « 7,5 ») → la fraction envoyée (« 0.05 ») ; vide → aucune ;
 * illisible → undefined (le champ le signale, la stratégie ne s'enregistre pas).
 */
export function fractionOf(percentText: string): string | null | undefined {
  const text = percentText.replace(/\s/g, "").replace(",", ".");
  if (text === "") {
    return null;
  }
  if (!/^\d+(\.\d+)?$/.test(text)) {
    return undefined;
  }
  return String(Number((Number(text) / PERCENT).toPrecision(SIGNIFICANT_DIGITS)));
}

/** La fraction enregistrée → le texte affiché en % (« 0.05 » → « 5 »). */
export function percentTextOf(fraction: string | number | null | undefined): string {
  if (fraction === null || fraction === undefined) {
    return "";
  }
  const percent = Number((Number(fraction) * PERCENT).toPrecision(SIGNIFICANT_DIGITS));
  return String(percent).replace(".", ",");
}
