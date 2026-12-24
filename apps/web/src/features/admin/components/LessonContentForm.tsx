import type { ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { Controller, useFieldArray, useForm } from "react-hook-form";

import type { CatalogueResponse } from "@/shared/lib/api/generated/core-api";
import { Button } from "@/shared/ui/Button";
import type { ComboboxOption } from "@/shared/ui/combobox-options";
import { MultiCombobox } from "@/shared/ui/MultiCombobox";
import { Notice } from "@/shared/ui/Notice";
import { SelectField } from "@/shared/ui/SelectField";
import { TextAreaField } from "@/shared/ui/TextAreaField";
import { TextField } from "@/shared/ui/TextField";

import {
  LEVEL_LABELS,
  lessonFormSchema,
  type LessonFormValues,
} from "../utils/lesson-content-form";
import { LessonDiagramFields } from "./LessonDiagramFields";
import { LessonSectionFields } from "./LessonSectionFields";

interface LessonContentFormProps {
  catalogue: CatalogueResponse;
  glossaryOptions: ComboboxOption[];
  initial: LessonFormValues;
  isNew: boolean;
  isSaving: boolean;
  problem: string | null;
  onSubmit: (values: LessonFormValues) => void;
  /** L'état de la leçon et son aperçu, à côté du bouton d'enregistrement. */
  status?: ReactNode;
}

/**
 * Le contenu d'une leçon (ADM-03, ADR-027 D1) : identité, compétences, mots du glossaire, sections
 * et leurs blocs, schéma interactif, lien « Essayer dans le simulateur ». Le serveur vérifie avec
 * le même domaine que le contenu livré et explique un refus.
 */
export function LessonContentForm({
  catalogue,
  glossaryOptions,
  initial,
  isNew,
  isSaving,
  problem,
  onSubmit,
  status,
}: LessonContentFormProps) {
  const form = useForm<LessonFormValues>({
    resolver: zodResolver(lessonFormSchema),
    defaultValues: initial,
  });
  const { register, handleSubmit, control, formState } = form;
  const errors = formState.errors;
  const sections = useFieldArray({ control, name: "sections" });
  return (
    <form
      noValidate
      aria-label="Contenu de la leçon"
      className="flex max-w-3xl flex-col gap-5"
      onSubmit={(event) => void handleSubmit(onSubmit)(event)}
    >
      {problem !== null && (
        <Notice tone="error" title="Leçon non enregistrée">
          {problem}
        </Notice>
      )}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {isNew && (
          <SelectField
            label="Parcours"
            options={Object.entries(LEVEL_LABELS).map(([value, label]) => ({ value, label }))}
            {...register("level")}
          />
        )}
        <TextField
          label="Titre"
          maxLength={90}
          error={errors.title?.message}
          {...register("title")}
        />
        <TextField
          label="Durée (minutes)"
          type="number"
          min={1}
          max={15}
          error={errors.durationMinutes?.message}
          {...register("durationMinutes", { valueAsNumber: true })}
        />
      </div>
      <TextAreaField
        label="Résumé"
        rows={2}
        maxLength={240}
        error={errors.summary?.message}
        {...register("summary")}
      />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <TextAreaField
          label="Compétences"
          hint="Une par ligne : acquises quand l'élève réussit le quiz de la leçon."
          rows={3}
          error={errors.skillsText?.message}
          {...register("skillsText")}
        />
        <Controller
          control={control}
          name="glossaryCodes"
          render={({ field }) => (
            <MultiCombobox
              label="Mots du glossaire"
              hint="Ceux que la leçon explique : leur bulle « C'est quoi ? » y renvoie."
              options={glossaryOptions}
              values={field.value}
              onChange={field.onChange}
              placeholder="Tapez quelques lettres"
            />
          )}
        />
      </div>
      {errors.glossaryCodes?.message !== undefined && (
        <p className="text-sm text-loss-text">{errors.glossaryCodes.message}</p>
      )}
      <div className="flex flex-col gap-3">
        {sections.fields.map((field, index) => (
          <LessonSectionFields
            key={field.id}
            index={index}
            count={sections.fields.length}
            control={control}
            register={register}
            headingError={errors.sections?.[index]?.heading?.message}
            onMove={(from, to) => {
              sections.move(from, to);
            }}
            onRemove={() => {
              sections.remove(index);
            }}
          />
        ))}
        <Button
          variant="secondary"
          className="w-fit"
          icon={<Plus size={16} aria-hidden="true" />}
          onClick={() => {
            sections.append({
              heading: "",
              blocks: [{ kind: "PARAGRAPH", text: "", itemsText: "" }],
            });
          }}
        >
          Ajouter une section
        </Button>
      </div>
      <LessonDiagramFields
        diagramTypes={catalogue.diagramTypes}
        control={control}
        register={register}
        errors={errors}
      />
      <fieldset className="grid grid-cols-1 gap-3 rounded-card border border-border p-4 md:grid-cols-2">
        <legend className="px-1 text-sm font-medium">Essayer dans le simulateur</legend>
        <TextField
          label="Libellé du lien"
          error={errors.simulatorLabel?.message}
          {...register("simulatorLabel")}
        />
        <TextField
          label="Écran"
          hint={`Un écran de l'application : ${catalogue.simulatorScreens.join(", ")} (paramètres permis, ex. /trade?symbol=KO).`}
          error={errors.simulatorPath?.message}
          {...register("simulatorPath")}
        />
      </fieldset>
      {/* L'état, l'aperçu et l'enregistrement restent à portée pendant le défilement */}
      <div className="sticky bottom-0 z-10 flex flex-wrap items-center gap-3 rounded-card border border-border bg-surface-2 px-4 py-3 max-md:bottom-20">
        <Button type="submit" disabled={isSaving}>
          {isNew ? "Créer le brouillon" : "Enregistrer la leçon"}
        </Button>
        {status}
      </div>
    </form>
  );
}
