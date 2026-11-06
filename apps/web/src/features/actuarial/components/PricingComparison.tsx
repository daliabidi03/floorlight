import { formatDateTime, formatNumber, formatRate } from "@/shared/i18n/format";
import type { PricingModelResponse } from "@/shared/lib/api/generated/risk-lab";
import { ChartCard } from "@/shared/ui/ChartCard";
import { LineChart } from "@/shared/ui/charts/LineChart";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DataTable } from "@/shared/ui/DataTable";
import { Notice } from "@/shared/ui/Notice";

import {
  bestModel,
  costWarning,
  lorenzDates,
  modelTakeaway,
  shareLabel,
} from "../utils/pricing-text";

const DEVIANCE_DIGITS = 3;
const GINI_DIGITS = 3;
const SHARE_DIGITS = 1;
/** Une courbe pour la prime unique, cinq pour les modèles : six au plus (docs/02 §3). */
const MAX_COMPARED = 5;

interface ComparedRow {
  id: string;
  name: string;
  algorithm: string;
  measures: PricingModelResponse["measures"];
  spread: number | null;
  createdAt: string | null;
}

/** La prime unique d'abord : chaque tarif se lit face à elle. */
function comparedRows(models: PricingModelResponse[], best: PricingModelResponse): ComparedRow[] {
  return [
    {
      id: "reference",
      name: "Prime unique",
      algorithm: "Référence : la même prime pour tous",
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

function deviance(value: number | null): string {
  return value === null ? "Non mesurée" : formatNumber(value, DEVIANCE_DIGITS);
}

/** Comparer les tarifs : mesures sur les contrats mis de côté, et courbe de Lorenz (ACT-01). */
export function PricingComparison({ models }: { models: PricingModelResponse[] }) {
  const best = bestModel(models);
  if (best === null) {
    return null;
  }
  const compared = models.slice(0, MAX_COMPARED);
  const warning = costWarning(best);
  return (
    <ChartCard
      title="Quel tarif sépare le mieux les risques ?"
      subtitle="Part des sinistres portée par la part la moins risquée des contrats, selon chaque tarif."
      actions={<DataBadge kind="computed" />}
      takeaway={modelTakeaway(best)}
      isDataOpen
      dataTable={
        <DataTable<ComparedRow>
          caption="Comparaison des tarifs"
          rows={comparedRows(models, best)}
          getRowId={(row) => row.id}
          emptyState={null}
          hasCardsOnPhone
          columns={[
            {
              key: "name",
              header: "Tarif",
              render: (row) => (
                <span className="flex flex-col">
                  <span className="font-medium">{row.name}</span>
                  <span className="text-xs text-text-muted">{row.algorithm}</span>
                </span>
              ),
            },
            {
              key: "deviance",
              header: "Déviance de la prime",
              isNumeric: true,
              render: (row) => deviance(row.measures.premiumDeviance),
            },
            {
              key: "frequency",
              header: "Déviance de la fréquence",
              isNumeric: true,
              render: (row) => deviance(row.measures.frequencyDeviance),
            },
            {
              key: "cost",
              header: "Déviance du coût",
              isNumeric: true,
              render: (row) => deviance(row.measures.costDeviance),
            },
            {
              key: "gini",
              header: "Gini",
              isNumeric: true,
              render: (row) => formatNumber(row.measures.gini, GINI_DIGITS),
            },
            {
              key: "spread",
              header: "Incertitude",
              isNumeric: true,
              render: (row) =>
                row.spread === null ? "Sans objet" : `± ${formatRate(row.spread, SHARE_DIGITS)}`,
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
        label="Courbe de Lorenz de chaque tarif"
        dates={lorenzDates(best)}
        series={[
          ...compared.map((model) => ({
            key: model.id,
            label: model.name,
            values: model.measures.claimShares,
          })),
          { key: "reference", label: "Prime unique", values: best.reference.claimShares },
        ]}
        formatValue={(value) => formatRate(value, SHARE_DIGITS)}
        formatAxisValue={(value) => formatRate(value, 0)}
        formatAxisDate={shareLabel}
        formatDate={(share) => `${shareLabel(share)} des contrats`}
        keyboardHint="Flèches gauche et droite : 5 % de contrats à la fois."
      />
      {warning !== null && (
        <Notice tone="info" title="À savoir">
          {warning}
        </Notice>
      )}
    </ChartCard>
  );
}
