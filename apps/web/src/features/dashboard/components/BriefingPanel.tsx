import { useEconomicCalendar } from "@/features/markets/hooks/useEconomicCalendar";
import { useLiveQuotes } from "@/features/markets/hooks/useLiveQuotes";
import { usePortfolioPositions } from "@/features/portfolios/hooks/usePortfolios";
import { usePortfolioRecommendation } from "@/features/portfolios/hooks/usePortfolioRecommendation";
import { usePortfolioRiskLight } from "@/features/portfolios/hooks/usePortfolioRiskLight";
import { useRiskAlerts } from "@/features/portfolios/hooks/useRiskAlerts";
import type { PortfolioResponse } from "@/shared/lib/api/generated/core-api";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { useNow } from "@/shared/lib/use-now";
import { InfoBubble } from "@/shared/ui/InfoBubble";

import { useSinceLastVisit } from "../hooks/useSinceLastVisit";
import { briefingItems } from "../utils/briefing";
import { BriefingList } from "./BriefingList";

const ONE_MINUTE_MS = 60_000;

/**
 * « Ce qui compte maintenant » (UI-02, ADR-036) : ce qui a changé depuis la dernière visite, les
 * alertes, la position qui bouge le plus, la prochaine échéance, une proposition disponible. Chaque
 * ligne mène au geste à faire ; aucun chiffre n'est calculé ici sans venir de l'API.
 */
export function BriefingPanel({ portfolio }: { portfolio: PortfolioResponse }) {
  const sinceVisit = useSinceLastVisit(portfolio.id);
  const { alerts } = useRiskAlerts(portfolio.id);
  const { positions } = usePortfolioPositions(portfolio.id, "OPEN");
  const { quotes } = useLiveQuotes(positions?.map((position) => position.symbol) ?? []);
  const { events } = useEconomicCalendar();
  const { recommendation } = usePortfolioRecommendation(portfolio.id);
  const { riskLight } = usePortfolioRiskLight(portfolio.id);
  const timezone = usePreferencesStore((state) => state.timezone);
  const now = useNow(ONE_MINUTE_MS);
  const items = briefingItems({
    portfolioId: portfolio.id,
    alerts,
    sinceVisit,
    positions,
    quotes,
    events,
    recommendationAt: recommendation?.computedAt ?? null,
    riskLight,
    now,
    timezone,
  });
  return (
    <section
      aria-labelledby="ce-qui-compte"
      className="glass-pane flex min-h-64 flex-col gap-4 p-6 md:p-8"
    >
      <h2 id="ce-qui-compte" className="flex items-center gap-1 text-lg">
        Ce qui compte maintenant
        <InfoBubble code="dashboard-briefing" label="Ce qui compte maintenant" />
      </h2>
      {items.length === 0 ? (
        <p className="text-sm text-text-muted">
          Rien à signaler : aucune alerte, aucune position qui bouge, aucune échéance proche.
        </p>
      ) : (
        <BriefingList items={items} />
      )}
    </section>
  );
}
