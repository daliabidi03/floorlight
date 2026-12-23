import { z } from "zod";

import { normalizeDecimalInput } from "@/shared/i18n/decimal-input";
import type { PrivateCompetitionRequest } from "@/shared/lib/api/generated/core-api";
import { REFERENCE_CURRENCIES } from "@/shared/i18n/currencies";

import { MAX_TITLE_LENGTH } from "./competition-form";

/** Les durées que core-api accepte, en jours (CompetitionRules). */
export const PRIVATE_DURATIONS = ["7", "14", "30"] as const;
const MIN_CAPITAL = 100;
const MAX_CAPITAL = 1_000_000_000;

export const privateCompetitionSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Titre : à remplir.")
    .max(MAX_TITLE_LENGTH, `${String(MAX_TITLE_LENGTH)} caractères au plus.`),
  days: z.enum(PRIVATE_DURATIONS),
  initialCapital: z.string().refine(
    (value) => {
      const amount = normalizeDecimalInput(value);
      return (
        /^\d+(\.\d{1,2})?$/.test(amount) &&
        Number(amount) >= MIN_CAPITAL &&
        Number(amount) <= MAX_CAPITAL
      );
    },
    { message: "Un montant en chiffres, de 100 à 1 000 000 000." },
  ),
  referenceCurrency: z.enum(REFERENCE_CURRENCIES),
});

export type PrivateCompetitionValues = z.infer<typeof privateCompetitionSchema>;

export const NEW_PRIVATE_COMPETITION: PrivateCompetitionValues = {
  title: "",
  days: "7",
  initialCapital: "100000",
  referenceCurrency: "USD",
};

export function toPrivateRequest(values: PrivateCompetitionValues): PrivateCompetitionRequest {
  return {
    title: values.title,
    days: Number(values.days),
    initialCapital: normalizeDecimalInput(values.initialCapital),
    referenceCurrency: values.referenceCurrency,
  };
}

/** « K7QM-2XWP » : le code en deux groupes, plus facile à lire et à dicter. */
export function shownCode(code: string): string {
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}
