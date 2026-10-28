import { Link } from "react-router";

import { MacroIndicatorsCard } from "@/features/markets/components/MacroIndicatorsCard";
import { NewsCard } from "@/features/markets/components/NewsCard";
import { PerformanceCard } from "@/features/portfolios/components/PerformanceCard";
import { RiskAlertsCard } from "@/features/portfolios/components/RiskAlertsCard";
import type { PortfolioResponse } from "@/shared/lib/api/generated/core-api";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";

import type { WidgetCode } from "../utils/dashboard-layout";
import { PortfolioSummaryWidget } from "./PortfolioSummaryWidget";
import { RecentTransactionsWidget } from "./RecentTransactionsWidget";
import { ServicesHealthWidget } from "./ServicesHealthWidget";

const PORTFOLIO_WIDGETS: WidgetCode[] = [
  "PORTFOLIO_SUMMARY",
  "PERFORMANCE",
  "RISK_ALERTS",
  "RECENT_TRANSACTIONS",
];

/** Le contenu d'un widget (UI-02) : les cartes des autres écrans, sur le portefeuille choisi. */
export function DashboardWidgetView({
  code,
  label,
  portfolio,
}: {
  code: WidgetCode;
  label: string;
  portfolio: PortfolioResponse | null;
}) {
  if (PORTFOLIO_WIDGETS.includes(code) && portfolio === null) {
    return (
      <Card title={label}>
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
  switch (code) {
    case "PORTFOLIO_SUMMARY":
      return portfolio === null ? null : <PortfolioSummaryWidget portfolioId={portfolio.id} />;
    case "PERFORMANCE":
      return portfolio === null ? null : (
        <PerformanceCard portfolioId={portfolio.id} currency={portfolio.referenceCurrency} />
      );
    case "RISK_ALERTS":
      return portfolio === null ? null : <RiskAlertsCard portfolioId={portfolio.id} />;
    case "RECENT_TRANSACTIONS":
      return portfolio === null ? null : <RecentTransactionsWidget portfolioId={portfolio.id} />;
    case "NEWS":
      return (
        <NewsCard
          title="Actualités"
          description="Les derniers titres des sources suivies, avec leur éditeur et leur date."
        />
      );
    case "MACRO_INDICATORS":
      return <MacroIndicatorsCard />;
    case "SERVICES_HEALTH":
      return <ServicesHealthWidget />;
  }
}
