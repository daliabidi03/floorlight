import { FileText } from "lucide-react";

import { formatDate, formatDateTime } from "@/shared/i18n/format";
import type { WeeklyReportResponse } from "@/shared/lib/api/generated/core-api";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";

import { WeeklyReportDownloadButton } from "./WeeklyReportDownloadButton";

function weekText(report: WeeklyReportResponse): string {
  return `Du ${formatDate(report.firstDay)} au ${formatDate(report.lastDay)}`;
}

/** Mes rapports hebdomadaires (EXT-12) : produits chaque lundi, sans action de ma part. */
export function SavedWeeklyReportsTable({ reports }: { reports: WeeklyReportResponse[] }) {
  return (
    <DataTable<WeeklyReportResponse>
      caption="Mes rapports hebdomadaires"
      rows={reports}
      getRowId={(report) => report.id}
      csvFileName="mes-rapports-hebdomadaires.csv"
      emptyState={
        <EmptyState
          isCompact
          icon={<FileText size={24} aria-hidden="true" />}
          title="Aucun rapport pour l'instant"
          description="Chaque lundi, un rapport par portefeuille se range ici automatiquement."
          action={
            <ButtonLink to="/portfolios" variant="secondary">
              Voir mes portefeuilles
            </ButtonLink>
          }
        />
      }
      columns={[
        {
          key: "portfolio",
          header: "Portefeuille",
          render: (report) => report.portfolioName,
          csvValue: (report) => report.portfolioName,
        },
        {
          key: "week",
          header: "Semaine",
          render: weekText,
          sortValue: (report) => report.firstDay,
          csvValue: weekText,
        },
        {
          key: "date",
          header: "Produit le",
          render: (report) => formatDateTime(report.createdAt),
          csvValue: (report) => report.createdAt,
        },
        {
          key: "pdf",
          header: "PDF",
          render: (report) => <WeeklyReportDownloadButton report={report} />,
        },
      ]}
    />
  );
}
