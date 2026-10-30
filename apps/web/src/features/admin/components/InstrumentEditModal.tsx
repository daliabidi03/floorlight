import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import { SECTOR_OPTIONS } from "@/features/markets/utils/labels";
import { type AdminInstrumentResponse, Sector } from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import { SelectField } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";
import { useToastStore } from "@/shared/ui/toast-store";

import { useEditInstrument } from "../hooks/useManagedInstruments";

const MAX_TEXT = 80;

const editSchema = z.object({
  name: z.string().trim().min(1, "Indiquez le nom.").max(MAX_TEXT, "80 caractères au plus."),
  description: z.string().trim().min(1, "Décrivez l'instrument en une phrase."),
  historySymbol: z
    .string()
    .trim()
    .regex(/^([A-Z0-9.=^-]{1,20})?$/, "Ex. NESN.SW, GBPJPY=X, CL=F."),
  // Un des 11 secteurs communs (ADR-016 D3) ; vide seulement pour une action qui n'en a pas
  sector: z.union([z.enum(Sector), z.literal("")]),
  unit: z.string().trim().max(MAX_TEXT),
  issuer: z.string().trim().max(MAX_TEXT),
  issuerCountry: z
    .string()
    .trim()
    .regex(/^([A-Z]{2})?$/, "Deux lettres, ex. DE."),
});
type EditValues = z.infer<typeof editSchema>;

function blankToNull(value: string): string | null {
  return value === "" ? null : value;
}

/**
 * Modification des informations descriptives d'un instrument (ADM-02) : nom, description,
 * symbole chez le fournisseur, secteur, unité ou émetteur. Les caractéristiques financières ne
 * changent pas : l'historique et les cotations en dépendent (ADR-007 D20).
 */
export function InstrumentEditModal({ instrument }: { instrument: AdminInstrumentResponse }) {
  const [isOpen, setIsOpen] = useState(false);
  const edit = useEditInstrument();
  const notify = useToastStore((state) => state.notify);
  const terms = instrument.terms;
  const form = useForm<EditValues>({
    resolver: zodResolver(editSchema),
    defaultValues: {
      name: instrument.name,
      description: instrument.description,
      historySymbol: instrument.historySymbol ?? "",
      sector: terms.sector ?? "",
      unit: terms.unit ?? "",
      issuer: terms.issuer ?? "",
      issuerCountry: terms.issuerCountry ?? "",
    },
  });
  const errors = form.formState.errors;
  const assetClass = instrument.assetClass;

  const submit = form.handleSubmit((values) => {
    edit.mutate(
      {
        symbol: instrument.symbol,
        data: {
          name: values.name,
          description: values.description,
          historySymbol: blankToNull(values.historySymbol),
          sector: values.sector === "" ? null : values.sector,
          unit: blankToNull(values.unit),
          issuer: blankToNull(values.issuer),
          issuerCountry: blankToNull(values.issuerCountry),
          version: instrument.version,
        },
      },
      {
        onSuccess: () => {
          notify({ tone: "success", title: "Instrument modifié", description: values.name });
          setIsOpen(false);
        },
      },
    );
  });

  return (
    <Modal
      open={isOpen}
      onOpenChange={(open) => {
        setIsOpen(open);
        edit.reset();
      }}
      title={`Modifier ${instrument.symbol}`}
      description="Informations descriptives seulement : la place, la devise, le pas de cotation et les caractéristiques financières ne changent pas."
      trigger={
        <Button
          variant="secondary"
          size="sm"
          icon={<Pencil size={16} aria-hidden="true" />}
          aria-label={`Modifier ${instrument.symbol}`}
        >
          Modifier
        </Button>
      }
    >
      <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
        <TextField label="Nom" error={errors.name?.message} {...form.register("name")} />
        <TextField
          label="Description"
          error={errors.description?.message}
          {...form.register("description")}
        />
        {assetClass === "EQUITY" && (
          <SelectField
            label="Secteur"
            glossaryCode="sector"
            options={
              terms.sector === null || terms.sector === undefined
                ? [{ value: "", label: "Choisissez un secteur" }, ...SECTOR_OPTIONS]
                : SECTOR_OPTIONS
            }
            error={errors.sector?.message}
            {...form.register("sector")}
          />
        )}
        {assetClass === "COMMODITY" && (
          <TextField
            label="Unité de cotation"
            error={errors.unit?.message}
            {...form.register("unit")}
          />
        )}
        {assetClass === "BOND" && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField
              label="Émetteur"
              error={errors.issuer?.message}
              {...form.register("issuer")}
            />
            <TextField
              label="Pays de l'émetteur"
              error={errors.issuerCountry?.message}
              {...form.register("issuerCountry")}
            />
          </div>
        )}
        <TextField
          label="Symbole chez Yahoo Finance (facultatif)"
          hint="Pour l'historique réel (import) et le mode Réel différé."
          error={errors.historySymbol?.message}
          {...form.register("historySymbol")}
        />
        {edit.isError && <ProblemNotice problem={toProblem(edit.error)} />}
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
          <Button type="submit" disabled={edit.isPending}>
            Enregistrer
          </Button>
        </div>
      </form>
    </Modal>
  );
}
