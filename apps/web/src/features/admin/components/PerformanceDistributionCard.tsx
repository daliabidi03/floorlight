import type { PerformanceBucketResponse } from "@/shared/lib/api/generated/core-api";
import { ChartCard } from "@/shared/ui/ChartCard";
import { HorizontalBars } from "@/shared/ui/charts/HorizontalBars";
import { type DataTableColumn, DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";

import { bucketLabel, count, distributionTakeaway } from "../utils/statistics-text";

const TABLE_COLUMNS: DataTableColumn<PerformanceBucketResponse>[] = [
  { key: "bucket", header: "Rendement", render: bucketLabel, csvValue: bucketLabel },
  {
    key: "clients",
    header: "Clients",
    isNumeric: true,
    render: (bucket) => count(bucket.clients),
    csvValue: (bucket) => String(bucket.clients),
  },
];

/**
 * Répartition des clients par rendement (ADM-11, F-ADM-01), au cours du moment : un histogramme
 * couché, une tranche par ligne, dans l'ordre des rendements.
 */
export function PerformanceDistributionCard({ buckets }: { buckets: PerformanceBucketResponse[] }) {
  return (
    <ChartCard
      title="Répartition des rendements"
      subtitle="Nombre de clients par tranche de rendement depuis l'ouverture, au cours du moment"
      takeaway={distributionTakeaway(buckets)}
      dataTable={
        <DataTable
          caption="Répartition des rendements"
          columns={TABLE_COLUMNS}
          rows={buckets}
          getRowId={bucketLabel}
          emptyState={
            <EmptyState title="Aucune tranche" description="Aucun rendement à répartir." />
          }
        />
      }
    >
      <HorizontalBars
        label="Répartition des rendements"
        bars={buckets.map((bucket) => ({
          key: bucketLabel(bucket),
          label: bucketLabel(bucket),
          value: bucket.clients,
          valueText: `${count(bucket.clients)} client${bucket.clients > 1 ? "s" : ""}`,
        }))}
      />
    </ChartCard>
  );
}
