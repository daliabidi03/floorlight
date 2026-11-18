import { useState } from "react";

import { type CurrencyCode, formatMoney, formatNumber } from "@/shared/i18n/format";
import type {
  ModelAllocationGroupResponseDimension,
  ModelPortfolioResponse,
} from "@/shared/lib/api/generated/core-api";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Notice } from "@/shared/ui/Notice";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useModelPortfolioActions, useModelRisk } from "../hooks/useModelPortfolios";
import { DIMENSION_LABELS } from "../utils/structuring-text";
import { AllocationBars } from "./AllocationBars";

const DIMENSIONS = (["SECTOR", "ZONE", "ASSET_CLASS", "CURRENCY", "INSTRUMENT"] as const).map(
  (value) => ({ value, label: DIMENSION_LABELS[value] }),
);

/**
 * Un modèle ouvert : sa répartition, mesurée par market-engine, et, s'il est à moi, sa publication.
 * Un modèle ne détient rien et ne passe aucun ordre : il se lit et s'imite à la main.
 */
export function ModelDetail({ model }: { model: ModelPortfolioResponse }) {
  const { risk, problem, retry } = useModelRisk(model.id);
  const actions = useModelPortfolioActions();
  const [dimension, setDimension] = useState<ModelAllocationGroupResponseDimension>("SECTOR");
  const group = risk?.allocations.find((item) => item.dimension === dimension);
  const nominal =
    risk === null ? null : formatMoney(risk.nominal, model.referenceCurrency as CurrencyCode, 0);
  return (
    <Card
      title={model.name}
      headingLevel={2}
      actions={
        model.isMine ? (
          <Button
            variant={model.isPublished ? "secondary" : "primary"}
            size="sm"
            disabled={actions.isPublishing}
            onClick={() => {
              actions.setPublished(model.id, !model.isPublished);
            }}
          >
            {model.isPublished ? "Retirer la publication" : "Publier"}
          </Button>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-5">
        {model.description !== "" && <p className="text-sm text-text-muted">{model.description}</p>}
        {actions.publicationProblem !== null && (
          <Notice tone="error" title="Publication impossible">
            {actions.publicationProblem.detail}
          </Notice>
        )}
        {problem !== null && <ErrorState message={problem.detail} onRetry={retry} />}
        {risk === null && problem === null && <Skeleton className="h-48 w-full" />}
        {risk !== null && (
          <>
            <p className="text-sm text-text-muted">
              Mesuré sur {nominal}, {formatNumber(risk.observations, 0)} séances d&apos;historique.
            </p>
            <SegmentedControl<ModelAllocationGroupResponseDimension>
              label="Répartition par"
              value={dimension}
              onChange={setDimension}
              options={DIMENSIONS}
            />
            {group !== undefined && (
              <AllocationBars
                label={`Répartition par ${DIMENSION_LABELS[dimension].toLowerCase()}`}
                lines={group.lines}
              />
            )}
          </>
        )}
      </div>
    </Card>
  );
}
