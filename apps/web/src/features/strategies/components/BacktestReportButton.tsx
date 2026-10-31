import { FileDown } from "lucide-react";

import { Button } from "@/shared/ui/Button";

import { useBacktestReport } from "../hooks/useBacktestReport";

interface BacktestReportButtonProps {
  backtest: { id: string; symbol: string; name: string };
}

/** Télécharger le rapport PDF d'un backtest ; un échec est dit sous le bouton. */
export function BacktestReportButton({ backtest }: BacktestReportButtonProps) {
  const report = useBacktestReport(backtest);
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
        {/* Dans une liste, chaque bouton dit de quel backtest il s'agit */}
        <span className="sr-only">de {backtest.name}</span>
      </Button>
      {report.problem !== null && (
        <p role="alert" className="text-sm text-loss-text">
          {report.problem}
        </p>
      )}
    </div>
  );
}
