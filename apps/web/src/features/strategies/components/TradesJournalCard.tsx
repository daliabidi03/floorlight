import { SidePill } from "@/features/trading/components/SidePill";
import { countOf, formatDate, formatNumber, formatPlainNumber } from "@/shared/i18n/format";
import type {
  StrategyResultResponse,
  TradeReason,
  TradeResponse,
} from "@/shared/lib/api/generated/market-engine";
import { csvDecimal } from "@/shared/lib/csv";
import { Card } from "@/shared/ui/Card";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";

/** Pourquoi le backtest a passé l'ordre (moteur de backtest, `TradeReason`). */
const REASON_LABELS: Record<TradeReason, string> = {
  ENTRY: "signal d'entrée",
  EXIT: "signal de sortie",
  STOP_LOSS: "stop-loss",
  TAKE_PROFIT: "take-profit",
};

/**
 * Vingt ordres par page : le cadre défile sur une page, et le premier affichage ne rend pas des
 * centaines de lignes (Lighthouse : 240 → 320 ms de blocage avec toutes les lignes, ADR-103 D2).
 */
const JOURNAL_PAGE_SIZE = 20;

/** Un ordre du journal : sa place dans la liste du moteur sert d'identifiant (deux ordres le même jour). */
interface JournalRow {
  rank: number;
  trade: TradeResponse;
}

/**
 * Le journal des ordres de la stratégie détaillée (EXT-232), tels que le moteur de backtest les a
 * passés : la séance, le sens et son motif ; le montant, la quantité et le prix. Deux colonnes
 * resserrées, pour tenir dans la colonne de droite ; il défile dans son cadre. Le CSV garde chaque champ séparé,
 * frais compris.
 */
export function TradesJournalCard({
  strategy,
  currency,
  symbol,
}: {
  strategy: StrategyResultResponse;
  currency: string;
  symbol: string;
}) {
  const rows: JournalRow[] = strategy.trades.map((trade, rank) => ({ rank, trade }));
  return (
    <Card isPanel title="Journal des ordres" headingLevel={3}>
      <p className="mb-3 text-xs text-text-muted">
        {strategy.name} · {countOf(rows.length, "ordre", "ordres")} · montants en {currency}
      </p>
      <DataTable<JournalRow>
        caption={`Journal des ordres : ${strategy.name}`}
        rows={rows}
        getRowId={(row) => String(row.rank)}
        pageSize={JOURNAL_PAGE_SIZE}
        isDense
        csvFileName={`backtest-${symbol}-${strategy.key}-ordres.csv`}
        emptyState={
          <EmptyState
            title="Aucun ordre"
            description="Cette stratégie n'a passé aucun ordre sur la période."
          />
        }
        columns={[
          {
            key: "day",
            header: "Séance",
            render: (row) => (
              // Deux lignes par ordre, plus trois (critique du 23/11/2026) : la séance et le sens,
              // puis le motif ; huit ordres tiennent dans le cadre
              <span className="flex flex-col items-start gap-0.5">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-numeric">{formatDate(row.trade.day)}</span>
                  <SidePill side={row.trade.side} />
                </span>
                <span className="text-xs text-text-muted">{REASON_LABELS[row.trade.reason]}</span>
              </span>
            ),
            sortValue: (row) => `${row.trade.day}-${String(row.rank).padStart(6, "0")}`,
            csvValue: (row) => row.trade.day,
          },
          {
            key: "notional",
            header: "Montant",
            isNumeric: true,
            render: (row) => (
              <span className="flex flex-col items-end gap-0.5">
                {formatNumber(Number(row.trade.notional), 2)}
                <span className="text-xs whitespace-nowrap text-text-muted">
                  {formatPlainNumber(row.trade.quantity)} ×{" "}
                  {formatNumber(Number(row.trade.price), 2)}
                </span>
              </span>
            ),
            sortValue: (row) => Number(row.trade.notional),
            csvValue: (row) => csvDecimal(row.trade.notional),
          },
        ]}
        csvOnlyColumns={[
          { header: "Sens", value: (row) => row.trade.side },
          { header: "Motif", value: (row) => REASON_LABELS[row.trade.reason] },
          { header: "Quantité", value: (row) => csvDecimal(row.trade.quantity) },
          { header: `Prix (${currency})`, value: (row) => csvDecimal(row.trade.price) },
          { header: `Commission (${currency})`, value: (row) => csvDecimal(row.trade.commission) },
          { header: `Fourchette (${currency})`, value: (row) => csvDecimal(row.trade.spreadCost) },
          { header: `Impact (${currency})`, value: (row) => csvDecimal(row.trade.impactCost) },
        ]}
      />
    </Card>
  );
}
