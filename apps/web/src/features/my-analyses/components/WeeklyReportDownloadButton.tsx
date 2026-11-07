import { useWeeklyReportDownload } from "@/features/portfolios/hooks/useWeeklyReports";
import type { WeeklyReportResponse } from "@/shared/lib/api/generated/core-api";
import { Button } from "@/shared/ui/Button";

/** Télécharger un rapport rangé ; un échec reste écrit à côté du bouton. */
export function WeeklyReportDownloadButton({ report }: { report: WeeklyReportResponse }) {
  const { download, isPreparing, problem } = useWeeklyReportDownload(report);
  return (
    <span className="flex flex-col items-start gap-1">
      <Button
        variant="ghost"
        size="sm"
        onClick={download}
        disabled={isPreparing}
        aria-label={`Télécharger le rapport de ${report.portfolioName}`}
      >
        {isPreparing ? "Préparation…" : "Télécharger"}
      </Button>
      {problem !== null && <span className="text-sm text-danger-text">{problem}</span>}
    </span>
  );
}
