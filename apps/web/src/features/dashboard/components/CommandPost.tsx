import { AllocationCard } from "@/features/portfolios/components/AllocationCard";
import { usePortfolioPositions } from "@/features/portfolios/hooks/usePortfolios";
import type { PortfolioResponse } from "@/shared/lib/api/generated/core-api";

import { useDashboardPeriod } from "../hooks/useDashboardPeriod";
import { DASHBOARD_PERIODS } from "../utils/dashboard-period";
import { AiSignalCard } from "./AiSignalCard";
import { BriefingPanel } from "./BriefingPanel";
import { DeferredSection } from "./DeferredSection";
import { FoldedWidgets } from "./FoldedWidgets";
import { LivePositionsWidget } from "./LivePositionsWidget";
import { MarketHeatmapWidget } from "./MarketHeatmapWidget";
import { PortfolioValueCard } from "./PortfolioValueCard";
import { RiskSummaryWidget } from "./RiskSummaryWidget";
import { TradeHistoryTable } from "./TradeHistoryTable";
import { TraderKpis } from "./TraderKpis";
import { WatchlistWidget } from "./WatchlistWidget";

/** L'instrument le plus lourd du portefeuille, lu par le signal IA ; rien sans position. */
function heaviestSymbol(
  positions: { symbol: string; quantity: string; lastPrice: string | null; averagePrice: string }[],
): string | null {
  const weighed = positions.map((position) => ({
    symbol: position.symbol,
    value: Number(position.quantity) * Number(position.lastPrice ?? position.averagePrice),
  }));
  return weighed.sort((first, second) => second.value - first.value)[0]?.symbol ?? null;
}

/** Le pouls tient dans sa case : trois tuiles par classe, le reste est sur Marchés (EXT-202). */
const PULSE_TILES_PER_CLASS = 3;

/**
 * Le Poste de commande du trader (EXT-202), sur une grille de 12 colonnes (les proportions de la
 * demande dès 1 536 px ; à 1 280 px, des cases plus larges pour que rien ne se serre) : quatre chiffres ; la
 * performance, la répartition et le pouls du marché ; la liste de suivi, les positions et le signal
 * IA ; le risque du portefeuille et les dernières transactions. Les deux dernières rangées sont lues
 * à l'approche (ADR-094). Ce qui compte maintenant reste à un clic, replié.
 */
export function CommandPost({ portfolio }: { portfolio: PortfolioResponse }) {
  const currency = portfolio.referenceCurrency;
  const { positions } = usePortfolioPositions(portfolio.id, "OPEN");
  // La période de la barre commune, si le serveur la calcule ; 6 mois ne l'est pas (ADR-098)
  const [period] = useDashboardPeriod();
  const apiPeriod = DASHBOARD_PERIODS.find((found) => found.code === period)?.api ?? null;
  return (
    <div className="flex flex-col gap-6">
      <TraderKpis portfolio={portfolio} />
      <div className="grid min-w-0 grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="min-w-0 xl:col-span-8 2xl:col-span-7">
          <PortfolioValueCard
            key={apiPeriod ?? "default"}
            portfolio={portfolio}
            initialPeriod={apiPeriod}
          />
        </div>
        <div className="min-w-0 xl:col-span-4 2xl:col-span-2">
          <AllocationCard portfolioId={portfolio.id} currency={currency} title="Répartition" />
        </div>
        <div className="min-w-0 xl:col-span-12 2xl:col-span-3">
          <MarketHeatmapWidget title="Pouls du marché" strongestPerClass={PULSE_TILES_PER_CLASS} />
        </div>
      </div>
      <DeferredSection>
        <div className="grid min-w-0 grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="min-w-0 xl:col-span-6 2xl:col-span-3">
            <WatchlistWidget title="Liste de suivi" />
          </div>
          <div className="min-w-0 xl:order-first xl:col-span-12 2xl:order-none 2xl:col-span-6">
            <LivePositionsWidget
              portfolioId={portfolio.id}
              currency={currency}
              title="Positions ouvertes"
            />
          </div>
          <div className="min-w-0 xl:col-span-6 2xl:col-span-3">
            <AiSignalCard symbol={positions === null ? null : heaviestSymbol(positions)} />
          </div>
        </div>
        <div className="grid min-w-0 grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="min-w-0 xl:col-span-5">
            <RiskSummaryWidget
              portfolioId={portfolio.id}
              currency={currency}
              title="Risque du portefeuille"
            />
          </div>
          <div className="min-w-0 xl:col-span-7">
            <TradeHistoryTable portfolioId={portfolio.id} currency={currency} />
          </div>
        </div>
        <FoldedWidgets label="Ce qui compte maintenant">
          <BriefingPanel portfolio={portfolio} />
        </FoldedWidgets>
      </DeferredSection>
    </div>
  );
}
