import { useState } from "react";
import { Link } from "react-router";
import { Button } from "@/shared/ui/Button";
import { DataBadge } from "@/shared/ui/DataBadge";
import { WeekCurve } from "@/features/markets/components/WeekCurve";
import { InstrumentLogo } from "@/features/markets/components/InstrumentLogo";
import {
  useFeaturedInstruments,
  useInstrumentCatalogue,
} from "@/features/markets/hooks/useInstrumentCatalogue";
import { ASSET_CLASS_LABELS, DATA_KIND_OF_SOURCE } from "@/features/markets/utils/labels";
import { formatPrice } from "@/features/markets/utils/price-format";
import { formatAmount, type ReferenceCurrency } from "@/shared/i18n/currencies";
import {
  formatDateTime,
  formatPercent,
  formatPlainNumber,
  formatRate,
  formatTime,
} from "@/shared/i18n/format";
import type { PositionResponse } from "@/shared/lib/api/generated/core-api";
import type {
  AssetClass,
  DataSource,
  InstrumentSummary,
} from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { classNames } from "@/shared/lib/class-names";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { Card } from "@/shared/ui/Card";
import { DataTable, type DataTableColumn } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { FilterPills } from "@/shared/ui/FilterPills";
import { Skeleton } from "@/shared/ui/Skeleton";
import { Tabs } from "@/shared/ui/Tabs";

import { ProtectionModal } from "@/features/trading/components/ProtectionModal";
import { ProtectionSummary } from "@/features/trading/components/ProtectionSummary";
import { useProtections } from "@/features/trading/hooks/useProtections";
import type {
  PositionDebriefResponse,
  ProtectionResponse,
} from "@/shared/lib/api/generated/core-api";

import { usePortfolioDebrief } from "../hooks/usePortfolioDebrief";
import { usePortfolioPositions } from "../hooks/usePortfolios";
import { debriefKey } from "../utils/debrief";
import { positionWeightOf } from "../utils/position-weight";
import { formatHoldingDuration } from "../utils/holding";
import { PositionDebriefButton } from "./PositionDebriefButton";
import { TrendIcon } from "@/shared/ui/TrendIcon";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";

/** Un prix aux décimales du pas de l'instrument (« 191,60 »). */
function priceText(price: string, tickSize: string | undefined): string {
  return tickSize === undefined ? formatPlainNumber(price, 10) : formatPrice(price, tickSize);
}

/** Montant signé et coloré, avec son signe écrit : la couleur n'est jamais le seul signal. */
function SignedAmount({ amount, currency }: { amount: string; currency: ReferenceCurrency }) {
  const value = Number(amount);
  return (
    <span
      className={classNames(
        "whitespace-nowrap",
        value > 0 && "text-gain-text",
        value < 0 && "text-loss-text",
      )}
    >
      {value > 0 ? "+" : ""}
      {formatAmount(amount, currency)}
    </span>
  );
}

/** Le dernier cours sous le symbole, dans le résumé : une colonne de moins, rien de coupé. */
function SummaryPrice({
  position,
  instrument,
}: {
  position: PositionResponse;
  instrument: InstrumentSummary | undefined;
}) {
  if (position.lastPrice === null) {
    return <span className="text-xs text-text-muted">cours pas encore reçu</span>;
  }
  return (
    <span className="flex items-center gap-1 text-xs whitespace-nowrap text-text-muted">
      <span className="sr-only">dernier cours </span>
      <span className="font-numeric">
        {priceText(position.lastPrice, instrument?.tickSize)} {position.currency}
      </span>
      {position.lastPriceSource !== null && position.lastPriceSource !== "REAL_DELAYED" && (
        <DataBadge kind={DATA_KIND_OF_SOURCE[position.lastPriceSource as DataSource]} />
      )}
    </span>
  );
}

function instrumentCell(
  position: PositionResponse,
  instrument: InstrumentSummary | undefined,
  showsPrice: boolean,
) {
  return (
    <span className="flex items-center gap-2">
      <InstrumentLogo
        logoUrl={instrument?.logoUrl}
        name={instrument?.name ?? position.symbol}
        symbol={position.symbol}
        size="row"
      />
      <span className="flex flex-col">
        <span className="font-numeric">{position.symbol}</span>
        {showsPrice ? (
          <SummaryPrice position={position} instrument={instrument} />
        ) : (
          <span className="text-xs text-text-muted">
            {ASSET_CLASS_LABELS[position.assetClass as AssetClass].singular}
          </span>
        )}
      </span>
    </span>
  );
}

/** Les classes d'actifs des positions, chacune une fois, dans l'ordre de la liste. */
function classesOf(positions: readonly PositionResponse[]): string[] {
  return [...new Set(positions.map((position) => position.assetClass))];
}

/** Passer un ordre depuis une position : seulement pour un compte qui peut trader. */
const TRADE_PERMISSION = "order:place";
const SUMMARY_COLUMNS = new Set(["symbol", "marketValue", "unrealizedPnl", "weight"]);

function openColumns(
  portfolioId: string,
  currency: ReferenceCurrency,
  timezone: string,
  instruments: ReadonlyMap<string, InstrumentSummary>,
  protections: Record<string, ProtectionResponse>,
  canTrade: boolean,
  totalValue: string | null,
  isShort: boolean,
): DataTableColumn<PositionResponse>[] {
  // Le poids de chaque position (F-PRF-04), quand la valeur totale du portefeuille est connue
  const weightColumn: DataTableColumn<PositionResponse>[] =
    totalValue === null
      ? []
      : [
          {
            key: "weight",
            header: "Poids",
            glossaryCode: "position-weight",
            isNumeric: true,
            render: (row) => {
              const weight = positionWeightOf(row.marketValue, totalValue);
              return weight === null ? "—" : formatRate(weight, 1);
            },
            sortValue: (row) => positionWeightOf(row.marketValue, totalValue) ?? 0,
          },
        ];
  return [
    {
      key: "symbol",
      header: "Instrument",
      render: (row) => instrumentCell(row, instruments.get(row.symbol), isShort),
      sortValue: (row) => row.symbol,
    },
    {
      key: "marketValue",
      header: "Valeur actuelle",
      isNumeric: true,
      render: (row) => (
        <span className="flex flex-col items-end gap-1">
          {row.marketValue === null ? "—" : formatAmount(row.marketValue, currency)}
          <span className="text-xs whitespace-nowrap text-text-muted">
            investi {formatAmount(row.costBasis, currency)}
          </span>
        </span>
      ),
      sortValue: (row) => Number(row.marketValue ?? row.costBasis),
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
          <span className="flex flex-col items-end">
            <SignedAmount amount={row.unrealizedPnl} currency={currency} />
            {row.unrealizedPnlRatio !== null && (
              // Le rendement fléché (références de design, EXT-68) : le sens se lit sans la couleur
              <span className="inline-flex items-center gap-1 text-xs text-text-muted">
                {Number(row.unrealizedPnlRatio) !== 0 && (
                  <TrendIcon trend={Number(row.unrealizedPnlRatio) > 0 ? "up" : "down"} size={12} />
                )}
                {formatPercent(row.unrealizedPnlRatio, 2)}
              </span>
            )}
          </span>
        ),
      sortValue: (row) => Number(row.unrealizedPnl ?? 0),
    },
    ...weightColumn,
    {
      // Le prix moyen sous la quantité, l'investi sous la valeur : le tableau tient dans la largeur
      // d'un écran de 1 440 px avec la mini-courbe et « Acheter » (EXT-68)
      key: "quantity",
      header: "Quantité",
      isNumeric: true,
      render: (row) => (
        <span className="flex flex-col items-end gap-1">
          {formatPlainNumber(row.quantity, 8)}
          <span className="text-xs whitespace-nowrap text-text-muted">
            <span className="sr-only">prix moyen </span>à{" "}
            {priceText(row.averagePrice, instruments.get(row.symbol)?.tickSize)} {row.currency}
          </span>
        </span>
      ),
      sortValue: (row) => Number(row.quantity),
    },
    {
      key: "lastPrice",
      header: "Dernier cours",
      glossaryCode: "last-price",
      isNumeric: true,
      render: (row) =>
        row.lastPrice === null ? (
          <span className="text-text-muted">pas encore reçu</span>
        ) : (
          <span className="flex flex-col items-end gap-1">
            <span className="whitespace-nowrap">
              {priceText(row.lastPrice, instruments.get(row.symbol)?.tickSize)} {row.currency}
            </span>
            <span className="flex items-center gap-1 text-xs text-text-muted">
              {row.lastPriceAt !== null && formatTime(new Date(row.lastPriceAt), timezone)}
              {row.lastPriceSource !== null && row.lastPriceSource !== "REAL_DELAYED" && (
                <DataBadge kind={DATA_KIND_OF_SOURCE[row.lastPriceSource as DataSource]} />
              )}
            </span>
          </span>
        ),
    },
    {
      key: "week",
      header: "7 jours",
      render: (row) => <WeekCurve symbol={row.symbol} width={64} height={28} />,
    },
    {
      key: "protection",
      header: "Protection",
      glossaryCode: "stop-loss",
      render: (row) => (
        <span className="flex flex-col items-start gap-2">
          <ProtectionSummary
            protection={protections[row.symbol]}
            tickSize={instruments.get(row.symbol)?.tickSize ?? "0.01"}
          />
          <ProtectionModal
            portfolioId={portfolioId}
            symbol={row.symbol}
            currency={row.currency}
            protection={protections[row.symbol]}
          />
        </span>
      ),
    },
    ...(canTrade
      ? [
          {
            key: "buy",
            header: "Ordre",
            render: (row: PositionResponse) => (
              <Link
                to={`/trade?portfolioId=${portfolioId}&symbol=${encodeURIComponent(row.symbol)}`}
                className="inline-flex min-h-9 items-center rounded-full bg-accent px-4 text-sm font-medium text-accent-contrast hover:opacity-90"
              >
                Acheter
                <span className="sr-only"> {row.symbol}</span>
              </Link>
            ),
          },
        ]
      : []),
  ];
}

function closedColumns(
  currency: ReferenceCurrency,
  timezone: string,
  instruments: ReadonlyMap<string, InstrumentSummary>,
  debriefs: Record<string, PositionDebriefResponse>,
): DataTableColumn<PositionResponse>[] {
  return [
    {
      key: "symbol",
      header: "Instrument",
      render: (row) => instrumentCell(row, instruments.get(row.symbol), false),
      sortValue: (row) => row.symbol,
    },
    {
      key: "dates",
      header: "Ouverte → fermée",
      render: (row) => (
        <span className="flex flex-col font-numeric text-sm whitespace-nowrap">
          <span>{formatDateTime(row.openedAt, timezone)}</span>
          <span className="text-text-muted">
            {row.closedAt === null ? "" : formatDateTime(row.closedAt, timezone)}
          </span>
        </span>
      ),
      sortValue: (row) => row.closedAt ?? "",
    },
    {
      key: "holding",
      header: "Détention",
      render: (row) =>
        row.closedAt === null ? "—" : formatHoldingDuration(row.openedAt, row.closedAt),
      sortValue: (row) =>
        row.closedAt === null ? 0 : Date.parse(row.closedAt) - Date.parse(row.openedAt),
    },
    {
      key: "closedQuantity",
      header: "Quantité",
      isNumeric: true,
      render: (row) =>
        formatPlainNumber(row.closeReason === "RESET" ? row.quantity : row.closedQuantity, 8),
    },
    {
      key: "entryExit",
      header: "Prix d'entrée → de sortie",
      isNumeric: true,
      render: (row) => (
        <span className="sm:whitespace-nowrap">
          {priceText(row.averagePrice, instruments.get(row.symbol)?.tickSize)} →{" "}
          {row.averageExitPrice === null
            ? "retirée"
            : priceText(row.averageExitPrice, instruments.get(row.symbol)?.tickSize)}{" "}
          {row.currency}
        </span>
      ),
    },
    {
      key: "realizedPnl",
      header: "P&L réalisé",
      glossaryCode: "realized-pnl",
      isNumeric: true,
      render: (row) => <SignedAmount amount={row.realizedPnl} currency={currency} />,
      sortValue: (row) => Number(row.realizedPnl),
    },
    {
      key: "closeReason",
      header: "Fermée par",
      render: (row) => (row.closeReason === "RESET" ? "Réinitialisation" : "Vente"),
    },
    {
      key: "debrief",
      header: "Débriefing",
      render: (row) => {
        const debrief = debriefs[debriefKey(row.symbol, row.openedAt)];
        return debrief === undefined ? null : <PositionDebriefButton position={debrief} />;
      },
    },
  ];
}

/**
 * Positions du portefeuille (UI-04) : ouvertes, au dernier cours, avec leur P&L latent ; fermées,
 * avec leurs dates, prix d'entrée et de sortie, P&L réalisé et durée de détention.
 */
export function PositionsCard({
  portfolioId,
  currency,
  totalValue = null,
  isSummary = false,
}: {
  portfolioId: string;
  currency: ReferenceCurrency;
  /** La valeur totale du portefeuille : le tableau dit alors le poids de chaque position (EXT-228). */
  totalValue?: string | null;
  isSummary?: boolean;
}) {
  const [assetClass, setAssetClass] = useState<string | null>(null);
  const [showsAllColumns, setShowsAllColumns] = useState(false);
  const { hasPermission } = useCurrentUser();
  const open = usePortfolioPositions(portfolioId, "OPEN");
  const closed = usePortfolioPositions(portfolioId, "CLOSED");
  const { debrief } = usePortfolioDebrief(portfolioId);
  const debriefs = Object.fromEntries(
    (debrief?.positions ?? []).map((position) => [
      debriefKey(position.symbol, position.openedAt),
      position,
    ]),
  );
  const timezone = usePreferencesStore((state) => state.timezone);
  const featured = useFeaturedInstruments();
  const instruments = new Map(
    featured.instruments.map((instrument) => [instrument.symbol, instrument]),
  );
  // Le bandeau du terminal lit déjà ces instruments, avec leur logo et leur pas de cotation.
  const needsCatalogue =
    !featured.isLoading &&
    [...(open.positions ?? []), ...(closed.positions ?? [])].some(
      (position) => !instruments.has(position.symbol),
    );
  const catalogue = useInstrumentCatalogue(needsCatalogue);
  for (const instrument of catalogue.instruments) {
    instruments.set(instrument.symbol, instrument);
  }
  const { protections } = useProtections(portfolioId);
  const protectionBySymbol = Object.fromEntries(
    (protections ?? []).map((protection) => [protection.symbol, protection]),
  );
  const problem = open.error ?? closed.error;
  const positionColumns = openColumns(
    portfolioId,
    currency,
    timezone,
    instruments,
    protectionBySymbol,
    hasPermission(TRADE_PERMISSION),
    totalValue,
    isSummary && !showsAllColumns,
  );

  return (
    <Card
      title="Positions"
      description="Ce que contient le portefeuille, mis à jour à chaque nouveau cours."
      actions={
        <>
          {isSummary && (open.positions?.length ?? 0) > 0 && (
            <Button
              variant="ghost"
              size="sm"
              aria-pressed={showsAllColumns}
              onClick={() => {
                setShowsAllColumns(!showsAllColumns);
              }}
            >
              Toutes les colonnes
            </Button>
          )}
          <ButtonLink to={`/trade?portfolioId=${portfolioId}`} variant="secondary" size="sm">
            Passer un ordre
          </ButtonLink>
        </>
      }
    >
      {(open.isLoading || closed.isLoading) && <Skeleton className="h-40 w-full" />}
      {problem !== null && <ErrorState message={toProblem(problem).detail} onRetry={open.retry} />}
      {open.positions !== null && closed.positions !== null && (
        <Tabs
          label="Positions ouvertes ou fermées"
          items={[
            {
              value: "open",
              label: `Ouvertes (${String(open.positions.length)})`,
              content: (
                <div className="flex flex-col gap-3">
                  {/* Filtre par classe d'actifs (EXT-228) : seulement les classes détenues */}
                  {classesOf(open.positions).length > 1 && (
                    <FilterPills
                      label="Classe d'actifs des positions"
                      value={assetClass}
                      allOption={{ label: "Toutes", count: open.positions.length }}
                      options={classesOf(open.positions).map((key) => ({
                        value: key,
                        label: ASSET_CLASS_LABELS[key as AssetClass].plural,
                        count: open.positions?.filter((row) => row.assetClass === key).length ?? 0,
                      }))}
                      onChange={setAssetClass}
                    />
                  )}
                  <DataTable
                    caption="Positions ouvertes"
                    hasCardsOnPhone
                    isDense={isSummary}
                    columns={
                      isSummary && !showsAllColumns
                        ? positionColumns.filter((column) => SUMMARY_COLUMNS.has(column.key))
                        : positionColumns
                    }
                    rows={open.positions.filter(
                      (row) => assetClass === null || row.assetClass === assetClass,
                    )}
                    getRowId={(row) => row.symbol}
                    emptyState={
                      <EmptyState
                        title="Aucune position ouverte"
                        description="Achetez un instrument depuis l'écran Trader : il apparaîtra ici, au dernier cours."
                      />
                    }
                  />
                </div>
              ),
            },
            {
              value: "closed",
              label: `Fermées (${String(closed.positions.length)})`,
              content: (
                <DataTable
                  caption="Positions fermées"
                  hasCardsOnPhone
                  columns={closedColumns(currency, timezone, instruments, debriefs)}
                  rows={closed.positions}
                  getRowId={(row) => `${row.symbol}-${row.openedAt}`}
                  emptyState={
                    <EmptyState
                      title="Aucune position fermée"
                      description="Une position se ferme quand vous en vendez toute la quantité : son résultat apparaît alors ici."
                    />
                  }
                />
              ),
            },
          ]}
        />
      )}
    </Card>
  );
}
