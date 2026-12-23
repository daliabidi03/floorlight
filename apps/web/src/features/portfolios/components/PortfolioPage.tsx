import { Link, useParams } from "react-router";

import { BackLink } from "@/shared/ui/BackLink";
import { formatAmount } from "@/shared/i18n/currencies";
import { formatDate, formatRate } from "@/shared/i18n/format";
import type { PortfolioResponse } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { trendOf } from "@/shared/lib/trend";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { KpiCard } from "@/shared/ui/KpiCard";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";
import { DataBadge } from "@/shared/ui/DataBadge";
import { TermLabel } from "@/shared/ui/TermLabel";

import { useLiveValuation } from "../hooks/useLiveValuation";
import { portfolioName } from "../utils/portfolio-label";
import { usePortfolio, usePortfolioPositions } from "../hooks/usePortfolios";
import { cashShare, profitRatio } from "../utils/performance";
import { AllocationCard } from "./AllocationCard";
import { DiversificationCard } from "./DiversificationCard";
import { ExecutionProvenanceLine } from "./ExecutionProvenanceLine";
import { CompetitionWindowLine } from "./CompetitionWindowLine";
import { IslamicScreeningCard } from "./IslamicScreeningCard";
import { PerformanceCard } from "./PerformanceCard";
import { PortfolioJournalCard } from "./PortfolioJournalCard";
import { PositionRiskCard } from "./PositionRiskCard";
import { PositionsCard } from "./PositionsCard";
import { RecommendationsCard } from "./RecommendationsCard";
import { RenamePortfolioModal } from "./RenamePortfolioModal";
import { ResetPortfolioModal } from "./ResetPortfolioModal";
import { RiskAlertsCard } from "./RiskAlertsCard";
import { RiskCard } from "./RiskCard";
import { RiskLimitsCard } from "./RiskLimitsCard";
import { RiskSnapshotsCard } from "./RiskSnapshotsCard";
import { TradingHabitsCard } from "./TradingHabitsCard";
import { WeeklyReportCard } from "./WeeklyReportCard";
import { PagePurpose } from "@/shared/ui/PagePurpose";

/** Phrase « À retenir » sous les indicateurs : où est l'argent du portefeuille. */
function summarize(portfolio: PortfolioResponse): string {
  const share = cashShare(portfolio);
  if (share >= 1) {
    return "tout le portefeuille est en liquidités : rien n'est encore exposé aux variations des marchés.";
  }
  return `${formatRate(share, 1)} du portefeuille est en liquidités, le reste suit les marchés.`;
}

/** Un portefeuille (UI-03, TRD-04) : sa valeur, ses liquidités, son gain et son journal. */
export function PortfolioPage() {
  const { portfolioId = "" } = useParams();
  const { portfolio, isLoading, error, retry } = usePortfolio(portfolioId);
  const { positions } = usePortfolioPositions(portfolio === null ? null : portfolioId, "OPEN");
  useLiveValuation(
    portfolioId,
    (positions ?? []).map((position) => position.symbol),
  );
  const problem = error === null ? null : toProblem(error);

  return (
    <div className="flex flex-col gap-6">
      <BackLink to="/portfolios" label="Tous mes portefeuilles" />
      {isLoading && (
        <div aria-busy="true" className="flex flex-col gap-4">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-28 w-full" />
        </div>
      )}
      {problem?.status === 404 && (
        <EmptyState
          title="Portefeuille introuvable"
          description="Il n'existe pas, ou il appartient à quelqu'un d'autre. Choisissez-en un dans la liste."
          action={
            <Link to="/portfolios" className="font-medium text-accent-text underline">
              Voir mes portefeuilles
            </Link>
          }
        />
      )}
      {problem !== null && problem.status !== 404 && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {portfolio !== null && (
        <>
          <header data-page-header="" className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-2">
              <p className="flex flex-wrap items-center gap-2 text-sm text-text-muted">
                <TermLabel
                  label={`Portefeuille en ${portfolio.referenceCurrency}`}
                  code="reference-currency"
                />
              </p>
              {/* La nature des données suit toujours le titre (ADR-049 D2) */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <h1 data-entity-title="" className="text-2xl hyphens-auto">
                  {portfolioName(portfolio.name)}
                </h1>
                <DataBadge kind="simulated-execution" />
                {portfolio.kind === "EXAMPLE" && <DataBadge kind="example" />}
              </div>
              <PagePurpose />
              <p className="text-sm text-text-muted">
                Ouvert le {formatDate(portfolio.createdAt)} avec{" "}
                {formatAmount(portfolio.initialCapital, portfolio.referenceCurrency)}
                {portfolio.resetAt !== null &&
                  ` · réinitialisé le ${formatDate(portfolio.resetAt)}`}
              </p>
              <CompetitionWindowLine portfolio={portfolio} />
              <ExecutionProvenanceLine portfolio={portfolio} />
            </div>
            <div className="flex flex-wrap gap-3">
              <RenamePortfolioModal portfolio={portfolio} />
              {portfolio.kind !== "COMPETITION" && <ResetPortfolioModal portfolio={portfolio} />}
            </div>
          </header>
          <section aria-label="Indicateurs du portefeuille">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <KpiCard
                label="Valeur totale"
                glossaryCode="total-value"
                value={formatAmount(portfolio.totalValue, portfolio.referenceCurrency)}
              />
              <KpiCard
                label="Gain depuis le début"
                glossaryCode="profit-since-start"
                // Un gain s'écrit avec son signe et sa flèche, comme le P&L des positions
                value={`${Number(portfolio.profitSinceStart) > 0 ? "+" : ""}${formatAmount(portfolio.profitSinceStart, portfolio.referenceCurrency)}`}
                valueTrend={trendOf(Number(portfolio.profitSinceStart))}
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
            {!portfolio.isValuationComplete && (
              <p className="mt-3 text-xs text-text-muted">
                Valeur estimée : un cours ou un taux manque, la position concernée compte pour ce
                qu'elle a coûté.
              </p>
            )}
            <TakeawayLine>{summarize(portfolio)}</TakeawayLine>
          </section>
          <PerformanceCard portfolioId={portfolio.id} currency={portfolio.referenceCurrency} />
          <PositionsCard
            portfolioId={portfolio.id}
            currency={portfolio.referenceCurrency}
            totalValue={portfolio.totalValue}
          />
          <TradingHabitsCard portfolioId={portfolio.id} />
          <IslamicScreeningCard portfolioId={portfolio.id} />
          <WeeklyReportCard portfolioId={portfolio.id} />
          <AllocationCard portfolioId={portfolio.id} currency={portfolio.referenceCurrency} />
          <DiversificationCard portfolioId={portfolio.id} />
          <RiskCard portfolioId={portfolio.id} currency={portfolio.referenceCurrency} />
          <PositionRiskCard portfolioId={portfolio.id} currency={portfolio.referenceCurrency} />
          <RecommendationsCard portfolioId={portfolio.id} />
          <RiskLimitsCard portfolioId={portfolio.id} />
          <RiskAlertsCard portfolioId={portfolio.id} />
          <RiskSnapshotsCard portfolioId={portfolio.id} currency={portfolio.referenceCurrency} />
          <PortfolioJournalCard portfolioId={portfolio.id} />
        </>
      )}
    </div>
  );
}
