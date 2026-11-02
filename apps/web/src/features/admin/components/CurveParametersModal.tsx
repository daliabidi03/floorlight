import { SlidersHorizontal } from "lucide-react";
import { useState } from "react";

import type {
  CurveParametersResponse,
  ParameterLimitsResponse,
} from "@/shared/lib/api/generated/market-engine";
import { formatDateTime } from "@/shared/i18n/format";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import { useToastStore } from "@/shared/ui/toast-store";

import { useSaveCurveParameters } from "../hooks/useModelParameters";
import { ParametersForm } from "./ParametersForm";

/** Réglage de la dynamique d'une courbe des taux : elle fait bouger les obligations de sa devise. */
export function CurveParametersModal({
  curve,
  limits,
}: {
  curve: CurveParametersResponse;
  limits: ParameterLimitsResponse[];
}) {
  const [isOpen, setIsOpen] = useState(false);
  const save = useSaveCurveParameters();
  const notify = useToastStore((state) => state.notify);
  const timezone = usePreferencesStore((state) => state.timezone);

  return (
    <Modal
      open={isOpen}
      onOpenChange={(open) => {
        setIsOpen(open);
        save.reset();
      }}
      title={`Courbe des taux en ${curve.currency}`}
      description={`Niveau, pente et courbure de Nelson-Siegel évoluent selon un modèle de Vasicek ; les obligations en ${curve.currency} suivent. La modification est inscrite au journal d'audit. Dernière modification : ${formatDateTime(curve.updatedAt, timezone)}.`}
      trigger={
        <Button
          variant="secondary"
          size="sm"
          icon={<SlidersHorizontal size={16} aria-hidden="true" />}
          aria-label={`Régler la courbe en ${curve.currency}`}
        >
          Régler
        </Button>
      }
    >
      <ParametersForm
        parameters={curve.parameters}
        defaults={curve.defaults}
        limits={limits}
        currency={curve.currency}
        isPending={save.isPending}
        problem={save.isError ? toProblem(save.error) : null}
        onCancel={() => {
          setIsOpen(false);
        }}
        onSubmit={(parameters) => {
          save.mutate(
            { currency: curve.currency, data: { parameters, version: curve.version } },
            {
              onSuccess: () => {
                notify({
                  tone: "success",
                  title: "Paramètres appliqués",
                  description: `Courbe en ${curve.currency} : le fil des prix suit dans la seconde.`,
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
