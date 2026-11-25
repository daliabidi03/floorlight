import { GlanceTile } from "@/features/profile/components/GlanceTile";
import { usePortfolioPerformance } from "@/features/portfolios/hooks/usePortfolioPerformance";
import { usePortfolioRiskLight } from "@/features/portfolios/hooks/usePortfolioRiskLight";
import { usePortfolio } from "@/features/portfolios/hooks/usePortfolios";
import { formatAmount, formatSignedAmount } from "@/shared/i18n/currencies";
import { formatNumber, formatPercent } from "@/shared/i18n/format";
import type { PortfolioResponse } from "@/shared/lib/api/generated/core-api";

import { ValueSparkline } from "./ValueSparkline";

const RISK_LIGHTS: Record<string, { label: string; tone: "gain" | "loss" | "neutral" }> = {
  GREEN: { label: "Feu vert", tone: "gain" },
  ORANGE: { label: "Feu orange", tone: "neutral" },
  RED: { label: "Feu rouge", tone: "loss" },
};

/**
 * La première rangée du Poste de commande (EXT-202) : capital virtuel, gain ou perte depuis
 * l'ouverture avec sa courbe, positions ouvertes, et le score de risque mesuré par le serveur.
 * Chaque chiffre vient de l'API ; chaque case mène à sa page.
 */
/** Une variation de portefeuille à deux décimales, comme sur la carte « Valeur du portefeuille » (AUD-30). */
const PORTFOLIO_CHANGE_DIGITS = 2;

export function TraderKpis({ portfolio }: { portfolio: PortfolioResponse }) {
  const live = usePortfolio(portfolio.id);
  const { performance } = usePortfolioPerformance(portfolio.id);
  const { riskLight } = usePortfolioRiskLight(portfolio.id);
  const shown = live.portfolio ?? portfolio;
  const currency = shown.referenceCurrency;
  const profit = Number(shown.profitSinceStart);
  const capital = Number(shown.initialCapital);
  const light = riskLight === null ? null : (RISK_LIGHTS[riskLight.light] ?? null);
  return (
    <section
      aria-label="Le portefeuille en quatre chiffres"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      <GlanceTile
        module="/portfolios"
        label="Capital virtuel"
        to={`/portfolios/${shown.id}`}
        value={formatAmount(shown.totalValue, currency)}
        detail={`Liquidités ${formatAmount(shown.cash, currency)}`}
      />
      <GlanceTile
        module="/portfolios"
        label="P&L total"
        to={`/portfolios/${shown.id}`}
        value={formatSignedAmount(profit, currency)}
        tone={profit > 0 ? "gain" : profit < 0 ? "loss" : "neutral"}
        detail={
          capital > 0
            ? `${formatPercent(profit / capital, PORTFOLIO_CHANGE_DIGITS)} depuis l'ouverture`
            : ""
        }
        visual={performance === null ? undefined : <ValueSparkline points={performance.points} />}
      />
      <GlanceTile
        module="/portfolios"
        label="Positions ouvertes"
        to={`/portfolios/${shown.id}`}
        value={formatNumber(shown.openPositionCount, 0)}
        detail={`Investi ${formatAmount(shown.investedValue, currency)}`}
      />
      <GlanceTile
        module="/portfolios"
        label="Score de risque"
        to={`/portfolios/${shown.id}`}
        value={riskLight === null ? null : `${formatNumber(riskLight.score, 0)} / 100`}
        tone={light?.tone ?? "neutral"}
        detail={light === null ? "" : light.label}
      />
    </section>
  );
}
