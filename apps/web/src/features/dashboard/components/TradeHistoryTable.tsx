import { Search } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import { usePortfolioJournal } from "@/features/portfolios/hooks/usePortfolios";
import { formatAmount, formatSignedAmount, type ReferenceCurrency } from "@/shared/i18n/currencies";
import { formatDateTime, formatPlainNumber } from "@/shared/i18n/format";
import type { PortfolioTransactionResponse } from "@/shared/lib/api/generated/core-api";
import { classNames } from "@/shared/lib/class-names";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { ChangeValue } from "@/shared/ui/ChangeValue";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

/** Les derniers ordres exécutés : le reste est sur la page Historique. */
const SHOWN_TRADES = 8;

const SIDES: Record<string, { label: string; className: string }> = {
  BUY: { label: "Achat", className: "border-gain/50 text-gain-text" },
  SELL: { label: "Vente", className: "border-loss/50 text-loss-text" },
};

/** Les achats et les ventes du journal, du plus récent au plus ancien. */
function tradesOf(lines: PortfolioTransactionResponse[], query: string) {
  const wanted = query.trim().toUpperCase();
  return lines
    .filter((line) => line.kind === "BUY" || line.kind === "SELL")
    .filter((line) => wanted === "" || (line.symbol ?? "").toUpperCase().includes(wanted))
    .sort((left, right) => right.occurredAt.localeCompare(left.occurredAt))
    .slice(0, SHOWN_TRADES);
}

/**
 * L'historique du tableau de bord (EXT-89) : les derniers achats et ventes du portefeuille, avec une
 * recherche par symbole ; chiffres alignés à droite en police mono, Achat et Vente en petites
 * pilules, résultat réalisé d'une vente coloré (F-TRD-09, gardé depuis V83). Lu dans le journal.
 */
export function TradeHistoryTable({
  portfolioId,
  currency,
}: {
  portfolioId: string;
  currency: ReferenceCurrency;
}) {
  const [query, setQuery] = useState("");
  const timezone = usePreferencesStore((state) => state.timezone);
  const { lines, error, retry } = usePortfolioJournal(portfolioId);
  const trades = lines === null ? [] : tradesOf(lines, query);

  return (
    <section
      aria-labelledby="historique-ordres"
      className="flex min-w-0 flex-col gap-4 rounded-card border border-border bg-surface-1 p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="historique-ordres" className="font-sans text-sm font-normal text-text-muted">
          Derniers ordres
        </h2>
        <div className="flex items-center gap-3">
          <label className="relative block">
            <span className="sr-only">Chercher un symbole</span>
            <Search
              size={14}
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-muted"
            />
            <input
              type="search"
              value={query}
              maxLength={20}
              placeholder="Symbole"
              onChange={(event) => {
                setQuery(event.target.value);
              }}
              className="min-h-10 w-36 rounded-full border border-border bg-bg pr-3 pl-8 text-sm text-text placeholder:text-text-muted"
            />
          </label>
          <Link
            to="/transactions"
            className="text-sm text-accent-text underline underline-offset-4"
          >
            Tout l'historique
          </Link>
        </div>
      </div>
      {error !== null && lines === null && (
        <ErrorState message={toProblem(error).detail} onRetry={retry} />
      )}
      {lines === null && error === null && <Skeleton className="h-64 w-full" />}
      {lines !== null && trades.length === 0 && (
        <p className="py-6 text-sm text-text-muted">
          {query.trim() === ""
            ? "Aucun ordre exécuté pour l'instant."
            : "Aucun ordre sur ce symbole."}
        </p>
      )}
      {trades.length > 0 && (
        <div className="-mx-6 overflow-x-auto px-6 sm:overflow-x-auto">
          <table className="w-full text-sm sm:min-w-[40rem]">
            <caption className="sr-only">Derniers ordres exécutés du portefeuille</caption>
            <thead>
              <tr className="border-b border-border text-left text-xs text-text-muted">
                <th scope="col" className="hidden py-2 pr-4 font-normal sm:table-cell">
                  Date
                </th>
                <th scope="col" className="py-2 pr-4 font-normal">
                  Instrument
                </th>
                <th scope="col" className="py-2 pr-4 font-normal">
                  Sens
                </th>
                <th scope="col" className="hidden py-2 pr-4 text-right font-normal sm:table-cell">
                  Quantité
                </th>
                <th scope="col" className="hidden py-2 pr-4 text-right font-normal md:table-cell">
                  Montant
                </th>
                <th scope="col" className="py-2 text-right font-normal">
                  Résultat
                </th>
              </tr>
            </thead>
            <tbody>
              {trades.map((trade) => {
                const side = SIDES[trade.kind];
                // Un serveur d'avant V83 n'envoie pas le champ : un tiret, jamais « NaN »
                const result =
                  typeof trade.realizedPnl === "string" ? Number(trade.realizedPnl) : null;
                return (
                  <tr key={trade.id} className="border-b border-border last:border-b-0">
                    <td className="hidden py-3 pr-4 font-numeric text-text-muted sm:table-cell">
                      {formatDateTime(trade.occurredAt, timezone)}
                    </td>
                    <td className="py-3 pr-4">
                      {/* Sur un téléphone, la date passe sous l'instrument : deux niveaux */}
                      <span className="block font-numeric text-xs text-text-muted sm:hidden">
                        {formatDateTime(trade.occurredAt, timezone)}
                      </span>
                      {trade.symbol === null ? (
                        "—"
                      ) : (
                        <Link
                          to={`/markets/${trade.symbol}`}
                          className="font-numeric text-text hover:underline"
                        >
                          {trade.symbol}
                        </Link>
                      )}
                    </td>
                    <td className="py-3 pr-4">
                      {side !== undefined && (
                        <span
                          className={classNames(
                            "inline-flex rounded-full border px-2.5 py-0.5 text-xs",
                            side.className,
                          )}
                        >
                          {side.label}
                        </span>
                      )}
                    </td>
                    <td className="hidden py-3 pr-4 text-right font-numeric sm:table-cell">
                      {trade.quantity === null ? "—" : formatPlainNumber(trade.quantity)}
                    </td>
                    <td className="hidden py-3 pr-4 text-right font-numeric md:table-cell">
                      {formatAmount(trade.amount, currency)}
                    </td>
                    <td className="py-3 text-right">
                      {result === null ? (
                        <span className="font-numeric text-text-muted">—</span>
                      ) : (
                        <ChangeValue
                          ratio={result}
                          direction={result}
                          text={formatSignedAmount(result, currency)}
                        />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
