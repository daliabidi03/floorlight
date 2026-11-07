import { Scale } from "lucide-react";
import { Link } from "react-router";

import { formatDateTime, formatRate } from "@/shared/i18n/format";
import type { RecommendationSummaryResponse } from "@/shared/lib/api/generated/ai-service";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";

const VOLATILITY_DIGITS = 1;

/** Les propositions de rééquilibrage (UI-09) : le risque avant, et celui de chaque proposition. */
export function SavedRecommendationsTable({
  recommendations,
}: {
  recommendations: RecommendationSummaryResponse[];
}) {
  return (
    <DataTable<RecommendationSummaryResponse>
      caption="Mes recommandations de portefeuille"
      rows={recommendations}
      getRowId={(recommendation) => recommendation.id}
      csvFileName="mes-recommandations.csv"
      hasCardsOnPhone
      emptyState={
        <EmptyState
          isCompact
          icon={<Scale size={24} aria-hidden="true" />}
          title="Aucune recommandation"
          description="Demandez une proposition depuis un portefeuille : elle se retrouve ici."
          action={
            <ButtonLink to="/portfolios" variant="secondary">
              Voir mes portefeuilles
            </ButtonLink>
          }
        />
      }
      columns={[
        {
          key: "date",
          header: "Calculée le",
          csvValue: (recommendation) => recommendation.computedAt,
          render: (recommendation) => (
            <Link to={`/portfolios/${recommendation.portfolioId}`} className="underline">
              {formatDateTime(recommendation.computedAt)}
            </Link>
          ),
        },
        {
          key: "current",
          header: "Risque actuel",
          isNumeric: true,
          csvValue: (recommendation) => String(recommendation.current.volatility),
          render: (recommendation) =>
            formatRate(recommendation.current.volatility, VOLATILITY_DIGITS),
        },
        {
          key: "proposals",
          header: "Propositions",
          isSentence: true,
          csvValue: (recommendation) =>
            recommendation.proposals.map((proposal) => proposal.label).join(" ; "),
          render: (recommendation) =>
            recommendation.proposals
              .map(
                (proposal) =>
                  `${proposal.label} : ${formatRate(proposal.volatility, VOLATILITY_DIGITS)}`,
              )
              .join(", "),
        },
      ]}
    />
  );
}
