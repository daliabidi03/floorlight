import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import type {
  ParameterLimitsResponse,
  ParameterName,
  ParameterValue,
} from "@/shared/lib/api/generated/market-engine";
import { formatPlainNumber } from "@/shared/i18n/format";
import type { ProblemDetails } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { TextField } from "@/shared/ui/TextField";

import {
  PARAMETER_DISPLAY,
  enteredLimits,
  enteredUnit,
  fromEntered,
  toEntered,
} from "../utils/model-parameters";

interface ParametersFormProps {
  parameters: ParameterValue[];
  limits: ParameterLimitsResponse[];
  /** Devise de cotation : unité d'un prix d'équilibre */
  currency: string;
  isPending: boolean;
  problem: ProblemDetails | null;
  onSubmit: (parameters: ParameterValue[]) => void;
  onCancel: () => void;
}

type EnteredValues = Partial<Record<ParameterName, number>>;

/** Un champ par paramètre, dans l'unité de l'administrateur, borné comme côté serveur. */
function schemaFor(parameters: ParameterValue[], limits: ParameterLimitsResponse[]) {
  const fields = parameters.map(({ name }) => {
    const limit = limits.find((item) => item.name === name);
    const bounds = limit === undefined ? null : enteredLimits(limit);
    let field = z.number({ error: "Indiquez une valeur." });
    if (bounds !== null) {
      field = field
        .min(bounds.minimum, `${formatPlainNumber(bounds.minimum)} au moins.`)
        .max(bounds.maximum, `${formatPlainNumber(bounds.maximum)} au plus.`);
    }
    return [name, field] as const;
  });
  return z.object(Object.fromEntries(fields));
}

/** Formulaire des paramètres d'un modèle de prix ou d'une courbe des taux (ADM-06). */
export function ParametersForm({
  parameters,
  limits,
  currency,
  isPending,
  problem,
  onSubmit,
  onCancel,
}: ParametersFormProps) {
  const form = useForm<EnteredValues>({
    resolver: zodResolver(schemaFor(parameters, limits)),
    defaultValues: Object.fromEntries(
      parameters.map(({ name, value }) => [name, toEntered(name, value)]),
    ),
  });
  const errors = form.formState.errors;

  const submit = form.handleSubmit((entered) => {
    onSubmit(
      parameters.map(({ name }) => ({ name, value: fromEntered(name, entered[name] ?? 0) })),
    );
  });

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
      {parameters.map(({ name }) => {
        const display = PARAMETER_DISPLAY[name];
        const limit = limits.find((item) => item.name === name);
        const bounds = limit === undefined ? null : enteredLimits(limit);
        const unit = enteredUnit(name, currency);
        return (
          <div key={name} className="flex items-start gap-2">
            <TextField
              className="flex-1"
              label={`${display.label} (${unit})`}
              type="number"
              inputMode="decimal"
              step="any"
              hint={
                bounds === null
                  ? undefined
                  : `Entre ${formatPlainNumber(bounds.minimum)} et ${formatPlainNumber(bounds.maximum)} ${unit}.`
              }
              error={errors[name]?.message}
              {...form.register(name, { valueAsNumber: true })}
            />
            <div className="mt-7">
              <InfoBubble
                term={display.label}
                definition={display.definition}
                example={display.example}
              />
            </div>
          </div>
        );
      })}
      {problem !== null && <ProblemNotice problem={problem} />}
      <div className="flex justify-end gap-3">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Annuler
        </Button>
        <Button type="submit" disabled={isPending}>
          Appliquer
        </Button>
      </div>
    </form>
  );
}
