import { useState } from "react";

import type { ThresholdResponse } from "@/shared/lib/api/generated/risk-lab";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import { Notice } from "@/shared/ui/Notice";
import { TextField } from "@/shared/ui/TextField";

import { useStressThresholdChange } from "../hooks/useStressAdmin";
import {
  directionText,
  isThresholdOrdered,
  percentInput,
  ratioOf,
} from "../utils/stress-thresholds";

interface StressThresholdModalProps {
  threshold: ThresholdResponse;
  onClose: () => void;
}

/** Régler les deux seuils d'un indicateur (ST-MDL-04) ; le serveur refuse aussi un mauvais ordre. */
export function StressThresholdModal({ threshold, onClose }: StressThresholdModalProps) {
  const [orange, setOrange] = useState(percentInput(threshold.orange));
  const [red, setRed] = useState(percentInput(threshold.red));
  const change = useStressThresholdChange(onClose);
  const orangeRatio = ratioOf(orange);
  const redRatio = ratioOf(red);
  const isComplete = orangeRatio !== null && redRatio !== null;
  const isOrdered = isComplete && isThresholdOrdered(threshold.isLowBad, orangeRatio, redRatio);
  return (
    <Modal
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onClose();
        }
      }}
      title={`Seuils : ${threshold.label}`}
      description={directionText(threshold)}
      footer={
        <Button
          disabled={!isOrdered || change.isSaving}
          onClick={() => {
            if (isComplete) {
              change.save(threshold.code, orangeRatio, redRatio);
            }
          }}
        >
          {change.isSaving ? "Enregistrement…" : "Enregistrer les seuils"}
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField
            label="Seuil orange (%)"
            inputMode="decimal"
            value={orange}
            onChange={(event) => {
              setOrange(event.target.value);
            }}
            hint={`Par défaut : ${percentInput(threshold.defaultOrange)} %`}
          />
          <TextField
            label="Seuil rouge (%)"
            inputMode="decimal"
            value={red}
            onChange={(event) => {
              setRed(event.target.value);
            }}
            hint={`Par défaut : ${percentInput(threshold.defaultRed)} %`}
          />
        </div>
        {isComplete && !isOrdered && (
          <Notice tone="warning" title="Seuils dans le mauvais ordre">
            {directionText(threshold)}
          </Notice>
        )}
        {change.problem !== null && (
          <Notice tone="error" title="Seuils refusés">
            {change.problem}
          </Notice>
        )}
        <p className="text-sm text-text-muted">
          Valables pour les prochains tests : ceux déjà calculés gardent leurs zones.
        </p>
      </div>
    </Modal>
  );
}
