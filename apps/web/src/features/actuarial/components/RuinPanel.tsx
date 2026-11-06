import { useState } from "react";

import { useFollowedRiskJob } from "@/features/stress-testing/hooks/useFollowedRiskJob";
import { normalizeDecimalInput } from "@/shared/i18n/decimal-input";
import { formatDateTime } from "@/shared/i18n/format";
import type {
  InsuranceDatasetResponse,
  ProductResponse,
} from "@/shared/lib/api/generated/risk-lab";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { JobProgress } from "@/shared/ui/JobProgress";
import { Notice } from "@/shared/ui/Notice";
import { SelectField } from "@/shared/ui/SelectField";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TextField } from "@/shared/ui/TextField";

import { useInsuranceDataset, useProducts } from "../hooks/useProducts";
import { useRuinStudies, useStartRuin } from "../hooks/useStudies";
import { RuinResult } from "./RuinResult";

const DEFAULT_CONTRACTS = "2000";
const DEFAULT_YEARS = "3";
const DEFAULT_CAPITAL = "200000";
const COST_DIGITS = 2;

interface RuinValues {
  contracts: string;
  frequency: string;
  meanCost: string;
  costVariation: string;
  premium: string;
  capital: string;
  years: string;
}

function numberOf(input: string): number {
  return Number(normalizeDecimalInput(input));
}

/** Les chiffres des contrats de référence, à modifier : aucune hypothèse cachée. */
function defaultValues(dataset: InsuranceDatasetResponse, product: ProductResponse): RuinValues {
  const loading = 1 - Number(product.expenseLoading) - Number(product.profitLoading);
  return {
    contracts: DEFAULT_CONTRACTS,
    frequency: dataset.claimFrequency.toFixed(COST_DIGITS + 1).replace(".", ","),
    meanCost: dataset.meanClaimCost.toFixed(COST_DIGITS).replace(".", ","),
    costVariation: dataset.costVariation.toFixed(COST_DIGITS).replace(".", ","),
    premium: (dataset.purePremium / loading).toFixed(COST_DIGITS).replace(".", ","),
    capital: DEFAULT_CAPITAL,
    years: DEFAULT_YEARS,
  };
}

function RuinForm({
  dataset,
  products,
}: {
  dataset: InsuranceDatasetResponse;
  products: ProductResponse[];
}) {
  const starting = useStartRuin();
  const { job, cancel, isCancelling } = useFollowedRiskJob(starting.jobId, starting.refresh);
  const [productId, setProductId] = useState(products[0]?.id ?? "");
  const product = products.find((item) => item.id === productId);
  const [values, setValues] = useState<RuinValues | null>(
    product === undefined ? null : defaultValues(dataset, product),
  );
  const isRunning = job !== null && (job.status === "QUEUED" || job.status === "RUNNING");
  if (values === null) {
    return null;
  }
  const field = (key: keyof RuinValues, label: string, hint?: string) => (
    <TextField
      label={label}
      inputMode="decimal"
      value={values[key]}
      {...(hint === undefined ? {} : { hint })}
      onChange={(event) => {
        setValues({ ...values, [key]: event.target.value });
      }}
    />
  );
  return (
    <Card
      title="Simuler la ruine d'un produit"
      description="Les valeurs de départ viennent des contrats de référence : modifiez-les librement."
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          starting.start({
            productId,
            contracts: numberOf(values.contracts),
            frequency: numberOf(values.frequency),
            meanCost: numberOf(values.meanCost),
            costVariation: numberOf(values.costVariation),
            premium: numberOf(values.premium),
            capital: numberOf(values.capital),
            years: numberOf(values.years),
          });
        }}
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <SelectField
            label="Produit simulé"
            value={productId}
            onChange={(event) => {
              setProductId(event.target.value);
            }}
            options={products.map((item) => ({ value: item.id, label: item.name }))}
          />
          {field("contracts", "Contrats", "De 100 à 20 000")}
          {field("years", "Années", "De 1 à 5")}
          {field("frequency", "Fréquence annuelle", "Sinistres par contrat et par an")}
          {field("meanCost", "Coût moyen d'un sinistre")}
          {field("costVariation", "Dispersion du coût", "Écart-type rapporté à la moyenne")}
          {field("premium", "Prime par contrat", "Frais et bénéfice compris")}
          {field("capital", "Capital de départ")}
        </div>
        <div>
          <Button type="submit" disabled={starting.isStarting || isRunning}>
            {starting.isStarting ? "Envoi…" : "Lancer la simulation"}
          </Button>
        </div>
        {starting.problem !== null && (
          <Notice tone="error" title="Simulation refusée">
            {starting.problem.detail}
          </Notice>
        )}
        {job !== null && job.status !== "SUCCEEDED" && (
          <JobProgress
            title="Simulation de la ruine"
            status={job.status}
            progress={job.progress}
            message={job.message}
            error={job.error}
            onCancel={cancel}
            isCancelling={isCancelling}
          />
        )}
      </form>
    </Card>
  );
}

/** Gestion des risques (ACT-00) : Monte Carlo de la charge de sinistres et ruine d'un produit. */
export function RuinPanel({ studyId }: { studyId: string | null }) {
  const { products, problem, retry } = useProducts();
  const { dataset } = useInsuranceDataset();
  const { studies } = useRuinStudies();
  const [chosenId, setChosenId] = useState(studyId);
  const active = products?.filter((product) => !product.isArchived) ?? null;
  const chosen = studies?.find((item) => item.id === chosenId) ?? studies?.[0] ?? null;
  if (problem !== null) {
    return (
      <ErrorState message={problem.detail} correlationId={problem.correlationId} onRetry={retry} />
    );
  }
  if (active === null || dataset === null) {
    return <Skeleton className="h-64 w-full" />;
  }
  return (
    <div className="flex flex-col gap-6">
      {active.length > 0 ? (
        <RuinForm dataset={dataset} products={active} />
      ) : (
        <Card title="Simuler la ruine d'un produit">
          <EmptyState
            title="Aucun produit actif"
            description="Créez un produit : sa franchise, son plafond et ses frais servent à la simulation."
          />
        </Card>
      )}
      {studies !== null && studies.length > 1 && (
        <div className="max-w-sm">
          <SelectField
            label="Simulation affichée"
            value={chosen?.id ?? ""}
            onChange={(event) => {
              setChosenId(event.target.value);
            }}
            options={studies.map((item) => ({
              value: item.id,
              label: `${item.productName}, ${formatDateTime(item.createdAt)}`,
            }))}
          />
        </div>
      )}
      {chosen !== null && <RuinResult key={chosen.id} study={chosen} />}
    </div>
  );
}
