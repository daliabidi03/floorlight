import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useNavigate } from "react-router";
import { z } from "zod";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import {
  currencyOptionLabel,
  formatAmount,
  MINOR_UNITS,
  REFERENCE_CURRENCIES,
} from "@/shared/i18n/currencies";
import { normalizeDecimalInput } from "@/shared/i18n/decimal-input";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import { SelectField } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";
import { useToastStore } from "@/shared/ui/toast-store";

import { useOpenPortfolioAction } from "../hooks/usePortfolios";
import {
  decimalsHint,
  MAX_INITIAL_CAPITAL,
  MAX_PORTFOLIO_NAME_LENGTH,
  MIN_INITIAL_CAPITAL,
  SUGGESTED_INITIAL_CAPITAL,
} from "../utils/capital";

const openSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Donnez un nom au portefeuille.")
      .max(MAX_PORTFOLIO_NAME_LENGTH, `${String(MAX_PORTFOLIO_NAME_LENGTH)} caractères au plus.`),
    referenceCurrency: z.enum(REFERENCE_CURRENCIES),
    initialCapital: z.string(),
  })
  .superRefine(({ referenceCurrency, initialCapital }, context) => {
    const amount = normalizeDecimalInput(initialCapital);
    const decimals = MINOR_UNITS[referenceCurrency];
    const pattern = decimals === 0 ? /^\d+$/ : new RegExp(`^\\d+(\\.\\d{1,${String(decimals)}})?$`);
    const value = Number(amount);
    if (!pattern.test(amount)) {
      context.addIssue({
        code: "custom",
        path: ["initialCapital"],
        message: `Un montant en chiffres, ${decimalsHint(referenceCurrency)}.`,
      });
    } else if (value < MIN_INITIAL_CAPITAL || value > MAX_INITIAL_CAPITAL) {
      context.addIssue({
        code: "custom",
        path: ["initialCapital"],
        message: `De ${formatAmount(MIN_INITIAL_CAPITAL, referenceCurrency)} à ${formatAmount(MAX_INITIAL_CAPITAL, referenceCurrency)}.`,
      });
    }
  });
type OpenValues = z.infer<typeof openSchema>;

interface OpenPortfolioModalProps {
  /** Libellé du bouton : « Ouvrir mon premier portefeuille » quand la liste est vide. */
  triggerLabel?: string;
  /** Secondaire quand la page montre déjà des portefeuilles : le contenu passe avant le bouton. */
  triggerVariant?: "primary" | "secondary";
}

/**
 * Ouverture d'un portefeuille virtuel (TRD-04) : un nom, une devise de référence parmi six et un
 * capital initial. Le serveur vérifie les bornes et l'unicité du nom ; le portefeuille s'ouvre
 * ensuite sur sa page.
 */
export function OpenPortfolioModal({
  triggerLabel = "Ouvrir un portefeuille",
  triggerVariant = "primary",
}: OpenPortfolioModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const open = useOpenPortfolioAction();
  const navigate = useNavigate();
  const notify = useToastStore((state) => state.notify);
  const preferredCurrency = usePreferencesStore((state) => state.referenceCurrency);
  const form = useForm<OpenValues>({
    resolver: zodResolver(openSchema),
    defaultValues: {
      name: "",
      referenceCurrency: preferredCurrency,
      initialCapital: SUGGESTED_INITIAL_CAPITAL,
    },
  });
  const errors = form.formState.errors;
  const currency = useWatch({ control: form.control, name: "referenceCurrency" });

  const submit = form.handleSubmit(({ name, referenceCurrency, initialCapital }) => {
    open.mutate(
      { data: { name, referenceCurrency, initialCapital: normalizeDecimalInput(initialCapital) } },
      {
        onSuccess: ({ data: portfolio }) => {
          notify({
            tone: "success",
            title: "Portefeuille ouvert",
            description: `${portfolio.name} : ${formatAmount(portfolio.cash, portfolio.referenceCurrency)} de liquidités.`,
          });
          setIsOpen(false);
          form.reset();
          void navigate(`/portfolios/${portfolio.id}`);
        },
      },
    );
  });

  return (
    <Modal
      open={isOpen}
      onOpenChange={(next) => {
        setIsOpen(next);
        open.reset();
      }}
      title="Ouvrir un portefeuille"
      description="De l'argent virtuel pour s'entraîner : aucun euro réel n'est engagé."
      trigger={
        <Button variant={triggerVariant} icon={<Plus size={16} aria-hidden="true" />}>
          {triggerLabel}
        </Button>
      }
    >
      <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
        <TextField
          label="Nom"
          hint="Par exemple « Actions européennes » ou « Concours de novembre »."
          autoComplete="off"
          error={errors.name?.message}
          {...form.register("name")}
        />
        <SelectField
          label="Devise de référence"
          glossaryCode="reference-currency"
          options={REFERENCE_CURRENCIES.map((code) => ({
            value: code,
            label: currencyOptionLabel(code),
          }))}
          {...form.register("referenceCurrency")}
        />
        <TextField
          label={`Capital initial (${currency})`}
          glossaryCode="initial-capital"
          inputMode="decimal"
          autoComplete="off"
          hint={`De ${formatAmount(MIN_INITIAL_CAPITAL, currency)} à ${formatAmount(MAX_INITIAL_CAPITAL, currency)}, ${decimalsHint(currency)}.`}
          error={errors.initialCapital?.message}
          {...form.register("initialCapital")}
        />
        {open.isError && <ProblemNotice problem={toProblem(open.error)} />}
        <div className="flex justify-end gap-3">
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              setIsOpen(false);
            }}
          >
            Annuler
          </Button>
          <Button type="submit" disabled={open.isPending}>
            Ouvrir
          </Button>
        </div>
      </form>
    </Modal>
  );
}
