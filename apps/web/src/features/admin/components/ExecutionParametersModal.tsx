import { RotateCcw, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import { ASSET_CLASS_LABELS } from "@/features/markets/utils/labels";
import { formatNumber, formatPlainNumber } from "@/shared/i18n/format";
import { normalizeDecimalInput } from "@/shared/i18n/decimal-input";
import type { ExecutionParametersResponse } from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import { TextField } from "@/shared/ui/TextField";
import { useToastStore } from "@/shared/ui/toast-store";

import { useSaveExecutionParameters } from "../hooks/useExecutionParameters";
import {
  EXECUTION_FIELD_ORDER,
  EXECUTION_FIELDS,
  type ExecutionField,
  defaultsOf,
  valuesOf,
} from "../utils/execution-parameters";
import { typicalOrderCost } from "../utils/parameter-effects";
import { ChangeReview, type SettingChange } from "./ChangeReview";
import { EffectPreview } from "./EffectPreview";

type ExecutionValues = Record<ExecutionField, string>;

/** Un nombre dans ses bornes, sinon le message à afficher sous le champ. */
function problemOf(field: ExecutionField, input: string): string | undefined {
  const { min, max } = EXECUTION_FIELDS[field];
  const value = Number(normalizeDecimalInput(input));
  if (input.trim() === "" || Number.isNaN(value)) {
    return "Un nombre, en chiffres.";
  }
  if (value < min || value > max || (field === "maxParticipation" && value === 0)) {
    return `Entre ${String(min).replace(".", ",")} et ${String(max).replace(".", ",")}.`;
  }
  return undefined;
}

function numberOf(input: string | undefined): number {
  return input === undefined || input.trim() === ""
    ? Number.NaN
    : Number(normalizeDecimalInput(input));
}

/** F-ADM-03 sur les valeurs saisies : le coût d'un ordre égal à 1 % du volume quotidien. */
function costPreview(values: Partial<ExecutionValues>): string | null {
  const cost = typicalOrderCost(
    numberOf(values.spreadBps),
    numberOf(values.commissionBps),
    numberOf(values.impactCoefficient),
    numberOf(values.defaultAnnualVolatility),
  );
  if (!Number.isFinite(cost.total)) {
    return null;
  }
  return `un ordre égal à 1 % du volume quotidien coûte environ ${formatNumber(cost.total, 1)} points de base : fourchette ${formatNumber(cost.halfSpread, 1)}, frais ${formatNumber(cost.commission, 1)}, glissement ${formatNumber(cost.impact, 1)} (volatilité par défaut de la classe).`;
}

/** L'aide d'un champ : ce qu'il change, son unité, ses bornes et sa valeur par défaut. */
function hintOf(field: ExecutionField, defaultValue: string): string {
  const { explanation, unit, min, max } = EXECUTION_FIELDS[field];
  const unitText = `${unit.charAt(0).toUpperCase()}${unit.slice(1)}`;
  return `${explanation} ${unitText} ; entre ${formatPlainNumber(min)} et ${formatPlainNumber(max)} ; par défaut : ${formatPlainNumber(defaultValue)}.`;
}

/**
 * Réglage des coûts d'exécution d'une classe d'actif (TRD-02, ADM-06, ADR-022 D11) : explication,
 * bornes et valeur par défaut de chaque coût, aperçu du coût d'un ordre type, « Réinitialiser »,
 * puis confirmation. Valables pour les exécutions suivantes, inscrits au journal d'audit.
 */
export function ExecutionParametersModal({
  parameters,
}: {
  parameters: ExecutionParametersResponse;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [changes, setChanges] = useState<SettingChange[] | null>(null);
  const [isUnchanged, setUnchanged] = useState(false);
  const save = useSaveExecutionParameters();
  const notify = useToastStore((state) => state.notify);
  const label = ASSET_CLASS_LABELS[parameters.assetClass].plural;
  const current = valuesOf(parameters);
  const defaults = defaultsOf(parameters);
  const form = useForm<ExecutionValues>({ defaultValues: current });
  const entered = useWatch({ control: form.control });
  const isAtDefaults = EXECUTION_FIELD_ORDER.every(
    (field) => numberOf(entered[field]) === Number(defaults[field]),
  );

  const check = form.handleSubmit((values) => {
    let hasProblem = false;
    for (const field of EXECUTION_FIELD_ORDER) {
      const problem = problemOf(field, values[field]);
      if (problem !== undefined) {
        form.setError(field, { message: problem });
        hasProblem = true;
      }
    }
    if (hasProblem) {
      return;
    }
    const changed = EXECUTION_FIELD_ORDER.filter(
      (field) => numberOf(values[field]) !== Number(current[field]),
    ).map((field): SettingChange => ({
      label: EXECUTION_FIELDS[field].label,
      before: formatPlainNumber(current[field]),
      after: formatPlainNumber(normalizeDecimalInput(values[field])),
    }));
    setUnchanged(changed.length === 0);
    setChanges(changed.length === 0 ? null : changed);
  });

  function confirm() {
    const values = form.getValues();
    const data = Object.fromEntries(
      EXECUTION_FIELD_ORDER.map((field) => [field, normalizeDecimalInput(values[field])]),
    ) as ExecutionValues;
    save.mutate(
      { assetClass: parameters.assetClass, data: { ...data, version: parameters.version } },
      {
        onSuccess: () => {
          notify({
            tone: "success",
            title: "Coûts d'exécution enregistrés",
            description: `${label} : valables pour les prochaines exécutions.`,
          });
          setIsOpen(false);
        },
      },
    );
  }

  return (
    <Modal
      open={isOpen}
      onOpenChange={(next) => {
        setIsOpen(next);
        setChanges(null);
        setUnchanged(false);
        save.reset();
        form.reset(current);
      }}
      title={`Coûts d'exécution : ${label}`}
      description="Valables pour les exécutions suivantes ; la modification est inscrite au journal d'audit."
      trigger={
        <Button
          variant="secondary"
          size="sm"
          icon={<SlidersHorizontal size={16} aria-hidden="true" />}
          aria-label={`Régler les coûts : ${label}`}
        >
          Régler
        </Button>
      }
    >
      {changes !== null ? (
        <div className="flex flex-col gap-4">
          <ChangeReview changes={changes} />
          {save.isError && <ProblemNotice problem={toProblem(save.error)} />}
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setChanges(null);
              }}
            >
              Revenir
            </Button>
            <Button type="button" disabled={save.isPending} onClick={confirm}>
              Confirmer
            </Button>
          </div>
        </div>
      ) : (
        <form noValidate onSubmit={(event) => void check(event)} className="flex flex-col gap-4">
          {EXECUTION_FIELD_ORDER.map((field) => {
            const { label: fieldLabel, glossaryCode } = EXECUTION_FIELDS[field];
            return (
              <TextField
                key={field}
                label={fieldLabel}
                {...(glossaryCode === undefined ? {} : { glossaryCode })}
                hint={hintOf(field, defaults[field])}
                inputMode="decimal"
                autoComplete="off"
                error={form.formState.errors[field]?.message}
                {...form.register(field)}
              />
            );
          })}
          <EffectPreview text={costPreview(entered)} />
          {isUnchanged && (
            <p role="status" className="text-sm text-text-muted">
              Aucun changement : ces valeurs sont déjà en vigueur.
            </p>
          )}
          <div className="flex flex-wrap items-center justify-end gap-3">
            <Button
              type="button"
              variant="ghost"
              icon={<RotateCcw size={16} aria-hidden="true" />}
              disabled={isAtDefaults}
              onClick={() => {
                setUnchanged(false);
                form.reset(defaults, { keepDefaultValues: true });
              }}
              className="mr-auto"
            >
              Réinitialiser
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setIsOpen(false);
              }}
            >
              Annuler
            </Button>
            <Button type="submit">Appliquer</Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
