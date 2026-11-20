import { Link } from "react-router";

import type { LiveQuote } from "@/features/markets/api/quote-store";
import { LivePrice } from "@/features/markets/components/LivePrice";
import { QuoteSourceMark } from "@/features/markets/components/QuoteSourceMark";
import { SymbolLogo } from "@/features/markets/components/SymbolLogo";
import { useQuoteProviders, useTickSizes } from "@/features/markets/hooks/useInstrumentCatalogue";
import { useLiveQuotes } from "@/features/markets/hooks/useLiveQuotes";
import { useMarketFeedStatus } from "@/features/markets/hooks/useMarketFeedStatus";
import { ASSET_CLASS_LABELS } from "@/features/markets/utils/labels";
import { formatPrice } from "@/features/markets/utils/price-format";
import { usePortfolioPositions } from "@/features/portfolios/hooks/usePortfolios";
import { formatAmount, type ReferenceCurrency } from "@/shared/i18n/currencies";
import { formatPercent, formatPlainNumber } from "@/shared/i18n/format";
import type { PositionResponse } from "@/shared/lib/api/generated/core-api";
import type {
  AssetClass,
  DataSource,
  QuoteProvider,
} from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { classNames } from "@/shared/lib/class-names";
import { DataTable, type DataTableColumn } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";
import { trendOf } from "@/shared/lib/trend";
import { TrendIcon } from "@/shared/ui/TrendIcon";

import { positionsTakeaway, signedAmount } from "../utils/dashboard-text";
import { WidgetSurface } from "./WidgetSurface";

/** Ce qu'il faut pour dire la catégorie de chaque cours (règle d'or 19). */
interface QuoteOrigins {
  platformSource: DataSource | undefined;
  providers: Record<string, QuoteProvider | null>;
}

function columns(
  currency: ReferenceCurrency,
  quotes: Record<string, LiveQuote>,
  tickSizes: Record<string, string>,
  origins: QuoteOrigins,
): DataTableColumn<PositionResponse>[] {
  return [
    {
      key: "symbol",
      header: "Instrument",
      render: (row) => (
        <span className="flex items-center gap-2">
          <SymbolLogo symbol={row.symbol} size="row" />
          <span className="flex flex-col">
            <span className="font-numeric">{row.symbol}</span>
            <span className="text-xs text-text-muted">
              {ASSET_CLASS_LABELS[row.assetClass as AssetClass].singular} ·{" "}
              {formatPlainNumber(row.quantity, 8)}
            </span>
          </span>
        </span>
      ),
    },
    {
      key: "lastPrice",
      header: "Dernier cours",
      glossaryCode: "last-price",
      isNumeric: true,
      render: (row) => {
        const live = quotes[row.symbol];
        const tickSize = tickSizes[row.symbol];
        if (live !== undefined && tickSize !== undefined) {
          return (
            <span className="inline-flex items-center gap-1">
              <QuoteSourceMark
                source={live.quote.source}
                provider={origins.providers[row.symbol]}
                platformSource={origins.platformSource}
              />
              <LivePrice live={live} tickSize={tickSize} /> {row.currency}
            </span>
          );
        }
        // La devise est toujours écrite (critique de design du lot C)
        return row.lastPrice === null ? (
          <span className="text-text-muted">pas encore reçu</span>
        ) : tickSize === undefined ? (
          `${formatPlainNumber(row.lastPrice, 10)} ${row.currency}`
        ) : (
          `${formatPrice(row.lastPrice, tickSize)} ${row.currency}`
        );
      },
    },
    {
      key: "marketValue",
      header: "Valeur",
      isNumeric: true,
      render: (row) => (row.marketValue === null ? "—" : formatAmount(row.marketValue, currency)),
    },
    {
      key: "unrealizedPnl",
      header: "P&L latent",
      glossaryCode: "unrealized-pnl",
      isNumeric: true,
      render: (row) =>
        row.unrealizedPnl === null ? (
          "—"
        ) : (
          <span
            className={classNames(
              "flex flex-col items-end whitespace-nowrap",
              Number(row.unrealizedPnl) > 0 && "text-gain-text",
              Number(row.unrealizedPnl) < 0 && "text-loss-text",
            )}
          >
            <span className="inline-flex items-center gap-1">
              <TrendIcon trend={trendOf(Number(row.unrealizedPnl))} size={12} />
              {signedAmount(row.unrealizedPnl, currency)}
            </span>
            {row.unrealizedPnlRatio !== null && (
              <span className="text-xs">{formatPercent(row.unrealizedPnlRatio, 2)}</span>
            )}
          </span>
        ),
    },
  ];
}

/**
 * Positions en direct (UI-02, UI-04) : chaque dernier cours s'éclaire à son arrivée par WebSocket ;
 * valeur et P&L latent sont relus au serveur à chaque cours (useLiveValuation, sur l'écran). Au
 * Poste de commande, c'est un onglet du panneau « Activité » (EXT-211).
 */
export function LivePositionsWidget({
  portfolioId,
  currency,
  title,
  isInPanel = false,
}: {
  portfolioId: string;
  currency: ReferenceCurrency;
  title: string;
  isInPanel?: boolean;
}) {
  const { positions, isLoading, error, retry } = usePortfolioPositions(portfolioId, "OPEN");
  const { quotes } = useLiveQuotes(positions?.map((position) => position.symbol) ?? []);
  const tickSizes = useTickSizes();
  const providers = useQuoteProviders();
  const platformSource = useMarketFeedStatus().status?.source;
  const problem = error === null ? null : toProblem(error);
  const takeaway = positions === null ? null : positionsTakeaway(positions, currency);
  return (
    <WidgetSurface
      isInPanel={isInPanel}
      title={title}
      description="Vos positions ouvertes, au dernier cours reçu, avec leur gain ou perte non réalisé."
      actions={
        <Link
          to={`/portfolios/${portfolioId}`}
          className="text-sm font-medium text-accent-text underline"
        >
          Toutes les positions
        </Link>
      }
    >
      {isLoading && <Skeleton className="h-40 w-full" />}
      {problem !== null && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {positions !== null && (
        <>
          <DataTable
            caption="Positions ouvertes en direct"
            hasCardsOnPhone
            columns={columns(currency, quotes, tickSizes, { platformSource, providers })}
            rows={positions}
            getRowId={(row) => row.symbol}
            emptyState={
              <EmptyState
                title="Aucune position ouverte"
                isCompact
                description="Achetez un instrument depuis l'écran Trader : il apparaîtra ici, au dernier cours."
                action={
                  <Link
                    to={`/trade?portfolioId=${portfolioId}`}
                    className="font-medium text-accent-text underline"
                  >
                    Passer un ordre
                  </Link>
                }
              />
            }
          />
          {takeaway !== null && <TakeawayLine>{takeaway}</TakeawayLine>}
        </>
      )}
    </WidgetSurface>
  );
}
