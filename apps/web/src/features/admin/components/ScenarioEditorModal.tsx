import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";

import type { ScenarioDefinitionSchemaOutput } from "@/shared/lib/api/generated/market-engine";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import { Notice } from "@/shared/ui/Notice";
import { SelectField } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";

import {
  scenarioFormSchema,
  type ScenarioFormValues,
  toDefinition,
  toFormValues,
} from "../utils/scenario-form";

const OBJECTIVE_OPTIONS = [
  { value: "MAX_DRAWDOWN", label: "Ne jamais perdre plus de X % depuis le plus haut" },
  { value: "MIN_FINAL_RETURN", label: "Finir avec un rendement d'au moins X %" },
  { value: "BEAT_REFERENCE", label: "Faire mieux que l'investisseur passif" },
];
const NUMBER = { valueAsNumber: true } as const;

interface ScenarioEditorModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** La définition de départ : celle du scénario modifié, ou celle dont on part. */
  initial: ScenarioDefinitionSchemaOutput;
  /** Code du scénario modifié ; null pour en créer un (code à choisir). */
  existingCode: string | null;
  onSave: (definition: ReturnType<typeof toDefinition>) => void;
  isSaving: boolean;
  problem: string | null;
}

/**
 * Écrire ou modifier un scénario de marché (ADM-10, ADR-025) : l'identité, le récit, le
 * portefeuille de départ, l'objectif, puis les phases (séances, nouvelle, liquidité, et pour chaque
 * actif son mouvement et sa volatilité). Le serveur vérifie les bornes et explique tout refus.
 */
export function ScenarioEditorModal({
  open,
  onOpenChange,
  initial,
  existingCode,
  onSave,
  isSaving,
  problem,
}: ScenarioEditorModalProps) {
  const assets = initial.assets;
  const form = useForm<ScenarioFormValues>({
    resolver: zodResolver(scenarioFormSchema),
    defaultValues:
      existingCode === null
        ? { ...toFormValues(initial), code: "", title: "" }
        : toFormValues(initial),
  });
  const { register, handleSubmit, control, formState } = form;
  const errors = formState.errors;
  const phases = useFieldArray({ control, name: "phases" });
  const objectiveKind = useWatch({ control, name: "objectiveKind" });
  const isEditing = existingCode !== null;
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      isWide
      title={isEditing ? `Modifier « ${initial.title} »` : "Nouveau scénario"}
      description={
        isEditing
          ? "Les parties déjà commencées gardent la version prise à leur départ."
          : `À partir de « ${initial.title} » : changez le code, le titre, puis ce qui doit l'être.`
      }
      footer={
        <Button type="submit" form="scenario-editor" disabled={isSaving}>
          {isSaving ? "Enregistrement…" : "Enregistrer le scénario"}
        </Button>
      }
    >
      <form
        id="scenario-editor"
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(event) =>
          void handleSubmit((values) => {
            onSave(toDefinition(values, assets));
          })(event)
        }
      >
        {problem !== null && (
          <Notice tone="error" title="Scénario refusé">
            {problem}
          </Notice>
        )}
        <fieldset className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <legend className="mb-2 text-sm font-semibold">Identité</legend>
          <TextField
            label="Code"
            hint="Dans l'adresse des parties ; il ne change plus ensuite."
            disabled={isEditing}
            error={errors.code?.message}
            {...register("code")}
          />
          <TextField label="Titre" error={errors.title?.message} {...register("title")} />
          <div className="sm:col-span-2">
            <TextField
              label="Ce qui attend l'élève, en une phrase"
              error={errors.summary?.message}
              {...register("summary")}
            />
          </div>
        </fieldset>
        <fieldset className="grid grid-cols-1 gap-4">
          <legend className="mb-2 text-sm font-semibold">Récit</legend>
          <TextField
            label="Situation au départ"
            error={errors.context?.message}
            {...register("context")}
          />
          <TextField
            label="Épisode réel dont il s'inspire"
            error={errors.inspiration?.message}
            {...register("inspiration")}
          />
          <TextField
            label="Ce qu'il fallait retenir (débriefing)"
            error={errors.lesson?.message}
            {...register("lesson")}
          />
        </fieldset>
        <fieldset className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <legend className="mb-2 text-sm font-semibold">Portefeuille de départ et objectif</legend>
          <TextField
            label="Capital (USD)"
            type="number"
            error={errors.capital?.message}
            {...register("capital", NUMBER)}
          />
          {assets.map((asset) => (
            <TextField
              key={asset.code}
              label={`${asset.name} (% du capital)`}
              type="number"
              error={errors.allocation?.[asset.code]?.message}
              {...register(`allocation.${asset.code}`, NUMBER)}
            />
          ))}
          <SelectField
            label="Objectif"
            options={OBJECTIVE_OPTIONS}
            {...register("objectiveKind")}
          />
          {objectiveKind !== "BEAT_REFERENCE" && (
            <TextField
              label="Seuil X (%)"
              type="number"
              hint={
                objectiveKind === "MAX_DRAWDOWN"
                  ? "Perte maximale depuis le plus haut : 10 pour 10 %."
                  : "Rendement à atteindre : -5 pour une perte de 5 % au plus."
              }
              error={errors.objectiveThreshold?.message}
              {...register("objectiveThreshold", NUMBER)}
            />
          )}
        </fieldset>
        <fieldset className="flex flex-col gap-4">
          <legend className="mb-2 text-sm font-semibold">Phases, dans l&apos;ordre</legend>
          {errors.phases?.root?.message !== undefined && (
            <p className="text-sm text-loss-text">{errors.phases.root.message}</p>
          )}
          {phases.fields.map((field, index) => (
            <div
              key={field.id}
              className="flex flex-col gap-3 rounded-card border border-border p-4"
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold">Phase {index + 1}</h3>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<Trash2 size={16} aria-hidden="true" />}
                  aria-label={`Retirer la phase ${String(index + 1)}`}
                  onClick={() => {
                    phases.remove(index);
                  }}
                  disabled={phases.fields.length === 1}
                >
                  Retirer
                </Button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <TextField
                  label="Titre de la phase"
                  error={errors.phases?.[index]?.title?.message}
                  {...register(`phases.${index}.title`)}
                />
                <TextField
                  label="Séances"
                  type="number"
                  error={errors.phases?.[index]?.sessions?.message}
                  {...register(`phases.${index}.sessions`, NUMBER)}
                />
                <TextField
                  label="Liquidité (1 : normale)"
                  type="number"
                  error={errors.phases?.[index]?.liquidityFactor?.message}
                  {...register(`phases.${index}.liquidityFactor`, NUMBER)}
                />
              </div>
              <TextField
                label="Nouvelle qui ouvre la phase"
                error={errors.phases?.[index]?.headline?.message}
                {...register(`phases.${index}.headline`)}
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {assets.map((asset) => (
                  <div key={asset.code} className="grid grid-cols-2 gap-2">
                    <TextField
                      label={`${asset.name} : mouvement (%)`}
                      type="number"
                      {...register(`phases.${index}.moves.${asset.code}.totalReturn`, NUMBER)}
                    />
                    <TextField
                      label={`${asset.name} : volatilité (%)`}
                      type="number"
                      {...register(`phases.${index}.moves.${asset.code}.volatility`, NUMBER)}
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
          <div>
            <Button
              variant="secondary"
              size="sm"
              icon={<Plus size={16} aria-hidden="true" />}
              disabled={phases.fields.length >= 6}
              onClick={() => {
                const last = form.getValues("phases").at(-1);
                if (last !== undefined) {
                  phases.append({ ...last, title: "Nouvelle phase", headline: "Ce qui arrive." });
                }
              }}
            >
              Ajouter une phase
            </Button>
          </div>
        </fieldset>
      </form>
    </Modal>
  );
}
