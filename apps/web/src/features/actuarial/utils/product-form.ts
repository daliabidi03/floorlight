import { z } from "zod";

import { normalizeDecimalInput } from "@/shared/i18n/decimal-input";
import type {
  InsuranceBranch,
  ProductRequest,
  ProductRequestCurrency,
  ProductResponse,
} from "@/shared/lib/api/generated/risk-lab";

const PERCENT = 100;
const MIN_NAME_LENGTH = 3;
const MAX_NAME_LENGTH = 80;
const MAX_LOADING_PERCENT = 80;
const MAX_TOTAL_LOADING_PERCENT = 90;
const AMOUNT_PATTERN = /^\d+(\.\d{1,2})?$/;
const LOADING_PATTERN = /^\d+(\.\d{1,2})?$/;

export const BRANCH_OPTIONS: { value: InsuranceBranch; label: string }[] = [
  { value: "MOTOR", label: "Automobile" },
  { value: "HOME", label: "Habitation" },
  { value: "HEALTH", label: "Santé" },
  { value: "TRAVEL", label: "Voyage" },
];

export const CURRENCY_OPTIONS: { value: ProductRequestCurrency; label: string }[] = [
  { value: "EUR", label: "EUR" },
  { value: "USD", label: "USD" },
  { value: "TND", label: "TND" },
];

function isAmount(input: string): boolean {
  return AMOUNT_PATTERN.test(normalizeDecimalInput(input));
}

function isLoading(input: string): boolean {
  const value = normalizeDecimalInput(input);
  return LOADING_PATTERN.test(value) && Number(value) <= MAX_LOADING_PERCENT;
}

export const productSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(MIN_NAME_LENGTH, `${String(MIN_NAME_LENGTH)} caractères au moins.`)
      .max(MAX_NAME_LENGTH, `${String(MAX_NAME_LENGTH)} caractères au plus.`),
    branch: z.enum(["MOTOR", "HOME", "HEALTH", "TRAVEL"]),
    coverages: z.string().trim().min(1, "Au moins une garantie."),
    deductible: z.string().refine(isAmount, "Un montant en chiffres, 0 si aucune franchise."),
    coverageLimit: z
      .string()
      .refine((input) => input.trim() === "" || isAmount(input), "Un montant, ou vide."),
    expenseLoading: z.string().refine(isLoading, "Un pourcentage, de 0 à 80."),
    profitLoading: z.string().refine(isLoading, "Un pourcentage, de 0 à 80."),
    currency: z.enum(["EUR", "USD", "TND"]),
  })
  .superRefine(({ expenseLoading, profitLoading, deductible, coverageLimit }, context) => {
    const total =
      Number(normalizeDecimalInput(expenseLoading)) + Number(normalizeDecimalInput(profitLoading));
    if (total >= MAX_TOTAL_LOADING_PERCENT) {
      context.addIssue({
        code: "custom",
        path: ["profitLoading"],
        message: `Frais et bénéfice doivent rester sous ${String(MAX_TOTAL_LOADING_PERCENT)} %.`,
      });
    }
    const limit = coverageLimit.trim();
    if (
      limit !== "" &&
      Number(normalizeDecimalInput(limit)) <= Number(normalizeDecimalInput(deductible))
    ) {
      context.addIssue({
        code: "custom",
        path: ["coverageLimit"],
        message: "Le plafond doit dépasser la franchise.",
      });
    }
  });

export type ProductValues = z.infer<typeof productSchema>;

export const EMPTY_PRODUCT: ProductValues = {
  name: "",
  branch: "MOTOR",
  coverages: "Responsabilité civile",
  deductible: "0",
  coverageLimit: "",
  expenseLoading: "25",
  profitLoading: "5",
  currency: "EUR",
};

function percentOf(ratio: string): string {
  return String(Number((Number(ratio) * PERCENT).toFixed(2))).replace(".", ",");
}

/** Ce que le formulaire montre pour un produit existant. */
export function valuesOf(product: ProductResponse): ProductValues {
  return {
    name: product.name,
    branch: product.branch,
    coverages: product.coverages.join(", "),
    deductible: product.deductible.replace(".", ","),
    coverageLimit: product.coverageLimit?.replace(".", ",") ?? "",
    expenseLoading: percentOf(product.expenseLoading),
    profitLoading: percentOf(product.profitLoading),
    currency: product.currency,
  };
}

function loadingRatio(percent: string): string {
  return (Number(normalizeDecimalInput(percent)) / PERCENT).toFixed(4);
}

/** La demande envoyée au serveur : montants à deux décimales, chargements en parts du tarif. */
export function toProductRequest(values: ProductValues): ProductRequest {
  const limit = values.coverageLimit.trim();
  return {
    name: values.name,
    branch: values.branch,
    coverages: values.coverages
      .split(",")
      .map((item) => item.trim())
      .filter((item) => item !== ""),
    deductible: Number(normalizeDecimalInput(values.deductible)).toFixed(2),
    coverageLimit: limit === "" ? null : Number(normalizeDecimalInput(limit)).toFixed(2),
    expenseLoading: loadingRatio(values.expenseLoading),
    profitLoading: loadingRatio(values.profitLoading),
    currency: values.currency,
  };
}
