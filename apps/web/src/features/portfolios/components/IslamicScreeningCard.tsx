import { formatRate } from "@/shared/i18n/format";
import type { ScreenedInstrumentResponse } from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { AssumptionMention } from "@/shared/ui/AssumptionMention";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { MoreDetails } from "@/shared/ui/MoreDetails";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useIslamicScreening } from "../hooks/useIslamicScreening";
import { usePortfolioPositions } from "../hooks/usePortfolios";

const VERDICT_LABELS: Record<ScreenedInstrumentResponse["verdict"], string> = {
  COMPLIANT: "Conforme",
  NON_COMPLIANT: "Non conforme",
  NOT_ASSESSED: "Non évalué",
};

function shareText(share: number | null | undefined): string {
  return share === null || share === undefined ? "—" : formatRate(share, 1);
}

/**
 * Le filtre de conformité islamique des positions (EXT-05) : un verdict par position, le chiffre
 * qui le fonde, et « non évalué » quand la base ne sait pas. Il ne conclut jamais à la place d'un
 * comité de charia.
 */
export function IslamicScreeningCard({ portfolioId }: { portfolioId: string }) {
  const { positions } = usePortfolioPositions(portfolioId, "OPEN");
  const symbols = (positions ?? []).map((position) => position.symbol);
  const { screening, isLoading, error, retry } = useIslamicScreening(symbols);
  const thresholds =
    screening === null
      ? ""
      : `Dette et liquidités sous ${formatRate(screening.maxDebtShare, 0)} et ${formatRate(screening.maxCashShare, 0)} de la capitalisation, revenus non conformes sous ${formatRate(screening.maxNonCompliantRevenueShare, 0)}.`;
  return (
    <Card
      title="Conformité islamique"
      description="Un filtre pédagogique, aux seuils de la norme 21 de l'AAOIFI, position par position."
      actions={<DataBadge kind="computed" />}
    >
      {isLoading && <Skeleton className="h-32 w-full" />}
      {error !== null && <ErrorState message={toProblem(error).detail} onRetry={retry} />}
      {symbols.length === 0 && positions !== null && (
        <EmptyState
          title="Aucune position à filtrer"
          description="Le filtre lit les positions ouvertes de ce portefeuille."
        />
      )}
      {screening !== null && symbols.length > 0 && (
        <div className="flex flex-col gap-3">
          <DataTable<ScreenedInstrumentResponse>
            caption="Filtre de conformité des positions"
            hasCardsOnPhone
            rows={screening.instruments}
            getRowId={(item) => item.symbol}
            emptyState={<EmptyState title="Aucune position" description="Rien à filtrer." />}
            columns={[
              { key: "symbol", header: "Instrument", render: (item) => item.symbol },
              {
                key: "verdict",
                header: "Verdict",
                render: (item) => VERDICT_LABELS[item.verdict],
              },
              { key: "reason", header: "Pourquoi", render: (item) => item.reason },
              {
                key: "debt",
                header: "Dette",
                isNumeric: true,
                render: (item) => shareText(item.debtShare),
              },
              {
                key: "cash",
                header: "Liquidités",
                isNumeric: true,
                render: (item) => shareText(item.cashShare),
              },
            ]}
          />
          <p className="text-sm text-text-muted">{thresholds}</p>
          <AssumptionMention text={screening.assumption} />
          <MoreDetails label="Ce que ce filtre ne dit pas">
            <p className="text-sm text-text-muted">{screening.notice}</p>
          </MoreDetails>
        </div>
      )}
    </Card>
  );
}
