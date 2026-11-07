import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { Notice } from "@/shared/ui/Notice";

import { useLastWeekReport } from "../hooks/useWeeklyReports";

/** Le rapport de la semaine passée (EXT-12) : valeur, ordres, risque et alertes, en PDF. */
export function WeeklyReportCard({ portfolioId }: { portfolioId: string }) {
  const report = useLastWeekReport(portfolioId);
  return (
    <Card
      title="Rapport de la semaine"
      description="Chaque lundi, un PDF résume la semaine passée. Il se range aussi dans Mes analyses."
    >
      <div className="flex flex-col gap-3">
        <div>
          <Button variant="secondary" onClick={report.download} disabled={report.isPreparing}>
            {report.isPreparing ? "Préparation du PDF…" : "Télécharger le dernier rapport"}
          </Button>
        </div>
        {report.problem !== null && (
          <Notice
            tone={report.isTooRecent ? "info" : "error"}
            title={report.isTooRecent ? "Pas encore de rapport" : "Rapport indisponible"}
          >
            {report.problem}
          </Notice>
        )}
      </div>
    </Card>
  );
}
