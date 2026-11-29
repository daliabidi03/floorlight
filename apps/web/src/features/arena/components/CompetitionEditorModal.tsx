import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";

import { currencyOptionLabel, REFERENCE_CURRENCIES } from "@/shared/i18n/currencies";
import type { CompetitionRequest, CompetitionResponse } from "@/shared/lib/api/generated/core-api";
import { Button } from "@/shared/ui/Button";
import { DateField } from "@/shared/ui/DateField";
import { Modal } from "@/shared/ui/Modal";
import { Notice } from "@/shared/ui/Notice";
import { SelectField } from "@/shared/ui/SelectField";
import { TextAreaField } from "@/shared/ui/TextAreaField";
import { TextField } from "@/shared/ui/TextField";

import {
  competitionFormSchema,
  type CompetitionFormValues,
  MAX_DESCRIPTION_LENGTH,
  MAX_RULES_LENGTH,
  toFormValues,
  toRequest,
} from "../utils/competition-form";

interface CompetitionEditorModalProps {
  onOpenChange: (open: boolean) => void;
  /** Le concours modifié ; null pour en écrire un nouveau. */
  competition: CompetitionResponse | null;
  onSave: (request: CompetitionRequest) => void;
  isSaving: boolean;
  problem: string | null;
}

/**
 * Écrire ou modifier un concours (FOR-06, ADR-026 D4) : titre, description, règles, dates,
 * capital et devise de chaque portefeuille dédié. Un concours commencé ne se modifie plus ; le
 * serveur vérifie les bornes et explique tout refus.
 */
export function CompetitionEditorModal({
  onOpenChange,
  competition,
  onSave,
  isSaving,
  problem,
}: CompetitionEditorModalProps) {
  const form = useForm<CompetitionFormValues>({
    resolver: zodResolver(competitionFormSchema),
    defaultValues: toFormValues(competition, new Date()),
  });
  const { register, handleSubmit, formState } = form;
  const errors = formState.errors;
  return (
    <Modal
      open
      onOpenChange={onOpenChange}
      isWide
      title={competition === null ? "Nouveau concours" : `Modifier « ${competition.title} »`}
      description="Dates dans votre fuseau horaire. Chaque inscrit reçoit un portefeuille dédié de ce capital, tradé seulement entre le début et la fin."
      footer={
        <Button type="submit" form="competition-editor" disabled={isSaving}>
          {isSaving ? "Enregistrement…" : "Enregistrer le concours"}
        </Button>
      }
    >
      <form
        id="competition-editor"
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) =>
          void handleSubmit((values) => {
            onSave(toRequest(values));
          })(event)
        }
      >
        {problem !== null && (
          <Notice tone="error" title="Concours refusé">
            {problem}
          </Notice>
        )}
        <TextField label="Titre" error={errors.title?.message} {...register("title")} />
        <TextAreaField
          label="Description"
          hint={`Ce qui attend les élèves, ${String(MAX_DESCRIPTION_LENGTH)} caractères au plus.`}
          rows={3}
          error={errors.description?.message}
          {...register("description")}
        />
        <TextAreaField
          label="Règles"
          hint={`Actifs permis, conseils, ce qui compte : ${String(MAX_RULES_LENGTH)} caractères au plus.`}
          error={errors.rules?.message}
          {...register("rules")}
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Controller
            control={form.control}
            name="startsAt"
            render={({ field }) => (
              <DateField
                label="Début"
                hasTime
                error={errors.startsAt?.message}
                name={field.name}
                value={field.value}
                onValueChange={field.onChange}
                onBlur={field.onBlur}
                ref={field.ref}
              />
            )}
          />
          <Controller
            control={form.control}
            name="endsAt"
            render={({ field }) => (
              <DateField
                label="Fin"
                hasTime
                hint="D'une heure à un an après le début."
                error={errors.endsAt?.message}
                name={field.name}
                value={field.value}
                onValueChange={field.onChange}
                onBlur={field.onBlur}
                ref={field.ref}
              />
            )}
          />
          <TextField
            label="Capital de chaque portefeuille"
            inputMode="decimal"
            error={errors.initialCapital?.message}
            {...register("initialCapital")}
          />
          <SelectField
            label="Devise"
            options={REFERENCE_CURRENCIES.map((code) => ({
              value: code,
              label: currencyOptionLabel(code),
            }))}
            error={errors.referenceCurrency?.message}
            {...register("referenceCurrency")}
          />
        </div>
      </form>
    </Modal>
  );
}
