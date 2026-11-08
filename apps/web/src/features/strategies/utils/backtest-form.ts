import { z } from "zod";

import { normalizeDecimalInput } from "@/shared/i18n/decimal-input";
import type {
  BacktestCreateRequest,
  HistoryRangeResponse,
  StrategyRulesSchemaInput,
  StrategyTemplateResponse,
} from "@/shared/lib/api/generated/market-engine";

/** Au plus 6 courbes sur un graphique (docs/02 §3), comme le refuse le serveur (ADR-021). */
export const MAX_STRATEGIES = 6;
const MIN_CAPITAL = 100;
const MAX_CAPITAL = 100_000_000;
const MIN_PERIOD_DAYS = 28;
const DEFAULT_YEARS = 5;
const DEFAULT_CAPITAL = "10000";
const DAY_MS = 86_400_000;
/** Les quatre stratégies comparées par défaut (ANA-05 : au moins 4), la référence en premier. */
export const DEFAULT_TEMPLATE_IDS = [
  "buy-and-hold",
  "moving-average-crossover",
  "rsi-reversal",
  "momentum",
];
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
/** Bornes d'une protection, en % du prix d'entrée : celles du serveur (0,5 % à 90 %). */
export const MIN_PROTECTION_PERCENT = 0.5;
export const MAX_PROTECTION_PERCENT = 90;
const PERCENT = 100;
/** Comme le serveur (CUSTOM_NAME_MAX_LENGTH). */
export const BUILT_NAME_MAX_LENGTH = 60;

/**
 * Clé d'une stratégie : deux stratégies de même clé ont les mêmes règles, quel que soit leur nom ;
 * les comparer ne montrerait rien (EXT-32, la même garde que le serveur).
 */
export function strategyKeyOf(choice: {
  source: "library" | "built";
  templateId?: string;
  parameters?: Record<string, number>;
  rules?: unknown;
}): string {
  if (choice.source === "built") {
    return `built:${JSON.stringify(choice.rules)}`;
  }
  const parameters = Object.entries(choice.parameters ?? {}).sort(([first], [second]) =>
    first.localeCompare(second),
  );
  return `library:${choice.templateId ?? ""}:${JSON.stringify(parameters)}`;
}

/** Les rangs (à partir de 1) des deux premières stratégies identiques, ou null. */
export function firstDuplicate(
  choices: Parameters<typeof strategyKeyOf>[0][],
): [number, number] | null {
  const keys = choices.map(strategyKeyOf);
  for (let later = 1; later < keys.length; later += 1) {
    const earlier = keys.indexOf(keys[later] ?? "");
    if (earlier < later) {
      return [earlier + 1, later + 1];
    }
  }
  return null;
}

export const backtestSchema = z
  .object({
    symbol: z.string().min(1, "Choisissez un instrument."),
    firstDay: z.string().regex(ISO_DAY, "Choisissez une date de début."),
    lastDay: z.string().regex(ISO_DAY, "Choisissez une date de fin."),
    initialCapital: z.string(),
    /** Protections communes, en % du prix d'entrée ; vide : aucune (ADR-021 D11). */
    stopLoss: z.string(),
    takeProfit: z.string(),
    strategies: z
      .array(
        z.discriminatedUnion("source", [
          z.object({
            source: z.literal("library"),
            templateId: z.string(),
            parameters: z.record(z.string(), z.number()),
          }),
          z.object({
            source: z.literal("built"),
            name: z.string().min(1).max(BUILT_NAME_MAX_LENGTH),
            // Règles vérifiées par le serveur dans le constructeur, avant d'arriver ici
            rules: z.custom<StrategyRulesSchemaInput>(),
            rulesText: z.array(z.string()),
          }),
        ]),
      )
      .min(1, "Ajoutez au moins une stratégie.")
      .max(MAX_STRATEGIES, `Au plus ${String(MAX_STRATEGIES)} stratégies.`),
  })
  .superRefine((values, context) => {
    const capital = Number(normalizeDecimalInput(values.initialCapital));
    if (!/^\d+(\.\d{1,2})?$/.test(normalizeDecimalInput(values.initialCapital))) {
      context.addIssue({
        code: "custom",
        path: ["initialCapital"],
        message: "Indiquez un montant en chiffres, au centime près.",
      });
    } else if (capital < MIN_CAPITAL || capital > MAX_CAPITAL) {
      context.addIssue({
        code: "custom",
        path: ["initialCapital"],
        message: "De 100 à 100 000 000.",
      });
    }
    for (const field of ["stopLoss", "takeProfit"] as const) {
      const text = normalizeDecimalInput(values[field]);
      if (text === "") {
        continue;
      }
      const percent = Number(text);
      if (
        Number.isNaN(percent) ||
        percent < MIN_PROTECTION_PERCENT ||
        percent > MAX_PROTECTION_PERCENT
      ) {
        context.addIssue({
          code: "custom",
          path: [field],
          message: "De 0,5 à 90 %, ou vide pour aucune protection commune.",
        });
      }
    }
    const duplicate = firstDuplicate(values.strategies);
    if (duplicate !== null) {
      context.addIssue({
        code: "custom",
        path: ["strategies"],
        message: `Les stratégies ${String(duplicate[0])} et ${String(duplicate[1])} sont identiques : changez les paramètres de l'une, ou retirez-la.`,
      });
    }
    const span = (Date.parse(values.lastDay) - Date.parse(values.firstDay)) / DAY_MS;
    if (span < MIN_PERIOD_DAYS) {
      context.addIssue({
        code: "custom",
        path: ["lastDay"],
        message: "La période doit couvrir au moins un mois.",
      });
    }
  });
export type BacktestValues = z.infer<typeof backtestSchema>;
export type StrategyChoice = BacktestValues["strategies"][number];
export type LibraryChoice = Extract<StrategyChoice, { source: "library" }>;
export type BuiltChoice = Extract<StrategyChoice, { source: "built" }>;

/** Une stratégie de la bibliothèque, avec ses paramètres par défaut. */
export function choiceOf(template: StrategyTemplateResponse): LibraryChoice {
  return {
    source: "library",
    templateId: template.id,
    parameters: Object.fromEntries(
      template.parameters.map((parameter) => [parameter.name, parameter.default]),
    ),
  };
}

export function defaultChoices(templates: StrategyTemplateResponse[]): LibraryChoice[] {
  return DEFAULT_TEMPLATE_IDS.flatMap((id) => {
    const template = templates.find((candidate) => candidate.id === id);
    return template === undefined ? [] : [choiceOf(template)];
  });
}

/** Les `years` dernières années de l'historique (5 par défaut), ou tout l'historique s'il est
 * plus court. */
export function defaultPeriod(
  range: HistoryRangeResponse,
  years = DEFAULT_YEARS,
): { firstDay: string; lastDay: string } {
  const last = new Date(`${range.lastDay}T00:00:00Z`);
  const yearsBefore = new Date(last);
  yearsBefore.setUTCFullYear(last.getUTCFullYear() - years);
  const first = yearsBefore.toISOString().slice(0, 10);
  return { firstDay: first < range.firstDay ? range.firstDay : first, lastDay: range.lastDay };
}

export function defaultValues(symbol: string): BacktestValues {
  return {
    symbol,
    firstDay: "",
    lastDay: "",
    initialCapital: DEFAULT_CAPITAL,
    stopLoss: "",
    takeProfit: "",
    strategies: [],
  };
}

export function toBacktestRequest(values: BacktestValues): BacktestCreateRequest {
  return {
    symbol: values.symbol,
    firstDay: values.firstDay,
    lastDay: values.lastDay,
    initialCapital: normalizeDecimalInput(values.initialCapital),
    strategies: values.strategies.map((choice) =>
      choice.source === "library"
        ? { templateId: choice.templateId, parameters: choice.parameters }
        : { name: choice.name, rules: choice.rules },
    ),
    ...protectionOf("stopLoss", values.stopLoss),
    ...protectionOf("takeProfit", values.takeProfit),
  };
}

/** « 5 » (%) → { stopLoss: "0.05" } ; rien si le champ est vide. */
function protectionOf(field: "stopLoss" | "takeProfit", percent: string): Record<string, string> {
  const text = normalizeDecimalInput(percent);
  return text === "" ? {} : { [field]: String(Number(text) / PERCENT) };
}
