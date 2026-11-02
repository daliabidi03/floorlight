import { SlidersHorizontal } from "lucide-react";
import { useState } from "react";

import type {
  InstrumentParametersResponse,
  ParameterLimitsResponse,
} from "@/shared/lib/api/generated/market-engine";
import { formatDateTime } from "@/shared/i18n/format";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import { useToastStore } from "@/shared/ui/toast-store";

import { useSaveInstrumentParameters } from "../hooks/useModelParameters";
import { MODEL_LABELS } from "../utils/model-parameters";
import { ParametersForm } from "./ParametersForm";

/** Réglage du modèle de prix d'un instrument : suivi par le fil dans la seconde, audité. */
export function InstrumentParametersModal({
  instrument,
  limits,
}: {
  instrument: InstrumentParametersResponse;
  limits: ParameterLimitsResponse[];
}) {
  const [isOpen, setIsOpen] = useState(false);
  const save = useSaveInstrumentParameters();
  const notify = useToastStore((state) => state.notify);
  const timezone = usePreferencesStore((state) => state.timezone);

  return (
    <Modal
      open={isOpen}
      onOpenChange={(open) => {
        setIsOpen(open);
        save.reset();
      }}
      title={`${instrument.name} (${instrument.symbol})`}
      description={`Modèle ${MODEL_LABELS[instrument.model]}. Le fil des prix repart dans la seconde avec ces paramètres, depuis le dernier prix ; la modification est inscrite au journal d'audit. Dernière modification : ${formatDateTime(instrument.updatedAt, timezone)}.`}
      trigger={
        <Button
          variant="secondary"
          size="sm"
          icon={<SlidersHorizontal size={16} aria-hidden="true" />}
          aria-label={`Régler ${instrument.name}`}
        >
          Régler
        </Button>
      }
    >
      <ParametersForm
        parameters={instrument.parameters}
        defaults={instrument.defaults}
        limits={limits}
        currency={instrument.currency}
        isPending={save.isPending}
        problem={save.isError ? toProblem(save.error) : null}
        onCancel={() => {
          setIsOpen(false);
        }}
        onSubmit={(parameters) => {
          save.mutate(
            {
              symbol: instrument.symbol,
              data: { parameters, version: instrument.version },
            },
            {
              onSuccess: () => {
                notify({
                  tone: "success",
                  title: "Paramètres appliqués",
                  description: `${instrument.name} : le fil des prix suit dans la seconde.`,
                });
                setIsOpen(false);
              },
            },
          );
        }}
      />
    </Modal>
  );
}
