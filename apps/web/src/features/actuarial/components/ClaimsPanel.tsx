import { Activity } from "lucide-react";
import { useState } from "react";

import { formatDateTime, formatNumber, formatRate } from "@/shared/i18n/format";
import type {
  ClaimMeasuresResponse,
  ClaimModelResponse,
  ContractRequest,
  PricingVariableResponse,
} from "@/shared/lib/api/generated/risk-lab";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { ChartCard } from "@/shared/ui/ChartCard";
import { LineChart } from "@/shared/ui/charts/LineChart";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Notice } from "@/shared/ui/Notice";
import { SelectField } from "@/shared/ui/SelectField";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useClaimModels, useClaimProbability, useStartClaimModel } from "../hooks/useClaims";
import { usePricingVariables } from "../hooks/usePricing";
import {
  bandDates,
  bestClaimModel,
  CLAIM_ALGORITHM_OPTIONS,
  claimTakeaway,
} from "../utils/claim-text";
import { isContractValid } from "../utils/contract-fields";
import { DEFAULT_CONTRACT } from "../utils/pricing-text";
import { ClaimResult } from "./ClaimResult";
import { ContractFields } from "./ContractFields";
import { TrainingCard } from "./TrainingCard";

const SCORE_DIGITS = 3;
const RATE_DIGITS = 1;

interface ComparedRow {
  id: string;
  name: string;
  algorithm: string;
  measures: ClaimMeasuresResponse;
  spread: number | null;
  createdAt: string | null;
}

function comparedRows(models: ClaimModelResponse[], best: ClaimModelResponse): ComparedRow[] {
  return [
    {
      id: "reference",
      name: "Probabilité unique",
      algorithm: "Référence : la même probabilité pour tous",
      measures: best.reference,
      spread: null,
      createdAt: null,
    },
    ...models.map((model) => ({
      id: model.id,
      name: model.name,
      algorithm: model.algorithmLabel,
      measures: model.measures,
      spread: model.spread,
      createdAt: model.createdAt,
    })),
  ];
}

/** Comparer les modèles, et vérifier que leurs probabilités disent vrai (ACT-03). */
function ClaimComparison({ models }: { models: ClaimModelResponse[] }) {
  const best = bestClaimModel(models);
  if (best === null) {
    return null;
  }
  return (
    <ChartCard
      title="Ce que le modèle annonce arrive-t-il vraiment ?"
      subtitle={`${best.name} : contrats en 10 tranches, du moins au plus risqué, sur leur exposition réelle.`}
      takeaway={claimTakeaway(best)}
      actions={<DataBadge kind="computed" />}
      isDataOpen
      dataTable={
        <DataTable<ComparedRow>
          caption="Comparaison des modèles de sinistralité"
          rows={comparedRows(models, best)}
          getRowId={(row) => row.id}
          emptyState={null}
          hasCardsOnPhone
          columns={[
            {
              key: "name",
              header: "Modèle",
              render: (row) => (
                <span className="flex flex-col">
                  <span className="font-medium">{row.name}</span>
                  <span className="text-xs text-text-muted">{row.algorithm}</span>
                </span>
              ),
            },
            {
              key: "auc",
              header: "AUC",
              isNumeric: true,
              render: (row) => formatNumber(row.measures.auc, SCORE_DIGITS),
            },
            {
              key: "brier",
              header: "Brier",
              isNumeric: true,
              render: (row) => formatNumber(row.measures.brier, SCORE_DIGITS),
            },
            {
              key: "logLoss",
              header: "Log-loss",
              isNumeric: true,
              render: (row) => formatNumber(row.measures.logLoss, SCORE_DIGITS),
            },
            {
              key: "spread",
              header: "Incertitude",
              isNumeric: true,
              render: (row) =>
                row.spread === null ? "Sans objet" : `± ${formatRate(row.spread, RATE_DIGITS)}`,
            },
            {
              key: "date",
              header: "Entraîné le",
              render: (row) =>
                row.createdAt === null ? "Sans objet" : formatDateTime(row.createdAt),
            },
          ]}
        />
      }
    >
      <LineChart
        label="Probabilité annoncée et part de contrats sinistrés, par tranche"
        dates={bandDates(best)}
        series={[
          { key: "predicted", label: "Annoncé", values: best.measures.predicted },
          { key: "observed", label: "Observé", values: best.measures.observed },
        ]}
        formatValue={(value) => formatRate(value, RATE_DIGITS)}
        formatAxisValue={(value) => formatRate(value, RATE_DIGITS)}
        formatAxisDate={(band) => band}
        formatDate={(band) => `Tranche ${band} sur 10`}
        keyboardHint="Flèches gauche et droite : une tranche à la fois."
      />
    </ChartCard>
  );
}

function ClaimCalculator({
  models,
  variables,
}: {
  models: ClaimModelResponse[];
  variables: PricingVariableResponse[];
}) {
  const [modelId, setModelId] = useState(models[0]?.id ?? "");
  const [contract, setContract] = useState<ContractRequest>(DEFAULT_CONTRACT);
  const { compute, result, isComputing, problem } = useClaimProbability();
  const canCompute = modelId !== "" && !isComputing && isContractValid(variables, contract);
  return (
    <div className="flex flex-col gap-6">
      <Card
        title="Probabilité pour un contrat"
        description="Décrivez un contrat : le modèle dit sa probabilité sur une année entière."
      >
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            compute(modelId, contract);
          }}
        >
          <div className="max-w-sm">
            <SelectField
              label="Modèle"
              value={modelId}
              onChange={(event) => {
                setModelId(event.target.value);
              }}
              options={models.map((model) => ({ value: model.id, label: model.name }))}
            />
          </div>
          <ContractFields variables={variables} contract={contract} onChange={setContract} />
          <div>
            <Button type="submit" disabled={!canCompute}>
              {isComputing ? "Calcul…" : "Calculer la probabilité"}
            </Button>
          </div>
          {problem !== null && (
            <Notice tone="error" title="Probabilité non calculée">
              {problem.detail}
            </Notice>
          )}
        </form>
      </Card>
      {result !== null && <ClaimResult result={result} />}
    </div>
  );
}

/** Sinistralité (ACT-03) : entraîner, vérifier la calibration, expliquer un contrat. */
export function ClaimsPanel() {
  const { variables, problem, retry } = usePricingVariables();
  const claims = useClaimModels();
  const starting = useStartClaimModel();
  const shownProblem = problem ?? claims.problem;
  return (
    <div className="flex flex-col gap-6">
      {variables !== null && (
        <TrainingCard
          title="Entraîner un modèle de sinistralité"
          description="Appris sur 80 % des contrats, jugé sur les 20 % mis de côté, face à une probabilité unique."
          nameLabel="Nom du modèle"
          submitLabel="Entraîner le modèle"
          doneTitle="Modèle entraîné"
          algorithms={CLAIM_ALGORITHM_OPTIONS}
          variables={variables}
          starting={starting}
        />
      )}
      {claims.models !== null && claims.models.length === 0 && (
        <Card title="Mes modèles">
          <EmptyState
            icon={<Activity size={24} aria-hidden="true" />}
            title="Aucun modèle"
            description="Entraînez un premier modèle : sa calibration se lira ici."
          />
        </Card>
      )}
      {claims.models !== null && <ClaimComparison models={claims.models} />}
      {variables !== null && claims.models !== null && claims.models.length > 0 && (
        <ClaimCalculator models={claims.models} variables={variables} />
      )}
      {shownProblem !== null && (
        <ErrorState
          message={shownProblem.detail}
          correlationId={shownProblem.correlationId}
          onRetry={() => {
            retry();
            claims.retry();
          }}
        />
      )}
      {(variables === null || claims.models === null) && shownProblem === null && (
        <Skeleton className="h-64 w-full" />
      )}
    </div>
  );
}
