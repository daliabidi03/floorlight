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
import { AllocationRing } from "./AllocationRing";
import { ModelRiskPills } from "./ModelRiskPills";

const DIMENSIONS = (["SECTOR", "ZONE", "ASSET_CLASS", "CURRENCY", "INSTRUMENT"] as const).map(
  (value) => ({ value, label: DIMENSION_LABELS[value] }),
);

/**
 * Un modèle ouvert : sa répartition, mesurée par market-engine, et, s'il est à moi, sa publication.
 * Un modèle ne détient rien et ne passe aucun ordre : il se lit et s'imite à la main. À gauche, ses
 * paramètres et le résumé de son risque ; à droite, sa répartition en anneau, en barre empilée et
 * ligne par ligne (EXT-235).
 */
export function ModelDetail({ model }: { model: ModelPortfolioResponse }) {
  const { risk, problem, retry } = useModelRisk(model.id);
  const actions = useModelPortfolioActions();
  const [dimension, setDimension] = useState<ModelAllocationGroupResponseDimension>("SECTOR");
  const group = risk?.allocations.find((item) => item.dimension === dimension);
  const nominal =
    risk === null ? null : formatMoney(risk.nominal, model.referenceCurrency as CurrencyCode, 0);
  return (
    // Paramètres à gauche, répartition à droite (EXT-235, d'après la composition « réglages,
    // résultats ») ; empilés sous 1 280 px
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 xl:items-start">
      {/* Enveloppée : un panneau prend la hauteur de sa case, la carte gardait 330 px vides */}
      <div className="min-w-0 xl:col-span-5">
        <Card
          isPanel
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
            {model.description !== "" && (
              <p className="text-sm text-text-muted">{model.description}</p>
            )}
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
                  Mesuré sur {nominal}, {formatNumber(risk.observations, 0)} séances
                  d&apos;historique.
                </p>
                <ModelRiskPills risk={risk} />
              </>
            )}
          </div>
        </Card>
      </div>
      {risk !== null && group !== undefined && (
        <Card
          isPanel
          title={`Répartition par ${DIMENSION_LABELS[dimension].toLowerCase()}`}
          headingLevel={3}
          className="xl:col-span-7"
        >
          <div className="flex flex-col gap-6">
            {/* Le choix de la répartition dans le panneau qu'il pilote (critique du 23/11/2026) */}
            <div className="self-start">
              <SegmentedControl<ModelAllocationGroupResponseDimension>
                label="Répartition par"
                value={dimension}
                onChange={setDimension}
                options={DIMENSIONS}
              />
            </div>
            <AllocationRing
              label={`Répartition par ${DIMENSION_LABELS[dimension].toLowerCase()}, en anneau`}
              lines={group.lines}
            />
            {/* Le détail ligne par ligne, une section à part : il ne se lit pas comme une répétition */}
            <h4 className="border-t border-border pt-4 text-sm font-semibold text-text">Détail</h4>
            <AllocationBars
              label={`Répartition par ${DIMENSION_LABELS[dimension].toLowerCase()}`}
              lines={group.lines}
            />
          </div>
        </Card>
      )}
    </div>
  );
}
