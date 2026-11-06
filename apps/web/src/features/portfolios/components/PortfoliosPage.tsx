import { Wallet } from "lucide-react";

import { formatPercent } from "@/shared/i18n/format";
import type { PortfolioResponse } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { DataBadge } from "@/shared/ui/DataBadge";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { usePortfolios } from "../hooks/usePortfolios";
import { profitRatio } from "../utils/performance";
import { OpenPortfolioModal } from "./OpenPortfolioModal";
import { PortfolioCard } from "./PortfolioCard";

/** Phrase « À retenir » : le portefeuille qui progresse le plus, ou l'invitation à investir. */
function summarize(portfolios: PortfolioResponse[]): string {
  const invested = portfolios.filter((portfolio) => Number(portfolio.investedValue) > 0);
  const best = [...portfolios].sort((first, second) => profitRatio(second) - profitRatio(first))[0];
  if (invested.length === 0 || best === undefined) {
    return "tout est encore en liquidités : chaque portefeuille garde son capital de départ, dans sa propre devise.";
  }
  return `« ${best.name} » fait le meilleur parcours : ${formatPercent(profitRatio(best), 2)} depuis le début. Chaque portefeuille se compare à son propre capital, dans sa devise.`;
}

/** Mes portefeuilles (TRD-04, UI-03) : un portefeuille par stratégie, chacun dans sa devise. */
export function PortfoliosPage() {
  const { portfolios, isLoading, error, retry } = usePortfolios();
  const problem = error === null ? null : toProblem(error);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Mes portefeuilles"
        description={
          <>
            Chaque portefeuille a son capital virtuel, sa devise de référence et son journal des
            mouvements. Ouvrez-en un par stratégie pour les comparer.
          </>
        }
        actions={
          <>
            <DataBadge kind="simulated" />
            {portfolios !== null && portfolios.length > 0 && (
              <OpenPortfolioModal triggerVariant="secondary" />
            )}
          </>
        }
      />

      {isLoading && (
        <div aria-busy="true" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Skeleton className="h-96 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      )}
      {problem !== null && (
        <ErrorState
          title="Impossible d'afficher vos portefeuilles"
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {portfolios !== null && portfolios.length === 0 && (
        <EmptyState
          icon={<Wallet size={32} aria-hidden="true" />}
          title="Aucun portefeuille pour l'instant"
          description="Un portefeuille, c'est de l'argent virtuel pour s'entraîner : choisissez sa devise et son capital de départ, puis passez vos ordres."
          action={<OpenPortfolioModal triggerLabel="Ouvrir mon premier portefeuille" />}
        />
      )}
      {portfolios !== null && portfolios.length > 0 && (
        <>
          <div aria-live="polite">
            <TakeawayLine>{summarize(portfolios)}</TakeawayLine>
          </div>
          <ul
            className={
              portfolios.length === 1 ? "grid grid-cols-1" : "grid grid-cols-1 gap-4 lg:grid-cols-2"
            }
          >
            {portfolios.map((portfolio) => (
              <li key={portfolio.id}>
                <PortfolioCard portfolio={portfolio} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
