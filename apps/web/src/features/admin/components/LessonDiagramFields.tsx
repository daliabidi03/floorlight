import { type Control, type FieldErrors, type UseFormRegister, useWatch } from "react-hook-form";

import type { DiagramKindResponse } from "@/shared/lib/api/generated/core-api";
import { SelectField } from "@/shared/ui/SelectField";
import { TextAreaField } from "@/shared/ui/TextAreaField";
import { TextField } from "@/shared/ui/TextField";

import {
  DIAGRAM_LABELS,
  diagramVariantLabel,
  type LessonFormValues,
} from "../utils/lesson-content-form";

interface LessonDiagramFieldsProps {
  diagramTypes: DiagramKindResponse[];
  control: Control<LessonFormValues>;
  register: UseFormRegister<LessonFormValues>;
  errors: FieldErrors<LessonFormValues>;
}

/**
 * Le schéma interactif d'une leçon (ADR-023 D4) : choisi dans le catalogue, avec ses valeurs de
 * départ, sa variante s'il en a, sa légende. Chaque schéma est un composant dessiné et testé :
 * l'éditeur choisit, il ne dessine pas (ADR-027).
 */
export function LessonDiagramFields({
  diagramTypes,
  control,
  register,
  errors,
}: LessonDiagramFieldsProps) {
  const type = useWatch({ control, name: "diagram.type" });
  const chosen = diagramTypes.find((kind) => kind.type === type);
  return (
    <fieldset className="flex flex-col gap-3 rounded-card border border-border p-4">
      <legend className="px-1 text-sm font-medium">Schéma interactif</legend>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <SelectField
          label="Schéma"
          error={errors.diagram?.type?.message}
          options={[
            { value: "", label: "Choisir un schéma" },
            ...diagramTypes.map((kind) => ({ value: kind.type, label: DIAGRAM_LABELS[kind.type] })),
          ]}
          {...register("diagram.type")}
        />
        {chosen !== undefined && chosen.variants.length > 0 && (
          <SelectField
            label="Variante"
            options={chosen.variants.map((variant) => ({
              value: variant,
              label: diagramVariantLabel(variant),
            }))}
            {...register("diagram.variant")}
          />
        )}
        <TextField
          label="Devise des montants"
          hint="Code ISO, facultatif (TND, USD…)."
          maxLength={3}
          {...register("diagram.currency")}
        />
        <TextField
          label="Légende"
          error={errors.diagram?.caption?.message}
          {...register("diagram.caption")}
        />
      </div>
      {chosen !== undefined && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {chosen.parameterNames.map((name) => (
            <TextField
              key={name}
              label={`Valeur de départ : ${name}`}
              inputMode="decimal"
              {...register(`diagram.parameters.${name}`)}
            />
          ))}
        </div>
      )}
      {type === "MOVING_AVERAGE" && (
        <TextAreaField
          label="Série de cours d'illustration"
          hint="Synthétique, un cours par ligne ; au moins autant que la période longue."
          rows={5}
          {...register("diagram.seriesText")}
        />
      )}
    </fieldset>
  );
}
