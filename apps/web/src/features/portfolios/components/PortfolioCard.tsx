import { Link } from "react-router";

import { formatAmount } from "@/shared/i18n/currencies";
import { formatDate } from "@/shared/i18n/format";
import type { PortfolioResponse } from "@/shared/lib/api/generated/core-api";
import { TermLabel } from "@/shared/ui/TermLabel";

import { ProfitLine } from "./ProfitLine";

/** Un portefeuille dans la liste : sa valeur totale, son gain depuis le début et ses liquidités. */
export function PortfolioCard({ portfolio }: { portfolio: PortfolioResponse }) {
  const currency = portfolio.referenceCurrency;
  return (
    <article className="flex h-full flex-col gap-3 rounded-card border border-border bg-surface-1 p-5">
      <header className="flex items-start justify-between gap-3">
        <h2 className="text-lg hyphens-auto">
          <Link
            to={`/portfolios/${portfolio.id}`}
            className="text-text underline-offset-4 hover:underline"
          >
            {portfolio.name}
          </Link>
        </h2>
        <span className="flex shrink-0 gap-2">
          {portfolio.kind === "COMPETITION" && (
            <span className="rounded-full border border-border px-2 py-0.5 text-xs text-text">
              Concours
            </span>
          )}
          <span className="rounded-full border border-border px-2 py-0.5 font-numeric text-xs text-text-muted">
            {currency}
          </span>
        </span>
      </header>
      <div>
        <p className="text-sm text-text-muted">
          <TermLabel label="Valeur totale" code="total-value" />
        </p>
        <p className="font-numeric text-xl text-text">
          {formatAmount(portfolio.totalValue, currency)}
        </p>
        <ProfitLine portfolio={portfolio} />
      </div>
      <dl className="mt-auto grid grid-cols-2 gap-2 text-sm">
        <div>
          <dt className="text-text-muted">
            <TermLabel label="Liquidités" code="available-cash" />
          </dt>
          <dd className="font-numeric">{formatAmount(portfolio.cash, currency)}</dd>
        </div>
        <div>
          <dt className="text-text-muted">
            <TermLabel label="Valeur investie" code="invested-value" />
          </dt>
          <dd className="font-numeric">{formatAmount(portfolio.investedValue, currency)}</dd>
        </div>
      </dl>
      <p className="text-xs text-text-muted">
        Ouvert le {formatDate(portfolio.createdAt)}
        {portfolio.resetAt !== null && ` · réinitialisé le ${formatDate(portfolio.resetAt)}`}
      </p>
    </article>
  );
}
