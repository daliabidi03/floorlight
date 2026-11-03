import { z } from "zod";

import { formatAmount, MINOR_UNITS, REFERENCE_CURRENCIES } from "@/shared/i18n/currencies";
import { normalizeDecimalInput } from "@/shared/i18n/decimal-input";
import type { CompetitionRequest, CompetitionResponse } from "@/shared/lib/api/generated/core-api";

/** Bornes d'un concours, les mêmes que core-api (CompetitionRules). */
export const MAX_TITLE_LENGTH = 80;
export const MAX_DESCRIPTION_LENGTH = 1000;
export const MAX_RULES_LENGTH = 2000;
const MIN_CAPITAL = 100;
const MAX_CAPITAL = 1_000_000_000;
const HOUR_MS = 3_600_000;
const MIN_DURATION_MS = HOUR_MS;
const MAX_DURATION_MS = 366 * 24 * HOUR_MS;

/** Un nouveau concours commence demain à 9 h et dure une semaine, avec 100 000 USD. */
const SUGGESTED_START_HOUR = 9;
const SUGGESTED_DAYS = 7;
const SUGGESTED_CAPITAL = "100000";

const text = (label: string, maxLength: number) =>
  z
    .string()
    .trim()
    .min(1, `${label} : à remplir.`)
    .max(maxLength, `${String(maxLength)} caractères au plus.`);

export const competitionFormSchema = z
  .object({
    title: text("Titre", MAX_TITLE_LENGTH),
    description: text("Description", MAX_DESCRIPTION_LENGTH),
    rules: text("Règles", MAX_RULES_LENGTH),
    startsAt: z.string().min(1, "Choisissez la date et l'heure du début."),
    endsAt: z.string().min(1, "Choisissez la date et l'heure de la fin."),
    initialCapital: z.string(),
    referenceCurrency: z.enum(REFERENCE_CURRENCIES),
  })
  .superRefine((values, context) => {
    const amount = normalizeDecimalInput(values.initialCapital);
    const decimals = MINOR_UNITS[values.referenceCurrency];
    const pattern = decimals === 0 ? /^\d+$/ : new RegExp(`^\\d+(\\.\\d{1,${String(decimals)}})?$`);
    if (!pattern.test(amount)) {
      context.addIssue({
        code: "custom",
        path: ["initialCapital"],
        message: "Un montant en chiffres, sans plus de décimales que la devise.",
      });
    } else if (Number(amount) < MIN_CAPITAL || Number(amount) > MAX_CAPITAL) {
      context.addIssue({
        code: "custom",
        path: ["initialCapital"],
        message: `De ${formatAmount(MIN_CAPITAL, values.referenceCurrency)} à ${formatAmount(MAX_CAPITAL, values.referenceCurrency)}.`,
      });
    }
    const duration = Date.parse(values.endsAt) - Date.parse(values.startsAt);
    if (values.startsAt !== "" && values.endsAt !== "" && duration < MIN_DURATION_MS) {
      context.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "Le concours dure au moins une heure après son début.",
      });
    } else if (duration > MAX_DURATION_MS) {
      context.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "Un concours dure un an au plus.",
      });
    }
  });

export type CompetitionFormValues = z.infer<typeof competitionFormSchema>;

/** « 2026-11-05T09:00 » : un instant dans le fuseau du navigateur, pour un champ date et heure. */
export function toLocalInput(instant: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return (
    `${String(instant.getFullYear())}-${pad(instant.getMonth() + 1)}-${pad(instant.getDate())}` +
    `T${pad(instant.getHours())}:${pad(instant.getMinutes())}`
  );
}

/** Le formulaire d'un concours existant, ou d'un nouveau à partir de maintenant. */
export function toFormValues(
  competition: CompetitionResponse | null,
  now: Date,
): CompetitionFormValues {
  if (competition !== null) {
    return {
      title: competition.title,
      description: competition.description,
      rules: competition.rules,
      startsAt: toLocalInput(new Date(competition.startsAt)),
      endsAt: toLocalInput(new Date(competition.endsAt)),
      initialCapital: competition.initialCapital,
      referenceCurrency: competition.referenceCurrency,
    };
  }
  const start = new Date(now);
  start.setDate(start.getDate() + 1);
  start.setHours(SUGGESTED_START_HOUR, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + SUGGESTED_DAYS);
  return {
    title: "",
    description: "",
    rules: "",
    startsAt: toLocalInput(start),
    endsAt: toLocalInput(end),
    initialCapital: SUGGESTED_CAPITAL,
    referenceCurrency: "USD",
  };
}

/** Ce que l'API attend : des instants UTC et un montant décimal à point. */
export function toRequest(values: CompetitionFormValues): CompetitionRequest {
  return {
    title: values.title,
    description: values.description,
    rules: values.rules,
    startsAt: new Date(values.startsAt).toISOString(),
    endsAt: new Date(values.endsAt).toISOString(),
    initialCapital: normalizeDecimalInput(values.initialCapital),
    referenceCurrency: values.referenceCurrency,
  };
}
