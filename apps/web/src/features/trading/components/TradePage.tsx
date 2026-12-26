import { ArrowLeftRight } from "lucide-react";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router";

import { InstrumentBarQuote } from "@/features/markets/components/InstrumentBarQuote";
import { SessionStateBadge } from "@/features/markets/components/SessionStateBadge";
import { useInstrumentCatalogue } from "@/features/markets/hooks/useInstrumentCatalogue";
import { useMarketStatuses } from "@/features/markets/hooks/useMarketStatuses";
import { usePortfolioPositions, usePortfolios } from "@/features/portfolios/hooks/usePortfolios";
import { portfolioName } from "@/features/portfolios/utils/portfolio-label";
import { toProblem } from "@/shared/lib/api/problem";
import { useMediaQuery } from "@/shared/lib/use-media-query";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { DataBadge } from "@/shared/ui/DataBadge";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";
import { WorkspaceHeader } from "@/shared/ui/WorkspaceHeader";

import { closedWindowReason } from "../utils/trading-window";
import { useOrders } from "../hooks/useOrders";
import { OrderBookCard } from "./OrderBookCard";
import { OrdersPanel } from "./OrdersPanel";
import { OrderTicket } from "./OrderTicket";
import { TradeChartPanel } from "./TradeChartPanel";
import { TraderStartPanel } from "./TraderStartPanel";
import { WatchlistStrip } from "./WatchlistStrip";

/**
 * Terminal de trading (TRD-01, TRD-02), refondu en terminal (EXT-227) : l'en-tête dit l'exécution
 * simulée et l'état de la place de l'instrument ; la bande de suivi ; le
 * ticket (5 colonnes sur 12) à côté de l'analyse du marché (7) ; les ordres du portefeuille sur
 * toute la largeur. Ouvert depuis une fiche actif : `?symbol=AIR` choisit l'instrument.
 */
export function TradePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { portfolios, isLoading, error, retry } = usePortfolios();
  const catalogue = useInstrumentCatalogue();
  const { markets } = useMarketStatuses();
  const requestedPortfolio = searchParams.get("portfolioId");
  // Sans choix dans l'adresse, un portefeuille qui accepte des ordres avant un concours terminé
  const [openedAt] = useState(() => Date.now());
  const portfolio =
    portfolios?.find((item) => item.id === requestedPortfolio) ??
    portfolios?.find((item) => closedWindowReason(item, openedAt) === null) ??
    portfolios?.[0] ??
    null;
  const portfolioId = portfolio?.id ?? null;
  const { positions } = usePortfolioPositions(portfolioId);
  const orders = useOrders(portfolioId);
  const problem = error === null ? null : toProblem(error);
  const side = searchParams.get("side") === "SELL" ? "SELL" : "BUY";
  const requestedSymbol = searchParams.get("symbol") ?? "";
  const instrument = catalogue.instruments.find(
    (item) => item.symbol === requestedSymbol && item.isTradable,
  );
  const symbol = instrument === undefined ? "" : requestedSymbol;
  const market = markets.find((item) => item.code === instrument?.marketCode);

  const tradableSymbols = useMemo(
    () =>
      new Set(catalogue.instruments.filter((item) => item.isTradable).map((item) => item.symbol)),
    [catalogue.instruments],
  );
  // Un instrument choisi d'un clic dans la bande de suivi : le ticket repart dessus, avec ce
  // symbole tout de suite (l'adresse suit un instant après). Un instrument tapé dans le ticket ne
  // change rien ici : rien de ce qui est saisi ne se perd
  const [picked, setPicked] = useState<{ symbol: string; count: number } | null>(null);
  const [pricePick, setPricePick] = useState<{ price: string; count: number } | null>(null);
  const pick = (next: string) => {
    if (!tradableSymbols.has(next)) {
      return;
    }
    // Le cours cliqué est celui de l'instrument quitté : il ne suit pas le suivant
    setPricePick(null);
    setSearchParams(
      (current) => {
        current.set("symbol", next);
        return current;
      },
      { replace: true },
    );
    setPicked((current) => ({ symbol: next, count: (current?.count ?? 0) + 1 }));
  };

  // Sur deux colonnes, la tour se tient à côté du ticket, en tête de l'analyse
  const isWide = useMediaQuery("(min-width: 80rem)");
  const [towerSlot, setTowerSlot] = useState<HTMLDivElement | null>(null);

  const ordersPanel = portfolio !== null && (
    <OrdersPanel
      portfolioName={portfolioName(portfolio.name)}
      orders={orders.orders}
      isLoading={orders.isLoading}
      error={orders.error}
      onRetry={orders.retry}
    />
  );
  const isReady = portfolios !== null && portfolio !== null && !catalogue.isLoading;
  return (
    // Sous les ordres, la hauteur d'une notification : la dernière ligne (et ses boutons Modifier,
    // Annuler) remonte au-dessus de l'avis « Ordre modifié » qui s'affiche en bas à droite
    <div className="flex flex-col gap-6 pb-32 xl:[@media(max-height:800px)]:gap-4">
      <WorkspaceHeader
        trail={[{ label: "Salle de marché" }, { label: "Trader" }]}
        icon={<ArrowLeftRight size={30} />}
        title="Passer un ordre"
        description="Le coût estimé s'affiche avant l'envoi."
        badges={
          <>
            <DataBadge kind="simulated-execution" />
            {/* L'instrument choisi : son cours, sa variation et l'origine du cours (EXT-231) */}
            {instrument !== undefined && (
              <span className="inline-flex items-center gap-2 rounded-full border border-border px-2.5 py-0.5">
                <span className="font-numeric text-xs font-medium text-text">
                  {instrument.symbol}
                </span>
                <InstrumentBarQuote instrument={instrument} />
              </span>
            )}
            {market !== undefined && (
              <span className="inline-flex items-center gap-1.5 text-xs text-text-muted">
                {market.name}
                <SessionStateBadge state={market.sessionState} />
              </span>
            )}
          </>
        }
      />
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
          title="Ouvrez d'abord un portefeuille"
          description="Un ordre se passe toujours dans un portefeuille : c'est lui qui paie l'achat et reçoit la vente."
          action={<ButtonLink to="/portfolios">Ouvrir un portefeuille</ButtonLink>}
        />
      )}
      {isReady && (
        <>
          <WatchlistStrip
            instruments={catalogue.instruments}
            selectedSymbol={symbol}
            onPick={pick}
          />
          {/* Le ticket d'abord, au clavier et sur un téléphone : c'est l'objet de la page */}
          {/* Deux colonnes dès 1 280 px seulement : plus étroite, l'analyse du marché était écrasée
              (critique de design). Le ticket reste à l'écran pendant qu'on parcourt le graphique et
              le carnet : son bouton aussi */}
          {/* Le ticket et le graphique : l'objet principal du Trader (EXT-243, partie C) */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 xl:items-start" data-primary>
            <div className="min-w-0 xl:col-span-5 xl:[@media(min-height:900px)]:sticky xl:[@media(min-height:900px)]:top-4">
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
                pricePick={pricePick}
                towerSlot={towerSlot}
                onSymbolChange={(next) => {
                  setPricePick(null);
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
            <div className="flex min-w-0 flex-col gap-6 xl:col-span-7">
              {symbol === "" ? (
                // Sans instrument choisi : le portefeuille actif plutôt qu'un graphique vide (EXT-243, A.2 n° 5)
                // Les ordres le suivent, à côté du ticket : la colonne n'a plus de vide (ADR-115)
                <>
                  <TraderStartPanel
                    portfolio={portfolio}
                    positions={positions ?? []}
                    orders={orders.orders}
                    onPick={pick}
                  />
                  {ordersPanel}
                </>
              ) : (
                <>
                  {isWide && <div ref={setTowerSlot} className="empty:hidden" />}
                  <TradeChartPanel
                    symbol={symbol}
                    orders={orders.orders}
                    onPricePick={(price) => {
                      setPricePick((current) => ({ price, count: (current?.count ?? 0) + 1 }));
                    }}
                  />
                  <OrderBookCard symbol={symbol} />
                </>
              )}
            </div>
          </div>
          {symbol !== "" && ordersPanel}
        </>
      )}
    </div>
  );
}
