import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import type { PrivateCompetitionRequest } from "@/shared/lib/api/generated/core-api";
import { currencyOptionLabel, REFERENCE_CURRENCIES } from "@/shared/i18n/currencies";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import { Notice } from "@/shared/ui/Notice";
import { SelectField } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";

import {
  NEW_PRIVATE_COMPETITION,
  PRIVATE_DURATIONS,
  privateCompetitionSchema,
  type PrivateCompetitionValues,
  toPrivateRequest,
} from "../utils/private-competition-form";

interface PrivateCompetitionModalProps {
  onClose: () => void;
  onCreate: (request: PrivateCompetitionRequest) => void;
  isCreating: boolean;
  problem: string | null;
}

/** Ouvrir un concours privé (EXT-244) : un titre, une durée, un capital ; il commence aussitôt. */
export function PrivateCompetitionModal({
  onClose,
  onCreate,
  isCreating,
  problem,
}: PrivateCompetitionModalProps) {
  const { register, handleSubmit, formState } = useForm<PrivateCompetitionValues>({
    resolver: zodResolver(privateCompetitionSchema),
    defaultValues: NEW_PRIVATE_COMPETITION,
  });
  const { errors } = formState;
  return (
    <Modal
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onClose();
        }
      }}
      title="Créer un concours privé"
      description="Il commence tout de suite et vous y êtes inscrit. Partagez ensuite son code."
      footer={
        <Button type="submit" form="private-competition" disabled={isCreating}>
          {isCreating ? "Création…" : "Créer et obtenir le code"}
        </Button>
      }
    >
      <form
        id="private-competition"
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) =>
          void handleSubmit((values) => {
            onCreate(toPrivateRequest(values));
          })(event)
        }
      >
        {problem !== null && (
          <Notice tone="error" title="Concours refusé">
            {problem}
          </Notice>
        )}
        <TextField label="Titre" error={errors.title?.message} {...register("title")} />
        <SelectField
          label="Durée"
          options={PRIVATE_DURATIONS.map((days) => ({ value: days, label: `${days} jours` }))}
          error={errors.days?.message}
          {...register("days")}
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
