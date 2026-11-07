import { formatNumber, formatRate } from "@/shared/i18n/format";
import type { StressAssumptionResponse } from "@/shared/lib/api/generated/risk-lab";
import { AssumptionMention } from "@/shared/ui/AssumptionMention";
import { Card } from "@/shared/ui/Card";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useStressAssumptions } from "../hooks/useStressAssumptions";

function valueText(item: StressAssumptionResponse): string {
  if (item.unit === "YEARS") return `${formatNumber(item.value, 1)} ans`;
  if (item.unit === "SHARE_PER_POINT") return `${formatRate(item.value, 1)} par point`;
  return formatRate(item.value, 0);
}

/**
 * Les hypothèses de la chaîne de calcul (EXT-17, ADR-037 D4) : aucune n'est publiée, toutes sont
 * affichées, avec leur valeur réelle et leur source.
 */
export function StressAssumptionsCard() {
  const { assumptions, problem, retry } = useStressAssumptions();
  return (
    <Card
      title="Les hypothèses de ce calcul"
      description="Ce que le test suppose, faute de chiffre publié par la Banque centrale de Tunisie."
    >
      {assumptions === null && problem === null && <Skeleton className="h-64 w-full" />}
      {problem !== null && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {assumptions !== null && (
        <div className="flex flex-col gap-3">
          <AssumptionMention text={assumptions.mention} />
          <p className="text-sm text-text-muted">{assumptions.note}</p>
          <DataTable<StressAssumptionResponse>
            caption="Hypothèses du stress test et leurs sources"
            hasCardsOnPhone
            rows={assumptions.assumptions}
            getRowId={(item) => item.code}
            emptyState={<EmptyState title="Aucune hypothèse" description="Rien à afficher." />}
            columns={[
              { key: "label", header: "Hypothèse", render: (item) => item.label },
              {
                key: "value",
                header: "Valeur",
                isNumeric: true,
                render: (item) => valueText(item),
              },
              { key: "source", header: "Source", render: (item) => item.source },
            ]}
          />
        </div>
      )}
    </Card>
  );
}
