import { Scale } from "lucide-react";
import { useState } from "react";

import { formatNumber, formatPercent, formatRate } from "@/shared/i18n/format";
import type {
  MarginLineResponse,
  PricingModelResponse,
  ProductResponse,
  Segment,
  SegmentMarginResponse,
} from "@/shared/lib/api/generated/risk-lab";
import { Card } from "@/shared/ui/Card";
import { ChartCard } from "@/shared/ui/ChartCard";
import { HorizontalBars } from "@/shared/ui/charts/HorizontalBars";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { RangeField } from "@/shared/ui/RangeField";
import { SelectField } from "@/shared/ui/SelectField";
import { Notice } from "@/shared/ui/Notice";
import { Skeleton } from "@/shared/ui/Skeleton";

import { usePricingModels } from "../hooks/usePricing";
import { useMargins } from "../hooks/useMargins";
import { useProducts } from "../hooks/useProducts";
import {
  deficitOf,
  marginTakeaway,
  observedGap,
  priceableProducts,
  SEGMENT_OPTIONS,
} from "../utils/margin-text";
import { moneyOf } from "../utils/product-text";

const RATE_DIGITS = 1;
const PERCENT = 100;
const MAX_DEDUCTIBLE = 2_000;
const DEDUCTIBLE_STEP = 50;
const MAX_RATE_CHANGE = 30;

function LineFacts({
  title,
  line,
  currency,
}: {
  title: string;
  line: MarginLineResponse;
  currency: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-medium text-text">{title}</h3>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-2">
        <div className="flex flex-col">
          <dt className="text-sm text-text-muted">Primes</dt>
          <dd className="font-numeric text-text">{moneyOf(line.premiums, currency)}</dd>
        </div>
        <div className="flex flex-col">
          <dt className="text-sm text-text-muted">Sinistres attendus</dt>
          <dd className="font-numeric text-text">{moneyOf(line.expectedClaims, currency)}</dd>
        </div>
        <div className="flex flex-col">
          <dt className="text-sm text-text-muted">Marge</dt>
          <dd className="font-numeric text-text">{moneyOf(line.margin, currency)}</dd>
        </div>
        <div className="flex flex-col">
          <dt className="text-sm text-text-muted">Sinistres sur primes</dt>
          <dd className="font-numeric text-text">{formatRate(line.lossRatio, RATE_DIGITS)}</dd>
        </div>
        <div className="flex flex-col">
          <dt className="text-sm text-text-muted">Sinistres observés</dt>
          <dd className="font-numeric text-text">{moneyOf(line.observedClaims, currency)}</dd>
        </div>
        <div className="flex flex-col">
          <dt className="text-sm text-text-muted">Observés sur primes</dt>
          <dd className="font-numeric text-text">{formatRate(line.observedRatio, RATE_DIGITS)}</dd>
        </div>
      </dl>
    </div>
  );
}

function MarginResult({
  modelId,
  productId,
  deductible,
}: {
  modelId: string;
  productId: string;
  deductible: number;
}) {
  const [segment, setSegment] = useState<Segment>("AREA");
  const [ratePoints, setRatePoints] = useState(0);
  const [simulatedDeductible, setSimulatedDeductible] = useState(deductible);
  const { report, problem, retry } = useMargins({
    modelId,
    productId,
    segment,
    rateChange: ratePoints / PERCENT,
    deductible: simulatedDeductible,
  });
  return (
    <div className="flex flex-col gap-6">
      <Card
        title="Et si ?"
        description="Changez le tarif ou la franchise : la marge se recalcule à portefeuille égal."
        actions={<DataBadge kind="simulated" />}
      >
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-1 gap-x-6 gap-y-3 md:grid-cols-3">
            <SelectField
              label="Découper par"
              value={segment}
              onChange={(event) => {
                setSegment(event.target.value as Segment);
              }}
              options={[...SEGMENT_OPTIONS]}
            />
            <RangeField
              label="Variation du tarif"
              value={ratePoints}
              min={-MAX_RATE_CHANGE}
              max={MAX_RATE_CHANGE}
              step={1}
              valueText={formatPercent(ratePoints / PERCENT, 0)}
              onChange={setRatePoints}
            />
            <RangeField
              label="Franchise simulée"
              value={simulatedDeductible}
              min={0}
              max={MAX_DEDUCTIBLE}
              step={DEDUCTIBLE_STEP}
              valueText={moneyOf(simulatedDeductible, "EUR")}
              onChange={setSimulatedDeductible}
            />
          </div>
          {report !== null && (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <LineFacts title="Aujourd'hui" line={report.current} currency={report.currency} />
              <LineFacts title="Simulation" line={report.simulated} currency={report.currency} />
            </div>
          )}
          {report !== null && <p className="text-sm text-text-muted">{report.method}</p>}
        </div>
      </Card>
      {report !== null && deficitOf(report) !== null && (
        <Notice tone="warning" title="Produit déficitaire">
          {deficitOf(report)}
        </Notice>
      )}
      {report !== null && (
        <ChartCard
          title="Quels segments coûtent le plus ?"
          subtitle={`Sinistres observés rapportés aux primes, par ${report.segmentLabel.toLowerCase()}.`}
          takeaway={marginTakeaway(report)}
          actions={<DataBadge kind="computed" />}
          dataTable={
            <DataTable<SegmentMarginResponse>
              caption={`Marges par ${report.segmentLabel.toLowerCase()}`}
              rows={report.segments}
              getRowId={(item) => item.value}
              emptyState={null}
              hasCardsOnPhone
              columns={[
                { key: "segment", header: report.segmentLabel, render: (item) => item.label },
                {
                  key: "exposure",
                  header: "Exposition (années)",
                  isNumeric: true,
                  render: (item) => formatNumber(item.current.exposure, 0),
                },
                {
                  key: "premiums",
                  header: "Primes",
                  isNumeric: true,
                  render: (item) => moneyOf(item.current.premiums, report.currency),
                },
                {
                  key: "margin",
                  header: "Marge attendue",
                  isNumeric: true,
                  render: (item) => moneyOf(item.current.margin, report.currency),
                },
                {
                  key: "expected",
                  header: "Sinistres attendus",
                  isNumeric: true,
                  render: (item) => formatRate(item.current.lossRatio, RATE_DIGITS),
                },
                {
                  key: "observed",
                  header: "Sinistres observés",
                  isNumeric: true,
                  render: (item) => formatRate(item.current.observedRatio, RATE_DIGITS),
                },
                {
                  key: "simulated",
                  header: "Simulation",
                  isNumeric: true,
                  render: (item) => formatRate(item.simulated.lossRatio, RATE_DIGITS),
                },
              ]}
            />
          }
        >
          <HorizontalBars
            label={`Sinistres observés par ${report.segmentLabel.toLowerCase()}`}
            bars={report.segments.map((item) => ({
              key: item.value,
              label: item.label,
              value: item.current.observedRatio,
              valueText: formatRate(item.current.observedRatio, RATE_DIGITS),
            }))}
          />
          <p className="text-sm text-text-muted">{observedGap(report)}</p>
        </ChartCard>
      )}
      {problem !== null && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {report === null && problem === null && <Skeleton className="h-64 w-full" />}
    </div>
  );
}

function MarginChooser({
  models,
  products,
}: {
  models: PricingModelResponse[];
  products: ProductResponse[];
}) {
  const [modelId, setModelId] = useState(models[0]?.id ?? "");
  const [productId, setProductId] = useState(products[0]?.id ?? "");
  const product = products.find((item) => item.id === productId);
  return (
    <div className="flex flex-col gap-6">
      <Card
        title="Mesurer la marge"
        description="Un tarif, un produit : ce qu'il rapporte et coûte."
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <SelectField
            label="Tarif mesuré"
            value={modelId}
            onChange={(event) => {
              setModelId(event.target.value);
            }}
            options={models.map((model) => ({ value: model.id, label: model.name }))}
          />
          <SelectField
            label="Produit mesuré"
            value={productId}
            onChange={(event) => {
              setProductId(event.target.value);
            }}
            options={products.map((item) => ({ value: item.id, label: item.name }))}
          />
        </div>
      </Card>
      {product !== undefined && (
        <MarginResult
          key={`${modelId}-${productId}`}
          modelId={modelId}
          productId={productId}
          deductible={Number(product.deductible)}
        />
      )}
    </div>
  );
}

/** Marges (ACT-02) : ce qu'un produit rapporte, par segment, et la simulation « et si ». */
export function MarginsPanel() {
  const pricing = usePricingModels();
  const { products, problem, retry } = useProducts();
  const shownProblem = problem ?? pricing.problem;
  if (shownProblem !== null) {
    return (
      <ErrorState
        message={shownProblem.detail}
        correlationId={shownProblem.correlationId}
        onRetry={() => {
          retry();
          pricing.retry();
        }}
      />
    );
  }
  if (pricing.models === null || products === null) {
    return <Skeleton className="h-64 w-full" />;
  }
  const priceable = priceableProducts(products);
  if (pricing.models.length === 0 || priceable.length === 0) {
    return (
      <Card title="Mesurer la marge">
        <EmptyState
          icon={<Scale size={24} aria-hidden="true" />}
          title="Il faut un tarif et un produit"
          description="Entraînez un tarif, et créez un produit automobile en euros."
        />
      </Card>
    );
  }
  return <MarginChooser models={pricing.models} products={priceable} />;
}
