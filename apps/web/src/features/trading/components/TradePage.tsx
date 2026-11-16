import { useMemo, useState } from "react";
import { useSearchParams } from "react-router";

import { useInstrumentCatalogue } from "@/features/markets/hooks/useInstrumentCatalogue";
import { usePortfolioPositions, usePortfolios } from "@/features/portfolios/hooks/usePortfolios";
import { toProblem } from "@/shared/lib/api/problem";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { DataBadge } from "@/shared/ui/DataBadge";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { useOrders } from "../hooks/useOrders";
import { OrderBookCard } from "./OrderBookCard";
import { OrdersTable } from "./OrdersTable";
import { OrderTicket } from "./OrderTicket";
import { TradeChartPanel } from "./TradeChartPanel";

/**
 * Passer un ordre (TRD-01, TRD-02) : le ticket, son coût estimé par le modèle d'exécution, et les
 * ordres du portefeuille. Ouvert depuis une fiche actif : `?symbol=AIR` choisit l'instrument.
 */
export function TradePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { portfolios, isLoading, error, retry } = usePortfolios();
  const catalogue = useInstrumentCatalogue();
  const requestedPortfolio = searchParams.get("portfolioId");
  const portfolio =
    portfolios?.find((item) => item.id === requestedPortfolio) ?? portfolios?.[0] ?? null;
  const portfolioId = portfolio?.id ?? null;
  const { positions } = usePortfolioPositions(portfolioId);
  const orders = useOrders(portfolioId);
  const problem = error === null ? null : toProblem(error);
  const side = searchParams.get("side") === "SELL" ? "SELL" : "BUY";
  const requestedSymbol = searchParams.get("symbol") ?? "";
  const symbol = catalogue.instruments.some(
    (item) => item.symbol === requestedSymbol && item.isTradable,
  )
    ? requestedSymbol
    : "";

  const tradableSymbols = useMemo(
    () =>
      new Set(catalogue.instruments.filter((item) => item.isTradable).map((item) => item.symbol)),
    [catalogue.instruments],
  );
  // Un instrument choisi d'un clic dans la liste de suivi : le ticket repart dessus, avec ce
  // symbole tout de suite (l'adresse suit un instant après). Un instrument tapé dans le ticket ne
  // change rien ici : rien de ce qui est saisi ne se perd
  const [picked, setPicked] = useState<{ symbol: string; count: number } | null>(null);

  const isReady = portfolios !== null && portfolio !== null && !catalogue.isLoading;
  const header = (
    <PageHeader
      title="Passer un ordre"
      description="Le coût estimé s'affiche avant l'envoi."
      badges={<DataBadge kind="simulated-execution" />}
    />
  );

  return (
    <div className="flex flex-col gap-6">
      {!isReady && header}
      {/* Sans portefeuille, le message s'affiche seul : il n'attend pas le catalogue, et le
          squelette ne le repousse pas plus bas le temps que celui-ci arrive */}
      {(isLoading || (catalogue.isLoading && portfolios?.length !== 0)) && (
        <Skeleton className="h-96 w-full" />
      )}
      {problem !== null && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {portfolios !== null && portfolios.length === 0 && (
        <EmptyState
          image="monnaies-romaines"
          title="Ouvrez d'abord un portefeuille"
          description="Un ordre se passe toujours dans un portefeuille : c'est lui qui paie l'achat et reçoit la vente."
          action={<ButtonLink to="/portfolios">Ouvrir un portefeuille</ButtonLink>}
        />
      )}
      {isReady && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_23.75rem] lg:items-start">
          <div className="lg:col-start-1 lg:row-start-1">{header}</div>
          {/* Le ticket vient avant le graphique au clavier et sur un téléphone : c'est l'objet de
              la page. Sur grand écran, il monte à côté du titre : son bouton reste à l'écran */}
          <div className="lg:sticky lg:top-4 lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <OrderTicket
              key={`${portfolio.id}-${String(picked?.count ?? 0)}`}
              portfolios={portfolios}
              instruments={catalogue.instruments}
              positions={positions ?? []}
              defaults={{ portfolioId: portfolio.id, symbol: picked?.symbol ?? symbol, side }}
              onPortfolioChange={(next) => {
                setSearchParams((current) => {
                  current.set("portfolioId", next);
                  return current;
                });
              }}
              onSymbolChange={(next) => {
                setSearchParams(
                  (current) => {
                    current.set("symbol", next);
                    return current;
                  },
                  { replace: true },
                );
              }}
            />
          </div>
          <div className="flex min-w-0 flex-col gap-6 lg:col-start-1 lg:row-start-2">
            <TradeChartPanel
              symbol={symbol}
              tradableSymbols={tradableSymbols}
              onPick={(next) => {
                setSearchParams(
                  (current) => {
                    current.set("symbol", next);
                    return current;
                  },
                  { replace: true },
                );
                setPicked((current) => ({ symbol: next, count: (current?.count ?? 0) + 1 }));
              }}
            />
            {symbol !== "" && <OrderBookCard symbol={symbol} />}
          </div>
        </div>
      )}
      {isReady && (
        // Les ordres sur toute la largeur, hors de la grille : le ticket collant s'arrête avant eux,
        // et rien n'y est tronqué (critique du lot C)
        <div className="min-w-0">
          <Card
            title={`Ordres de « ${portfolio.name} »`}
            description="Les ordres en attente s'exécutent seuls quand le marché le permet ; vous êtes prévenu en direct."
          >
            {orders.isLoading && <Skeleton className="h-32 w-full" />}
            {orders.error !== null && (
              <ErrorState message={toProblem(orders.error).detail} onRetry={orders.retry} />
            )}
            {orders.orders !== null && <OrdersTable orders={orders.orders} />}
            <TakeawayLine>
              un ordre au marché s'exécute tout de suite au meilleur prix disponible ; un ordre à
              cours limité ne s'exécute jamais au-delà de sa limite.
            </TakeawayLine>
          </Card>
        </div>
      )}
    </div>
  );
}
