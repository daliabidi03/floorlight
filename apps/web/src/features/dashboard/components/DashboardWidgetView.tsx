import { Link } from "react-router";

import { EconomicCalendarCard } from "@/features/markets/components/EconomicCalendarCard";
import { MacroIndicatorsCard } from "@/features/markets/components/MacroIndicatorsCard";
import { MarketsPlanet } from "@/features/markets/components/MarketsPlanet";
import { AllocationCard } from "@/features/portfolios/components/AllocationCard";
import { PerformanceCard } from "@/features/portfolios/components/PerformanceCard";
import { RiskAlertsCard } from "@/features/portfolios/components/RiskAlertsCard";
import type { PortfolioResponse } from "@/shared/lib/api/generated/core-api";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { PORTFOLIO_WIDGETS, WIDGET_QUESTIONS, type WidgetCode } from "../utils/dashboard-layout";
import { LivePositionsWidget } from "./LivePositionsWidget";
import { MarketHeatmapWidget } from "./MarketHeatmapWidget";
import { MarketsPulseCard } from "./MarketsPulseCard";
import { PortfolioSummaryWidget } from "./PortfolioSummaryWidget";
import { PositionNewsWidget } from "./PositionNewsWidget";
import { RecentTransactionsWidget } from "./RecentTransactionsWidget";
import { RiskSummaryWidget } from "./RiskSummaryWidget";
import { ServicesHealthWidget } from "./ServicesHealthWidget";
import { WatchlistWidget } from "./WatchlistWidget";

/** Où en est la liste des portefeuilles de l'utilisateur : une liste vide n'est sûre qu'arrivée. */
export type PortfolioStatus = "pending" | "failed" | "ready";

/** Un widget qui ne dépend d'aucun portefeuille (marchés, actualités, supervision). */
function MarketWidget({ code, title }: { code: WidgetCode; title: string }) {
  switch (code) {
    case "MARKETS_PLANET":
      return (
        <Card
          title={title}
          description="Chaque place s'allume à son ouverture et s'éteint à sa clôture, à l'heure réelle."
          actions={
            <Link to="/markets" className="text-sm font-medium text-accent-text underline">
              Tous les marchés
            </Link>
          }
        >
          <MarketsPlanet variant="compact" />
        </Card>
      );
    case "NEWS":
      return <MarketsPulseCard title={title} />;
    case "MACRO_INDICATORS":
      return <MacroIndicatorsCard title={title} />;
    case "WATCHLIST":
      return <WatchlistWidget title={title} />;
    case "MARKET_HEATMAP":
      return <MarketHeatmapWidget title={title} />;
    case "ECONOMIC_CALENDAR":
      return <EconomicCalendarCard title={title} isCompact />;
    case "SERVICES_HEALTH":
      return <ServicesHealthWidget title={title} />;
    default:
      return null;
  }
}

/** Un widget des chiffres du portefeuille choisi. */
function PortfolioWidget({
  code,
  title,
  portfolio,
}: {
  code: WidgetCode;
  title: string;
  portfolio: PortfolioResponse;
}) {
  const currency = portfolio.referenceCurrency;
  switch (code) {
    case "PORTFOLIO_SUMMARY":
      return <PortfolioSummaryWidget portfolioId={portfolio.id} title={title} />;
    case "PERFORMANCE":
      return <PerformanceCard portfolioId={portfolio.id} currency={currency} title={title} />;
    case "ALLOCATION":
      return <AllocationCard portfolioId={portfolio.id} currency={currency} title={title} />;
    case "RISK_SUMMARY":
      return <RiskSummaryWidget portfolioId={portfolio.id} currency={currency} title={title} />;
    case "POSITIONS":
      return <LivePositionsWidget portfolioId={portfolio.id} currency={currency} title={title} />;
    case "RISK_ALERTS":
      return <RiskAlertsCard portfolioId={portfolio.id} title={title} />;
    case "POSITION_NEWS":
      return <PositionNewsWidget portfolioId={portfolio.id} title={title} />;
    case "RECENT_TRANSACTIONS":
      return <RecentTransactionsWidget portfolioId={portfolio.id} title={title} />;
    default:
      return null;
  }
}

/**
 * Le contenu d'un widget (UI-02) : les cartes des autres écrans, sur le portefeuille choisi ; le
 * titre de chacun est la question à laquelle il répond (docs/02 §5).
 */
export function DashboardWidgetView({
  code,
  portfolio,
  portfolioStatus,
  onRetryPortfolios,
}: {
  code: WidgetCode;
  portfolio: PortfolioResponse | null;
  portfolioStatus: PortfolioStatus;
  onRetryPortfolios: () => void;
}) {
  const title = WIDGET_QUESTIONS[code];
  if (!PORTFOLIO_WIDGETS.includes(code)) {
    return <MarketWidget code={code} title={title} />;
  }
  if (portfolioStatus === "pending") {
    return (
      <Card title={title}>
        <div aria-busy="true">
          <Skeleton className="h-40 w-full" />
        </div>
      </Card>
    );
  }
  if (portfolioStatus === "failed") {
    return (
      <Card title={title}>
        <ErrorState
          message="Vos portefeuilles ne se sont pas chargés : ce widget ne peut pas montrer leurs chiffres."
          onRetry={onRetryPortfolios}
        />
      </Card>
    );
  }
  if (portfolio === null) {
    return (
      <Card title={title}>
        <EmptyState
          title="Aucun portefeuille"
          description="Ouvrez un portefeuille virtuel : ce widget montrera ses chiffres."
          action={
            <Link to="/portfolios" className="font-medium text-accent-text underline">
              Ouvrir un portefeuille
            </Link>
          }
        />
      </Card>
    );
  }
  return <PortfolioWidget code={code} title={title} portfolio={portfolio} />;
}
