import { Link } from "react-router";

import { competitionPath } from "@/features/arena/utils/competition-text";
import type { CompetitionActivityResponse } from "@/shared/lib/api/generated/core-api";
import { Card } from "@/shared/ui/Card";
import { type DataTableColumn, DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";

import {
  ARENA_STATUS_LABELS,
  competitionPeriodText,
  finalScoreText,
  tradingParticipantsText,
} from "../utils/arena-statistics-text";
import { count } from "../utils/statistics-text";

const COLUMNS: DataTableColumn<CompetitionActivityResponse>[] = [
  {
    key: "title",
    header: "Concours",
    render: (row) => (
      <Link to={competitionPath(row.id)} className="font-medium text-accent-text underline">
        {row.title}
      </Link>
    ),
    sortValue: (row) => row.title,
    csvValue: (row) => row.title,
  },
  {
    key: "status",
    header: "État",
    render: (row) => ARENA_STATUS_LABELS[row.status],
    csvValue: (row) => ARENA_STATUS_LABELS[row.status],
  },
  {
    key: "period",
    header: "Dates",
    render: competitionPeriodText,
    sortValue: (row) => row.startsAt,
    csvValue: competitionPeriodText,
  },
  {
    key: "participants",
    header: "Inscrits",
    isNumeric: true,
    render: (row) => count(row.participants),
    sortValue: (row) => row.participants,
    csvValue: (row) => String(row.participants),
  },
  {
    key: "trading",
    header: "Ont tradé",
    isNumeric: true,
    render: tradingParticipantsText,
    sortValue: (row) => row.tradingParticipants,
    csvValue: (row) => String(row.tradingParticipants),
  },
  {
    key: "best",
    header: "Meilleur score",
    glossaryCode: "competition-score",
    isNumeric: true,
    render: (row) => finalScoreText(row, row.bestScore),
    csvValue: (row) => (row.bestScore === null ? "" : String(row.bestScore)),
  },
  {
    key: "median",
    header: "Score médian",
    isNumeric: true,
    render: (row) => finalScoreText(row, row.medianScore),
    csvValue: (row) => (row.medianScore === null ? "" : String(row.medianScore)),
  },
];

/**
 * Les concours de la période (ADM-11, ADR-026 D8) : inscrits, ceux qui ont tradé, scores finals
 * une fois le classement figé ; chacun ouvre son classement dans l'Arène.
 */
export function ArenaCompetitionsCard({
  competitions,
}: {
  competitions: CompetitionActivityResponse[];
}) {
  return (
    <Card
      title="Concours"
      description="En cours, à venir, terminés pendant la période et archivés · inscrits de la population choisie"
    >
      <DataTable
        caption="Concours de l'Arène"
        columns={COLUMNS}
        rows={competitions}
        getRowId={(row) => row.id}
        csvFileName="concours-arene"
        emptyState={
          <EmptyState
            title="Aucun concours sur la période"
            description="Les formateurs écrivent les concours depuis l'Arène."
          />
        }
      />
    </Card>
  );
}
