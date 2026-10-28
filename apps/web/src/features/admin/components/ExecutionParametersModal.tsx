import { SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import { ASSET_CLASS_LABELS } from "@/features/markets/utils/labels";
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
  valuesOf,
} from "../utils/execution-parameters";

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

/**
 * Réglage des coûts d'exécution d'une classe d'actif (TRD-02, ADM-06) : valables pour les
 * exécutions suivantes, inscrits au journal d'audit.
 */
export function ExecutionParametersModal({
  parameters,
}: {
  parameters: ExecutionParametersResponse;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const save = useSaveExecutionParameters();
  const notify = useToastStore((state) => state.notify);
  const label = ASSET_CLASS_LABELS[parameters.assetClass].plural;
  const form = useForm<Record<ExecutionField, string>>({ defaultValues: valuesOf(parameters) });

  const submit = form.handleSubmit((values) => {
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
    const data = Object.fromEntries(
      EXECUTION_FIELD_ORDER.map((field) => [field, normalizeDecimalInput(values[field])]),
    ) as Record<ExecutionField, string>;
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
  });

  return (
    <Modal
      open={isOpen}
      onOpenChange={(next) => {
        setIsOpen(next);
        save.reset();
        form.reset(valuesOf(parameters));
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
      <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
        {EXECUTION_FIELD_ORDER.map((field) => {
          const { label: fieldLabel, unit, glossaryCode } = EXECUTION_FIELDS[field];
          return (
            <TextField
              key={field}
              label={fieldLabel}
              {...(glossaryCode === undefined ? {} : { glossaryCode })}
              hint={unit}
              inputMode="decimal"
              autoComplete="off"
              error={form.formState.errors[field]?.message}
              {...form.register(field)}
            />
          );
        })}
        {save.isError && <ProblemNotice problem={toProblem(save.error)} />}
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
          <Button type="submit" disabled={save.isPending}>
            Enregistrer
          </Button>
        </div>
      </form>
    </Modal>
  );
}
