import { ChevronDown } from "lucide-react";

import { portfolioName } from "@/features/portfolios/utils/portfolio-label";
import type { PortfolioResponse } from "@/shared/lib/api/generated/core-api";
import { DataBadge } from "@/shared/ui/DataBadge";

/**
 * La ligne de contexte du tableau de bord (EXT-89) : le portefeuille affiché, choisi dans une
 * pilule quand il y en a plusieurs, puis ses badges : sa nature (Exemple) et sa devise. Le mode des
 * données est dans la barre du haut, une seule fois (critique du lot 2).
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
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      {portfolios.length > 1 ? (
        // Jamais plus large que la ligne : une liste prend la largeur de sa plus longue option
        // (« Concours : Concours de la promotion — décembre 2026 », 58 px de trop à 390 px, EXT-242)
        <label className="relative inline-flex max-w-full min-w-0">
          <span className="sr-only">Portefeuille affiché</span>
          <select
            value={portfolio.id}
            onChange={(event) => {
              onChoose(event.target.value);
            }}
            className="min-h-10 max-w-full min-w-0 appearance-none truncate rounded-full border border-border bg-surface-1 pr-9 pl-4 text-sm font-medium text-text"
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
            <ChevronDown size={16} />
          </span>
        </label>
      ) : (
        <p className="text-sm font-medium text-text">{portfolioName(portfolio.name)}</p>
      )}
      {portfolio.kind === "EXAMPLE" && <DataBadge kind="example" />}
      <span className="rounded-full border border-border px-2.5 py-0.5 font-numeric text-xs text-text-muted">
        {portfolio.referenceCurrency}
      </span>
    </div>
  );
}
