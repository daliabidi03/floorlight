import { zodResolver } from "@hookform/resolvers/zod";
import { RotateCcw } from "lucide-react";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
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

import { parameterEffect } from "../utils/parameter-effects";
import {
  PARAMETER_DISPLAY,
  enteredLimits,
  enteredUnit,
  formatParameter,
  fromEntered,
  toEntered,
} from "../utils/model-parameters";
import { ChangeReview, type SettingChange } from "./ChangeReview";
import { EffectPreview } from "./EffectPreview";

interface ParametersFormProps {
  parameters: ParameterValue[];
  /** Valeurs par défaut, rétablies dans le formulaire par « Réinitialiser » */
  defaults: ParameterValue[];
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

function enteredOf(values: ParameterValue[]): EnteredValues {
  return Object.fromEntries(values.map(({ name, value }) => [name, toEntered(name, value)]));
}

/** L'aide d'un champ : ce qu'il change, ses bornes et sa valeur par défaut. */
function hintOf(
  name: ParameterName,
  limit: ParameterLimitsResponse | undefined,
  defaultValue: number | undefined,
  unit: string,
): string {
  const parts = [PARAMETER_DISPLAY[name].explanation];
  if (limit !== undefined) {
    const bounds = enteredLimits(limit);
    parts.push(
      `Entre ${formatPlainNumber(bounds.minimum)} et ${formatPlainNumber(bounds.maximum)} ${unit}.`,
    );
  }
  if (defaultValue !== undefined) {
    parts.push(`Par défaut : ${formatPlainNumber(toEntered(name, defaultValue))} ${unit}.`);
  }
  return parts.join(" ");
}

/**
 * Formulaire des paramètres d'un modèle de prix ou d'une courbe des taux (ADM-06, ADR-022 D11) :
 * chaque réglage avec son explication, ses bornes, sa valeur par défaut et l'aperçu de son effet ;
 * « Réinitialiser » remet les valeurs par défaut ; rien n'est enregistré sans confirmation.
 */
export function ParametersForm({
  parameters,
  defaults,
  limits,
  currency,
  isPending,
  problem,
  onSubmit,
  onCancel,
}: ParametersFormProps) {
  const form = useForm<EnteredValues>({
    resolver: zodResolver(schemaFor(parameters, limits)),
    defaultValues: enteredOf(parameters),
  });
  const entered = useWatch({ control: form.control });
  const [review, setReview] = useState<{
    changes: SettingChange[];
    values: ParameterValue[];
  } | null>(null);
  const [isUnchanged, setUnchanged] = useState(false);
  const errors = form.formState.errors;
  const defaultEntered = enteredOf(defaults);
  const isAtDefaults = parameters.every(
    ({ name }) => entered[name] !== undefined && entered[name] === defaultEntered[name],
  );
  /** Les valeurs saisies, dans l'unité du moteur : celles de l'aperçu de l'effet. */
  const engineValues: Partial<Record<ParameterName, number>> = Object.fromEntries(
    parameters.map(({ name }) => {
      const value = entered[name];
      return [name, value === undefined ? Number.NaN : fromEntered(name, value)];
    }),
  );

  const check = form.handleSubmit((values) => {
    const proposed = parameters.map(({ name }) => ({
      name,
      value: fromEntered(name, values[name] ?? 0),
    }));
    const changes = proposed.flatMap(({ name, value }): SettingChange[] => {
      const current = parameters.find((item) => item.name === name)?.value;
      return current === undefined || current === value
        ? []
        : [
            {
              label: PARAMETER_DISPLAY[name].label,
              before: formatParameter(name, current, currency),
              after: formatParameter(name, value, currency),
            },
          ];
    });
    setUnchanged(changes.length === 0);
    if (changes.length > 0) {
      setReview({ changes, values: proposed });
    }
  });

  if (review !== null) {
    return (
      <div className="flex flex-col gap-4">
        <ChangeReview changes={review.changes} />
        {problem !== null && <ProblemNotice problem={problem} />}
        <div className="flex justify-end gap-3">
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              setReview(null);
            }}
          >
            Revenir
          </Button>
          <Button
            type="button"
            disabled={isPending}
            onClick={() => {
              onSubmit(review.values);
            }}
          >
            Confirmer
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={(event) => void check(event)} className="flex flex-col gap-5">
      {parameters.map(({ name }) => {
        const display = PARAMETER_DISPLAY[name];
        const unit = enteredUnit(name, currency);
        const limit = limits.find((item) => item.name === name);
        const defaultValue = defaults.find((item) => item.name === name)?.value;
        return (
          <div key={name} className="flex flex-col gap-1.5">
            <div className="flex items-start gap-2">
              <TextField
                className="flex-1"
                label={`${display.label} (${unit})`}
                type="number"
                inputMode="decimal"
                step="any"
                hint={hintOf(name, limit, defaultValue, unit)}
                error={errors[name]?.message}
                {...form.register(name, { valueAsNumber: true })}
              />
              <div className="mt-7">
                <InfoBubble code={display.glossaryCode} label={display.label} />
              </div>
            </div>
            <EffectPreview text={parameterEffect(name, engineValues, currency)} />
          </div>
        );
      })}
      {isUnchanged && (
        <p role="status" className="text-sm text-text-muted">
          Aucun changement : ces valeurs sont déjà en vigueur.
        </p>
      )}
      {problem !== null && <ProblemNotice problem={problem} />}
      <div className="flex flex-wrap items-center justify-end gap-3">
        <Button
          type="button"
          variant="ghost"
          icon={<RotateCcw size={16} aria-hidden="true" />}
          disabled={isAtDefaults}
          onClick={() => {
            setUnchanged(false);
            form.reset(defaultEntered, { keepDefaultValues: true });
          }}
          className="mr-auto"
        >
          Réinitialiser
        </Button>
        <Button type="button" variant="secondary" onClick={onCancel}>
          Annuler
        </Button>
        <Button type="submit">Appliquer</Button>
      </div>
    </form>
  );
}
