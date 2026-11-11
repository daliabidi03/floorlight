import { useState } from "react";

import { ShockPathFields } from "@/features/stress-testing/components/ShockPathFields";
import { useShockBounds } from "@/features/stress-testing/hooks/useScenarios";
import {
  horizonOptions,
  MIN_NAME_LENGTH,
  pathsOf,
  type ShockPaths,
  toScenarioRequest,
} from "@/features/stress-testing/utils/scenario-editor";
import type { ManagedScenarioResponse } from "@/shared/lib/api/generated/risk-lab";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import { Notice } from "@/shared/ui/Notice";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { TextAreaField } from "@/shared/ui/TextAreaField";
import { TextField } from "@/shared/ui/TextField";

import { useStressScenarioChanges } from "../hooks/useStressAdmin";

/** Ce que l'on édite : un scénario partagé, ou un nouveau, à partir d'un existant ou de zéro. */
export interface EditedStressScenario {
  source: ManagedScenarioResponse | null;
  isNew: boolean;
}

const DEFAULT_HORIZON = "3";

/** Publier ou modifier un scénario partagé (ADM-05) : tous les analystes le verront. */
export function StressScenarioModal({
  edited,
  onClose,
}: {
  edited: EditedStressScenario;
  onClose: () => void;
}) {
  const { source, isNew } = edited;
  const [name, setName] = useState(isNew ? "" : (source?.name ?? ""));
  const [description, setDescription] = useState(source?.description ?? "");
  const { bounds } = useShockBounds();
  const [horizon, setHorizon] = useState(
    source === null ? DEFAULT_HORIZON : String(source.horizon),
  );
  const [paths, setPaths] = useState<ShockPaths>(() => pathsOf(source ?? undefined));
  const changes = useStressScenarioChanges(onClose);
  const request = toScenarioRequest(name.trim(), description.trim(), Number(horizon), paths);
  const canSave = name.trim().length >= MIN_NAME_LENGTH && request.shocks.length > 0;
  return (
    <Modal
      open
      isWide
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onClose();
        }
      }}
      title={isNew ? "Publier un scénario" : `Modifier ${source?.name ?? "le scénario"}`}
      description="Tous les analystes le verront parmi les modèles. Les tests déjà calculés ne changent pas."
      footer={
        <Button
          disabled={!canSave || changes.isSaving}
          onClick={() => {
            changes.save(request, isNew ? null : (source?.code ?? null));
          }}
        >
          {changes.isSaving ? "Enregistrement…" : "Enregistrer le scénario"}
        </Button>
      }
    >
      <div className="flex flex-col gap-5">
        <TextField
          label="Nom du scénario"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
          }}
        />
        <TextAreaField
          label="Description"
          value={description}
          onChange={(event) => {
            setDescription(event.target.value);
          }}
        />
        <SegmentedControl
          label="Horizon"
          value={horizon}
          options={horizonOptions(bounds?.[0]?.years)}
          onChange={setHorizon}
        />
        <ShockPathFields horizon={Number(horizon)} paths={paths} onChange={setPaths} />
        {changes.problem !== null && (
          <Notice tone="error" title="Scénario refusé">
            {changes.problem}
          </Notice>
        )}
      </div>
    </Modal>
  );
}
