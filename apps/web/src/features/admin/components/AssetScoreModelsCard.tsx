import { useState } from "react";

import { formatDateTime } from "@/shared/i18n/format";
import type { AssetScoreModelResponse } from "@/shared/lib/api/generated/ai-service";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { JobProgress } from "@/shared/ui/JobProgress";
import { Modal } from "@/shared/ui/Modal";
import { Notice } from "@/shared/ui/Notice";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useFollowedAiJob } from "../hooks/useFollowedAiJob";
import {
  useActivateAssetScoreVersion,
  useAssetScoreModels,
  useStartAssetScoreVersion,
} from "../hooks/useAssetScoreModels";
import { BaselineVerdict } from "./BaselineVerdict";

function VersionsTable({
  models,
  onActivate,
}: {
  models: AssetScoreModelResponse[];
  onActivate: (model: AssetScoreModelResponse) => void;
}) {
  const timezone = usePreferencesStore((state) => state.timezone);
  // La version active d'abord, puis les autres dans l'ordre reçu (jury d'EXT-242 : elle était en bas)
  const rows = [
    ...models.filter((model) => model.isActive),
    ...models.filter((model) => !model.isActive),
  ];
  return (
    <DataTable<AssetScoreModelResponse>
      caption="Versions du score des actifs"
      rows={rows}
      getRowId={(model) => model.id}
      emptyState={null}
      hasCardsOnPhone
      columns={[
        { key: "version", header: "Version", render: (model) => `v${String(model.version)}` },
        {
          key: "state",
          header: "État",
          render: (model) => (model.isActive ? "Active" : "En attente"),
        },
        {
          key: "basket",
          header: "Panier",
          render: (model) => (
            <span className="inline-flex flex-wrap items-center gap-2">
              {model.symbols.length} instruments
              {model.hasSyntheticDays && <DataBadge kind="synthetic" />}
            </span>
          ),
        },
        {
          key: "verdict",
          header: "Face aux références",
          render: (model) => <BaselineVerdict scores={model.scores} />,
        },
        {
          key: "trainedAt",
          header: "Entraînée le",
          render: (model) => formatDateTime(model.trainedAt, timezone),
        },
        {
          key: "action",
          header: "Action",
          render: (model) =>
            model.isActive ? null : (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  onActivate(model);
                }}
              >
                Activer <span className="sr-only">la version {model.version}</span>
              </Button>
            ),
        },
      ]}
    />
  );
}

/**
 * Le score des actifs dans « Modèles IA » (ADM-07, ADR-028 D9) : un seul modèle pour tous les
 * instruments, entraîné sur le panier. La première version note aussitôt ; les suivantes attendent
 * l'administrateur.
 */
export function AssetScoreModelsCard() {
  const { models, error, retry } = useAssetScoreModels();
  const { start, isStarting, problem, jobId, refreshModels } = useStartAssetScoreVersion();
  const { job, cancel, isCancelling } = useFollowedAiJob(jobId, refreshModels);
  const [toActivate, setToActivate] = useState<AssetScoreModelResponse | null>(null);
  const { activate, isActivating } = useActivateAssetScoreVersion(() => {
    setToActivate(null);
  });
  const isRunning = job !== null && (job.status === "QUEUED" || job.status === "RUNNING");
  return (
    <Card
      title="Score des actifs"
      description="Un modèle commun, appris sur un panier d'actions, de devises et de matières premières. Comptez quelques minutes."
    >
      <div className="flex flex-col gap-4">
        <div>
          <Button
            disabled={isStarting || isRunning}
            onClick={() => {
              start();
            }}
          >
            {isStarting ? "Envoi…" : "Nouvelle version"}
          </Button>
        </div>
        {problem !== null && (
          <Notice tone="error" title="Entraînement refusé">
            {problem.detail}
          </Notice>
        )}
        {job !== null && (
          <JobProgress
            title="Entraînement du score des actifs"
            status={job.status}
            progress={job.progress}
            message={job.message}
            error={job.error}
            onCancel={cancel}
            isCancelling={isCancelling}
          />
        )}
        {error !== null && (
          <ErrorState message="Les versions sont indisponibles pour le moment." onRetry={retry} />
        )}
        {error === null && models === null && <Skeleton className="h-[28rem]" />}
        {models !== null && models.length === 0 && (
          <EmptyState
            title="Aucune version entraînée"
            description="Sans modèle, les fiches des instruments disent qu'aucune note n'est encore disponible."
          />
        )}
        {models !== null && models.length > 0 && (
          <VersionsTable models={models} onActivate={setToActivate} />
        )}
      </div>
      <Modal
        open={toActivate !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) {
            setToActivate(null);
          }
        }}
        title={`Activer la version ${String(toActivate?.version ?? "")} ?`}
        description="Elle notera tous les instruments ; l'ancienne reste gardée et peut être réactivée."
      >
        <div className="flex justify-end gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              setToActivate(null);
            }}
          >
            Annuler
          </Button>
          <Button
            disabled={isActivating}
            onClick={() => {
              if (toActivate !== null) {
                activate(toActivate.id);
              }
            }}
          >
            Activer
          </Button>
        </div>
      </Modal>
    </Card>
  );
}
