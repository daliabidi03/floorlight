import { FileDown } from "lucide-react";

import { Button } from "@/shared/ui/Button";

import { useStressReport } from "../hooks/useStressReport";

/** Télécharger le rapport PDF d'un stress test ; un échec est dit sous le bouton. */
export function StressReportButton({
  runId,
  name,
  isPublished = false,
}: {
  runId: string;
  name: string;
  /** Lu dans « Stress tests publiés » : le rapport vient de la route en lecture seule. */
  isPublished?: boolean;
}) {
  const report = useStressReport(runId, isPublished);
  return (
    <div className="flex flex-col items-start gap-1">
      <Button
        variant="secondary"
        size="sm"
        icon={<FileDown size={16} aria-hidden="true" />}
        disabled={report.isPreparing}
        onClick={report.download}
      >
        {report.isPreparing ? "Préparation du rapport…" : "Rapport PDF"}{" "}
        <span className="sr-only">de {name}</span>
      </Button>
      {report.problem !== null && (
        <p role="alert" className="text-sm text-loss-text">
          {report.problem}
        </p>
      )}
    </div>
  );
}
