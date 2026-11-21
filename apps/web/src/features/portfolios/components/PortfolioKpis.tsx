import { Banknote, Briefcase, TrendingUp, Wallet } from "lucide-react";

import { formatAmount } from "@/shared/i18n/currencies";
import { formatRate } from "@/shared/i18n/format";
import type { PortfolioResponse } from "@/shared/lib/api/generated/core-api";
import { trendOf } from "@/shared/lib/trend";
import { KpiCard } from "@/shared/ui/KpiCard";

import { cashShare, profitRatio } from "../utils/performance";

/**
 * Les quatre chiffres d'un portefeuille (EXT-228), tous dans sa devise : valeur totale, gain depuis
 * le début, valeur investie (et capital de départ), liquidités (et leur part). Rien n'est appelé :
 * la liste des portefeuilles les donne déjà.
 */
export function PortfolioKpis({ portfolio }: { portfolio: PortfolioResponse }) {
  const currency = portfolio.referenceCurrency;
  const profit = Number(portfolio.profitSinceStart);
  return (
    <section aria-label="Indicateurs du portefeuille">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        <KpiCard
          label="Valeur totale"
          glossaryCode="total-value"
          icon={<Wallet size={18} />}
          value={formatAmount(portfolio.totalValue, currency)}
          context={
            portfolio.isValuationComplete
              ? `${String(portfolio.openPositionCount)} position${portfolio.openPositionCount > 1 ? "s" : ""} ouverte${portfolio.openPositionCount > 1 ? "s" : ""}`
              : "Valeur estimée"
          }
        />
        <KpiCard
          label="Performance"
          glossaryCode="profit-since-start"
          icon={<TrendingUp size={18} />}
          iconTone={profit < 0 ? "loss" : "gain"}
          value={`${profit > 0 ? "+" : ""}${formatAmount(portfolio.profitSinceStart, currency)}`}
          valueTrend={trendOf(profit)}
          change={profitRatio(portfolio)}
          changeDecimals={2}
          period="du capital initial"
        />
        <KpiCard
          label="Valeur investie"
          glossaryCode="invested-value"
          icon={<Briefcase size={18} />}
          value={formatAmount(portfolio.investedValue, currency)}
          context={`Capital de départ ${formatAmount(portfolio.initialCapital, currency)}`}
        />
        <KpiCard
          label="Liquidités"
          glossaryCode="available-cash"
          icon={<Banknote size={18} />}
          iconTone="neutral"
          value={formatAmount(portfolio.cash, currency)}
          context={`${formatRate(cashShare(portfolio), 1)} du portefeuille`}
        />
      </div>
    </section>
  );
}
