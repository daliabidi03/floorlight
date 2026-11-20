import type { ReferenceCurrency } from "@/shared/i18n/currencies";
import { Card } from "@/shared/ui/Card";
import { Tabs } from "@/shared/ui/Tabs";

import { LivePositionsWidget } from "./LivePositionsWidget";
import { TradeHistoryTable } from "./TradeHistoryTable";
import { WatchlistWidget } from "./WatchlistWidget";

/**
 * Le panneau « Activité » du Poste de commande (EXT-211) : positions ouvertes, liste de suivi et
 * derniers ordres, un onglet chacun. Seul l'onglet ouvert est monté : les deux autres sont lus à
 * leur ouverture (ADR-094). Les positions d'abord : c'est la question du trader.
 */
export function ActivityPanel({
  portfolioId,
  currency,
}: {
  portfolioId: string;
  currency: ReferenceCurrency;
}) {
  return (
    <Card
      title="Activité"
      description="Vos positions ouvertes, les instruments que vous suivez et vos derniers ordres, en direct."
    >
      <Tabs
        label="Activité du portefeuille"
        items={[
          {
            value: "positions",
            label: "Positions ouvertes",
            content: (
              <LivePositionsWidget
                portfolioId={portfolioId}
                currency={currency}
                title="Positions ouvertes"
                isInPanel
              />
            ),
          },
          {
            value: "suivi",
            label: "Liste de suivi",
            content: <WatchlistWidget title="Liste de suivi" isInPanel />,
          },
          {
            value: "ordres",
            label: "Derniers ordres",
            content: <TradeHistoryTable portfolioId={portfolioId} currency={currency} />,
          },
        ]}
      />
    </Card>
  );
}
