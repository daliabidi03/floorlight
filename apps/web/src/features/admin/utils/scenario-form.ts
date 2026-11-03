import { z } from "zod";

import type {
  ScenarioAssetSchema,
  ScenarioDefinitionSchemaInput,
  ScenarioDefinitionSchemaOutput,
} from "@/shared/lib/api/generated/market-engine";

/**
 * Le formulaire d'un scénario (ADM-10) : les pourcentages se saisissent comme on les lit (-22 pour
 * -22 %), l'API reçoit des fractions (-0,22). Les bornes du domaine restent la vérification qui
 * compte : le serveur explique tout refus ; celles d'ici évitent les erreurs de frappe.
 */
const PERCENT = 100;
const TENTH = 10;
const CODE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const MAX_TITLE = 80;
const MAX_TEXT = 1000;

const title = z.string().trim().min(1, "À écrire.").max(MAX_TITLE, "80 caractères au plus.");
const text = z.string().trim().min(1, "À écrire.").max(MAX_TEXT, "1 000 caractères au plus.");
const percent = z.number({ error: "Un nombre." });

const moveSchema = z.object({ totalReturn: percent, volatility: percent.min(0, "Positive.") });

export const scenarioFormSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(CODE, "Lettres minuscules, chiffres et tirets : krach-de-1987.")
    .max(40, "40 caractères au plus."),
  title,
  summary: text,
  context: text,
  inspiration: text,
  lesson: text,
  capital: z
    .number({ error: "Un montant." })
    .min(1000, "De 1 000")
    .max(10_000_000, "à 10 000 000."),
  allocation: z.record(z.string(), percent.min(0, "Positive.").max(PERCENT, "100 au plus.")),
  objectiveKind: z.enum(["MIN_FINAL_RETURN", "MAX_DRAWDOWN", "BEAT_REFERENCE"]),
  objectiveThreshold: z.number().nullable(),
  phases: z
    .array(
      z.object({
        sessions: z.number().int("Un nombre entier.").min(1, "1 au moins.").max(30, "30 au plus."),
        title,
        headline: text,
        liquidityFactor: z.number().min(1, "1 : normale.").max(20, "20 au plus."),
        moves: z.record(z.string(), moveSchema),
      }),
    )
    .min(1, "Au moins une phase.")
    .max(6, "Six phases au plus."),
});

export type ScenarioFormValues = z.infer<typeof scenarioFormSchema>;

function toPercent(fraction: number): number {
  return Math.round(fraction * PERCENT * TENTH) / TENTH;
}

function toFraction(percentValue: number): number {
  return Math.round(percentValue * TENTH) / (PERCENT * TENTH);
}

/** Les valeurs du formulaire, depuis la définition lue (pour modifier, ou pour en partir). */
export function toFormValues(definition: ScenarioDefinitionSchemaOutput): ScenarioFormValues {
  const threshold = definition.objective.threshold;
  return {
    code: definition.code,
    title: definition.title,
    summary: definition.summary,
    context: definition.context,
    inspiration: definition.inspiration,
    lesson: definition.lesson,
    capital: Number(definition.capital),
    allocation: Object.fromEntries(
      definition.assets.map((asset) => [
        asset.code,
        toPercent(definition.allocation[asset.code] ?? 0),
      ]),
    ),
    objectiveKind: definition.objective.kind,
    objectiveThreshold: threshold === null || threshold === undefined ? null : toPercent(threshold),
    phases: definition.phases.map((phase) => ({
      sessions: phase.sessions,
      title: phase.title,
      headline: phase.headline,
      liquidityFactor: phase.liquidityFactor ?? 1,
      moves: Object.fromEntries(
        Object.entries(phase.moves).map(([code, move]) => [
          code,
          { totalReturn: toPercent(move.totalReturn), volatility: toPercent(move.volatility) },
        ]),
      ),
    })),
  };
}

/** La définition envoyée à l'API, depuis les valeurs saisies. */
export function toDefinition(
  values: ScenarioFormValues,
  assets: ScenarioAssetSchema[],
): ScenarioDefinitionSchemaInput {
  const kind = values.objectiveKind;
  return {
    code: values.code,
    title: values.title,
    summary: values.summary,
    context: values.context,
    inspiration: values.inspiration,
    lesson: values.lesson,
    capital: values.capital.toFixed(2),
    assets,
    allocation: Object.fromEntries(
      Object.entries(values.allocation)
        .filter(([, weight]) => weight > 0)
        .map(([code, weight]) => [code, toFraction(weight)]),
    ),
    objective: {
      kind,
      threshold:
        kind === "BEAT_REFERENCE" || values.objectiveThreshold === null
          ? null
          : toFraction(values.objectiveThreshold),
    },
    phases: values.phases.map((phase) => ({
      sessions: phase.sessions,
      title: phase.title,
      headline: phase.headline,
      liquidityFactor: phase.liquidityFactor,
      moves: Object.fromEntries(
        Object.entries(phase.moves).map(([code, move]) => [
          code,
          { totalReturn: toFraction(move.totalReturn), volatility: toFraction(move.volatility) },
        ]),
      ),
    })),
  };
}
