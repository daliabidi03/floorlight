import { useId } from "react";
import { Link } from "react-router";

import { usePortfolio } from "@/features/portfolios/hooks/usePortfolios";
import { profitRatio } from "@/features/portfolios/utils/performance";
import { formatAmount } from "@/shared/i18n/currencies";
import { toProblem } from "@/shared/lib/api/problem";
import { ErrorState } from "@/shared/ui/ErrorState";
import { KpiCard } from "@/shared/ui/KpiCard";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { summaryTakeaway } from "../utils/dashboard-text";

/** Les quatre chiffres clés du portefeuille choisi (UI-03), en tête du tableau de bord. */
export function PortfolioSummaryWidget({
  portfolioId,
  title,
}: {
  portfolioId: string;
  title: string;
}) {
  const { portfolio, isLoading, error, retry } = usePortfolio(portfolioId);
  const problem = error === null ? null : toProblem(error);
  const titleId = useId();
  // Sans cadre de carte : les cartes d'indicateur gardent leur largeur sur petit mobile (NFR-03)
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-4">
      <header className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h2 id={titleId} className="text-lg text-text">
            {title}
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            Valeur, gain depuis le début, liquidités et valeur investie, au dernier cours.
          </p>
        </div>
        <Link
          to={`/portfolios/${portfolioId}`}
          className="text-sm font-medium text-accent-text underline"
        >
          Voir le portefeuille
        </Link>
      </header>
      {isLoading && <Skeleton className="h-24 w-full" />}
      {problem !== null && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {portfolio !== null && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <KpiCard
            label="Valeur totale"
            glossaryCode="total-value"
            value={formatAmount(portfolio.totalValue, portfolio.referenceCurrency)}
          />
          <KpiCard
            label="Gain depuis le début"
            glossaryCode="profit-since-start"
            value={formatAmount(portfolio.profitSinceStart, portfolio.referenceCurrency)}
            change={profitRatio(portfolio)}
            changeDecimals={2}
            period="du capital initial"
          />
          <KpiCard
            label="Liquidités"
            glossaryCode="available-cash"
            value={formatAmount(portfolio.cash, portfolio.referenceCurrency)}
          />
          <KpiCard
            label="Valeur investie"
            glossaryCode="invested-value"
            value={formatAmount(portfolio.investedValue, portfolio.referenceCurrency)}
          />
        </div>
      )}
      {portfolio !== null && <TakeawayLine>{summaryTakeaway(portfolio)}</TakeawayLine>}
    </section>
  );
}
