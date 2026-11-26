import { countOf } from "@/shared/i18n/format";
import type { ChallengeAdoptionResponse } from "@/shared/lib/api/generated/core-api";
import { ChartCard } from "@/shared/ui/ChartCard";
import { HorizontalBars } from "@/shared/ui/charts/HorizontalBars";
import { type DataTableColumn, DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";

import { challengesTakeaway } from "../utils/arena-statistics-text";
import { count } from "../utils/statistics-text";

const COLUMNS: DataTableColumn<ChallengeAdoptionResponse>[] = [
  {
    key: "title",
    header: "Défi",
    render: (row) => row.title,
    csvValue: (row) => row.title,
  },
  {
    key: "badge",
    header: "Badge",
    render: (row) => row.badgeName,
    csvValue: (row) => row.badgeName,
  },
  {
    key: "accounts",
    header: "Comptes",
    isNumeric: true,
    render: (row) => count(row.accounts),
    sortValue: (row) => row.accounts,
    csvValue: (row) => String(row.accounts),
  },
  {
    key: "period",
    header: "Sur la période",
    isNumeric: true,
    render: (row) => count(row.achievedInPeriod),
    sortValue: (row) => row.achievedInPeriod,
    csvValue: (row) => String(row.achievedInPeriod),
  },
];

/**
 * Les défis (ADM-11, ADR-026 D8) : combien de comptes ont réussi chacun, dans l'ordre de l'Arène.
 * Un défi se vérifie quand l'élève ouvre l'Arène : la carte le dit.
 */
export function ChallengeAdoptionCard({ challenges }: { challenges: ChallengeAdoptionResponse[] }) {
  return (
    <ChartCard
      title="Quels défis sont réussis ?"
      subtitle="Comptes clients dont la réussite a été constatée à l'ouverture de l'Arène · depuis toujours"
      takeaway={challengesTakeaway(challenges)}
      dataTable={
        <DataTable
          caption="Défis réussis"
          columns={COLUMNS}
          rows={challenges}
          getRowId={(row) => row.code}
          emptyState={<EmptyState title="Aucun défi" description="Le catalogue est vide." />}
        />
      }
    >
      <HorizontalBars
        label="Défis réussis"
        bars={challenges.map((row) => ({
          key: row.code,
          label: row.title,
          value: row.accounts,
          valueText: countOf(row.accounts, "compte", "comptes"),
        }))}
      />
    </ChartCard>
  );
}
