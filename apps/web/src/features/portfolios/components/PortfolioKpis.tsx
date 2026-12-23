import type { ReactNode } from "react";

import { formatAmount } from "@/shared/i18n/currencies";
import { formatPercent, formatRate } from "@/shared/i18n/format";
import type { PortfolioResponse } from "@/shared/lib/api/generated/core-api";
import { classNames } from "@/shared/lib/class-names";
import type { GlossaryCode } from "@/shared/lib/glossary";
import { trendOf } from "@/shared/lib/trend";
import { TermLabel } from "@/shared/ui/TermLabel";
import { TrendIcon } from "@/shared/ui/TrendIcon";

import { cashShare, profitRatio } from "../utils/performance";

const TONE_TEXT = { up: "text-gain-text", down: "text-loss-text", flat: "text-text" } as const;

function Figure({
  label,
  code,
  value,
  context,
}: {
  label: string;
  code: GlossaryCode;
  value: ReactNode;
  context: string;
}) {
  return (
    <div className="flex min-w-0 flex-col justify-center gap-0.5 px-3 py-2">
      <dt className="text-xs whitespace-nowrap text-text-muted">
        <TermLabel label={label} code={code} />
      </dt>
      <dd className="flex min-w-0 flex-wrap items-baseline gap-x-2">
        <span className="font-numeric text-base leading-tight text-text sm:text-lg">{value}</span>
        <span className="text-xs text-text-muted">{context}</span>
      </dd>
    </div>
  );
}

/**
 * Les quatre chiffres d'un portefeuille (EXT-228), tous dans sa devise : valeur totale, gain depuis
 * le début, valeur investie (et capital de départ), liquidités (et leur part). Une bande comme celle
 * de l'Historique (EXT-243, A.2 n° 2) : les positions viennent juste dessous. Rien n'est appelé : la
 * liste des portefeuilles les donne déjà.
 */
export function PortfolioKpis({ portfolio }: { portfolio: PortfolioResponse }) {
  const currency = portfolio.referenceCurrency;
  const profit = Number(portfolio.profitSinceStart);
  const trend = trendOf(profit);
  return (
    <section
      aria-label="Indicateurs du portefeuille"
      className="rounded-card border border-border bg-surface-1"
    >
      <dl className="grid grid-cols-2 divide-border xl:grid-cols-4 xl:divide-x">
        <Figure
          label="Valeur totale"
          code="total-value"
          value={formatAmount(portfolio.totalValue, currency)}
          context={
            portfolio.isValuationComplete
              ? `${String(portfolio.openPositionCount)} position${portfolio.openPositionCount > 1 ? "s" : ""} ouverte${portfolio.openPositionCount > 1 ? "s" : ""}`
              : "Valeur estimée"
          }
        />
        <Figure
          label="Performance"
          code="profit-since-start"
          value={
            <span className={classNames("inline-flex items-center gap-1", TONE_TEXT[trend])}>
              <TrendIcon trend={trend} size={12} />
              {`${profit > 0 ? "+" : ""}${formatAmount(portfolio.profitSinceStart, currency)}`}
            </span>
          }
          context={`${formatPercent(profitRatio(portfolio), 2)} du capital initial`}
        />
        <Figure
          label="Valeur investie"
          code="invested-value"
          value={formatAmount(portfolio.investedValue, currency)}
          context={`Capital de départ ${formatAmount(portfolio.initialCapital, currency)}`}
        />
        <Figure
          label="Liquidités"
          code="available-cash"
          value={formatAmount(portfolio.cash, currency)}
          context={`${formatRate(cashShare(portfolio), 1)} du portefeuille`}
        />
      </dl>
    </section>
  );
}
