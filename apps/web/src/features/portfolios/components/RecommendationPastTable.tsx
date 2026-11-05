import { formatPercent, formatRate } from "@/shared/i18n/format";
import type { PastResultResponse } from "@/shared/lib/api/generated/ai-service";
import { DataTable } from "@/shared/ui/DataTable";

const RATE_DIGITS = 1;

/** Chaque méthode sur des séances qu'elle n'avait pas vues (F-AI-16) : la référence comprise. */
export function RecommendationPastTable({
  results,
  sessions,
}: {
  results: PastResultResponse[];
  sessions: number;
}) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-medium text-text">
        Sur les {sessions} dernières séances, rééquilibré chaque mois
      </h3>
      <DataTable<PastResultResponse>
        caption="Résultat de chaque méthode sur les séances passées"
        rows={results}
        getRowId={(result) => result.method}
        emptyState={null}
        hasCardsOnPhone
        columns={[
          { key: "label", header: "Méthode", render: (result) => result.label },
          {
            key: "return",
            header: "Rendement",
            isNumeric: true,
            render: (result) => formatPercent(result.totalReturn, RATE_DIGITS),
          },
          {
            key: "volatility",
            header: "Risque annuel",
            isNumeric: true,
            render: (result) => formatRate(result.annualVolatility, RATE_DIGITS),
          },
          {
            key: "drawdown",
            header: "Plus forte baisse",
            isNumeric: true,
            render: (result) => formatRate(result.maxDrawdown, RATE_DIGITS),
          },
        ]}
      />
      <p className="text-sm text-text-muted">
        Markowitz n'y figure pas : le modèle de rendement a déjà vu ces séances, le résultat serait
        trop beau.
      </p>
    </div>
  );
}
