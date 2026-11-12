import { RiskDataBadges } from "@/features/portfolios/components/RiskDataBadges";
import { usePortfolioPerformance } from "@/features/portfolios/hooks/usePortfolioPerformance";
import type { PortfolioResponse } from "@/shared/lib/api/generated/core-api";
import { DataBadge } from "@/shared/ui/DataBadge";

/**
 * La ligne de contexte du tableau de bord (EXT-89) : le portefeuille affiché, choisi dans une
 * pilule quand il y en a plusieurs, puis ses badges — sa nature (Exemple, Concours), sa devise et
 * celle de ses données (Réel différé, Simulé…), lue dans le calcul du serveur.
 */
export function DashboardContext({
  portfolios,
  portfolio,
  onChoose,
}: {
  portfolios: PortfolioResponse[];
  portfolio: PortfolioResponse;
  onChoose: (portfolioId: string) => void;
}) {
  const { performance } = usePortfolioPerformance(portfolio.id);
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      {portfolios.length > 1 ? (
        <label className="relative inline-flex">
          <span className="sr-only">Portefeuille affiché</span>
          <select
            value={portfolio.id}
            onChange={(event) => {
              onChoose(event.target.value);
            }}
            className="min-h-10 appearance-none rounded-full border border-border bg-surface-1 pr-9 pl-4 text-sm font-medium text-text"
          >
            {portfolios.map((found) => (
              <option key={found.id} value={found.id}>
                {found.name}
              </option>
            ))}
          </select>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-xs text-text-muted"
          >
            ▾
          </span>
        </label>
      ) : (
        <p className="text-sm font-medium text-text">{portfolio.name}</p>
      )}
      {portfolio.kind === "EXAMPLE" && <DataBadge kind="example" />}
      {portfolio.kind === "COMPETITION" && (
        <span className="rounded-full border border-border px-2.5 py-0.5 text-xs text-text">
          Concours
        </span>
      )}
      <span className="rounded-full border border-border px-2.5 py-0.5 font-numeric text-xs text-text-muted">
        {portfolio.referenceCurrency}
      </span>
      {performance !== null && <RiskDataBadges risk={performance} />}
    </div>
  );
}
