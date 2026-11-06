import { ChartCard } from "@/shared/ui/ChartCard";
import { type Column, ColumnChart } from "@/shared/ui/charts/ColumnChart";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";

import { shareText } from "../utils/robustness";

interface StudyHistogramCardProps {
  title: string;
  subtitle: string;
  columns: Column[];
}

/** Une distribution sur les chemins rééchantillonnés (EXT-15), avec ses données en tableau. */
export function StudyHistogramCard({ title, subtitle, columns }: StudyHistogramCardProps) {
  return (
    <ChartCard
      title={title}
      subtitle={subtitle}
      actions={<DataBadge kind="synthetic" />}
      dataTable={
        <DataTable<Column>
          caption={title}
          rows={columns}
          getRowId={(column) => column.key}
          csvFileName="distribution-des-chemins.csv"
          emptyState={<EmptyState title="Aucune tranche" description="Rien à répartir." />}
          columns={[
            {
              key: "range",
              header: "Tranche",
              render: (column) => column.title,
              csvValue: (column) => column.title,
            },
            {
              key: "share",
              header: "Part des chemins",
              isNumeric: true,
              render: (column) => shareText(column.value),
              csvValue: (column) => shareText(column.value),
            },
          ]}
        />
      }
    >
      <ColumnChart label={title} columns={columns} formatValue={shareText} height={220} />
    </ChartCard>
  );
}
