import { LIGHT_LABELS } from "@/features/portfolios/utils/limit-labels";
import { usePortfolioRiskLight } from "@/features/portfolios/hooks/usePortfolioRiskLight";
import { classNames } from "@/shared/lib/class-names";

const DOT_CLASSES = { GREEN: "bg-gain", ORANGE: "bg-warning", RED: "bg-loss" } as const;

/**
 * Le feu de risque du portefeuille, à côté du risque chiffré : une couleur et son nom, jamais la
 * couleur seule (WCAG 1.4.1). Rien tant que le serveur ne l'a pas mesuré.
 */
export function PositionRiskLight({ portfolioId }: { portfolioId: string }) {
  const { riskLight } = usePortfolioRiskLight(portfolioId);
  if (riskLight === null) {
    return null;
  }
  return (
    <span className="flex items-center gap-1.5 font-sans text-xs whitespace-nowrap text-text">
      <span
        aria-hidden="true"
        className={classNames("size-2.5 shrink-0 rounded-full", DOT_CLASSES[riskLight.light])}
      />
      {LIGHT_LABELS[riskLight.light]}
    </span>
  );
}
