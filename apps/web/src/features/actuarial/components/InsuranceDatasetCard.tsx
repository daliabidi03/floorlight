import { formatDate, formatNumber, formatRate } from "@/shared/i18n/format";
import type { InsuranceDatasetResponse } from "@/shared/lib/api/generated/risk-lab";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { ErrorState } from "@/shared/ui/ErrorState";
import { MoreDetails } from "@/shared/ui/MoreDetails";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useInsuranceDataset } from "../hooks/useProducts";
import { moneyOf } from "../utils/product-text";

const FREQUENCY_DIGITS = 1;

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-sm text-text-muted">{label}</dt>
      <dd className="font-numeric text-text">{value}</dd>
    </div>
  );
}

function DatasetFacts({ dataset }: { dataset: InsuranceDatasetResponse }) {
  return (
    <div className="flex flex-col gap-3">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 md:grid-cols-3 xl:grid-cols-6">
        <Fact label="Contrats" value={formatNumber(dataset.policyCount, 0)} />
        <Fact label="Années d'exposition" value={formatNumber(dataset.exposureYears, 0)} />
        <Fact label="Sinistres" value={formatNumber(dataset.claimCount, 0)} />
        <Fact
          label="Fréquence annuelle"
          value={formatRate(dataset.claimFrequency, FREQUENCY_DIGITS)}
        />
        <Fact label="Coût moyen" value={moneyOf(dataset.meanClaimCost, dataset.currency)} />
        <Fact label="Prime pure annuelle" value={moneyOf(dataset.purePremium, dataset.currency)} />
      </dl>
      <p className="text-sm text-text-muted">
        Source :{" "}
        <a href={dataset.url} className="underline" target="_blank" rel="noreferrer">
          {dataset.name}
        </a>
        . Récupéré le {formatDate(dataset.retrievedOn)}. Licence : {dataset.licence}.
      </p>
      <MoreDetails label="Traitements appliqués">
        <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-text-muted">
          {dataset.treatments.map((treatment) => (
            <li key={treatment}>{treatment}</li>
          ))}
        </ul>
      </MoreDetails>
    </div>
  );
}

/** Les contrats de référence : de vraies données d'assurance automobile française (ADR-038). */
export function InsuranceDatasetCard() {
  const { dataset, problem, retry } = useInsuranceDataset();
  return (
    <Card
      title="Contrats de référence"
      description="Assurance automobile française : les modèles apprennent sur ces contrats."
      actions={<DataBadge kind="historical" />}
    >
      {dataset !== null && <DatasetFacts dataset={dataset} />}
      {problem !== null && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {dataset === null && problem === null && <Skeleton className="h-28 w-full" />}
    </Card>
  );
}
