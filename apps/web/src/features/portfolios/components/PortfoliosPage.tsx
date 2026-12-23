import { ChevronRight, Wallet } from "lucide-react";
import { Link, useSearchParams } from "react-router";

import { RecentTransactionsWidget } from "@/features/dashboard/components/RecentTransactionsWidget";
import { formatPercent } from "@/shared/i18n/format";
import type { PortfolioResponse } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { HintedExplanationsContext, QuietCardsContext } from "@/shared/lib/surface";
import { classNames } from "@/shared/lib/class-names";
import { DataBadge } from "@/shared/ui/DataBadge";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { FoldedPanel } from "@/shared/ui/FoldedPanel";
import { SelectField } from "@/shared/ui/SelectField";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";
import { Tabs } from "@/shared/ui/Tabs";
import { WorkspaceHeader } from "@/shared/ui/WorkspaceHeader";

import { usePortfolios } from "../hooks/usePortfolios";
import { profitRatio } from "../utils/performance";
import { portfolioName } from "../utils/portfolio-label";
import { AllocationDonutCard } from "./AllocationDonutCard";
import { OpenPortfolioModal } from "./OpenPortfolioModal";
import { PerformanceCompactCard } from "./PerformanceCompactCard";
import { PortfolioKpis } from "./PortfolioKpis";
import { PortfolioCard } from "./PortfolioCard";
import { PositionsCard } from "./PositionsCard";
import { RiskCard } from "./RiskCard";

/** Le portefeuille affiché vient de l'adresse : un lien le partage. */
const SELECTED_PARAMETER = "portefeuille";

/** Phrase « À retenir » : le portefeuille qui progresse le plus, ou l'invitation à investir. */
function summarize(portfolios: PortfolioResponse[]): string {
  const invested = portfolios.filter((portfolio) => Number(portfolio.investedValue) > 0);
  const best = [...portfolios].sort((first, second) => profitRatio(second) - profitRatio(first))[0];
  if (invested.length === 0 || best === undefined) {
    return "tout est encore en liquidités : chaque portefeuille garde son capital de départ, dans sa propre devise.";
  }
  return `« ${best.name} » fait le meilleur parcours : ${formatPercent(profitRatio(best), 2)} depuis le début. Chaque portefeuille se compare à son propre capital, dans sa devise.`;
}

/**
 * Mes portefeuilles (TRD-04, UI-03), refondue en gestion de portefeuille (EXT-228) : la synthèse
 * (une carte de même taille par portefeuille, chacun dans sa devise), puis le portefeuille affiché,
 * et lui seul : ses quatre chiffres, sa performance (8 colonnes sur 12) et sa répartition (4), ses
 * positions, ses transactions récentes et son risque. Rien n'est additionné entre portefeuilles.
 */
export function PortfoliosPage() {
  const { portfolios, isLoading, error, retry } = usePortfolios();
  const [searchParams, setSearchParams] = useSearchParams();
  const problem = error === null ? null : toProblem(error);
  const requested = searchParams.get(SELECTED_PARAMETER);
  const selected =
    portfolios?.find((portfolio) => portfolio.id === requested) ?? portfolios?.[0] ?? null;
  const select = (portfolioId: string) => {
    setSearchParams(
      (current) => {
        current.set(SELECTED_PARAMETER, portfolioId);
        return current;
      },
      { replace: true },
    );
  };
  const hasSeveral = portfolios !== null && portfolios.length > 1;

  return (
    <div className="flex flex-col gap-6">
      <WorkspaceHeader
        trail={[{ label: "Mon capital" }, { label: "Portefeuilles" }]}
        icon={<Wallet size={30} />}
        title="Mes portefeuilles"
        description={
          <>
            Chaque portefeuille a son capital virtuel, sa devise de référence et son journal des
            mouvements. Ouvrez-en un par stratégie pour les comparer.
          </>
        }
        badges={<DataBadge kind="simulated-execution" />}
        actions={
          portfolios !== null && portfolios.length > 0 ? (
            <OpenPortfolioModal triggerVariant="secondary" />
          ) : undefined
        }
      />

      {isLoading && (
        <div aria-busy="true" className="flex flex-col gap-4">
          <Skeleton className="h-32 w-full" />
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
          title="Aucun portefeuille pour l'instant"
          description="Un portefeuille, c'est de l'argent virtuel pour s'entraîner : choisissez sa devise et son capital de départ, puis passez vos ordres."
          action={<OpenPortfolioModal triggerLabel="Ouvrir mon premier portefeuille" />}
        />
      )}
      {selected !== null && (
        // Descriptions des cartes et phrases « À retenir » derrière ⓘ (EXT-231 : moins de prose)
        <QuietCardsContext value={true}>
          <HintedExplanationsContext.Provider value>
            <section aria-labelledby="portefeuille-affiche" className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {/* Seul, le portefeuille n'a pas de carte de synthèse : son nom mène alors à sa fiche.
                Avec le choix, le nom est dans la liste : le titre reste pour les lecteurs d'écran */}
                <h2
                  id="portefeuille-affiche"
                  className={classNames("text-xl text-text hyphens-auto", hasSeveral && "sr-only")}
                >
                  {hasSeveral ? (
                    portfolioName(selected.name)
                  ) : (
                    <Link
                      to={`/portfolios/${selected.id}`}
                      className="underline-offset-4 hover:underline"
                    >
                      {portfolioName(selected.name)}
                    </Link>
                  )}
                  <span className="ml-2 font-numeric text-sm text-text-muted">
                    {selected.referenceCurrency}
                  </span>
                </h2>
                {/* Le choix du portefeuille sur sa ligne (EXT-243, partie C) : l'en-tête reste sur
                une ligne, les positions remontent */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  {hasSeveral && (
                    <SelectField
                      label="Portefeuille affiché"
                      isLabelHidden
                      value={selected.id}
                      options={portfolios.map((portfolio) => ({
                        value: portfolio.id,
                        label: `${portfolioName(portfolio.name)} · ${portfolio.referenceCurrency}`,
                      }))}
                      onChange={(event) => {
                        select(event.target.value);
                      }}
                      // Largeur du nom le plus long (« Concours : … · USD » se coupait dans 320 px)
                      className="min-w-0 max-w-full sm:w-auto sm:min-w-80"
                    />
                  )}
                  <Link
                    to={`/portfolios/${selected.id}`}
                    className="inline-flex items-center gap-1 text-sm font-medium text-accent-text underline-offset-4 hover:underline"
                  >
                    Fiche complète
                    <ChevronRight aria-hidden="true" className="size-4" />
                  </Link>
                </div>
              </div>
              <PortfolioKpis key={`kpi-${selected.id}`} portfolio={selected} />
              {/* Les positions juste sous les chiffres clés, la performance compacte à côté
              (EXT-243, A.2 n° 2) ; la répartition, les transactions et le risque ensuite */}
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] 2xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] xl:items-start">
                <div className="min-w-0" data-primary>
                  <PositionsCard
                    portfolioId={selected.id}
                    currency={selected.referenceCurrency}
                    totalValue={selected.totalValue}
                    isSummary
                  />
                </div>
                <PerformanceCompactCard
                  portfolioId={selected.id}
                  currency={selected.referenceCurrency}
                />
              </div>
              {/* Le reste du portefeuille en onglets (EXT-243, partie C) : la page tient en deux
              écrans ; la fiche complète garde tout, déplié */}
              <FoldedPanel title="Analyse détaillée" mountsOnOpen>
                <Tabs
                  label="Le reste du portefeuille"
                  items={[
                    {
                      value: "repartition",
                      label: "Répartition",
                      content: (
                        <AllocationDonutCard
                          portfolioId={selected.id}
                          currency={selected.referenceCurrency}
                        />
                      ),
                    },
                    {
                      value: "risque",
                      label: "Risque",
                      content: (
                        <RiskCard portfolioId={selected.id} currency={selected.referenceCurrency} />
                      ),
                    },
                    {
                      value: "transactions",
                      label: "Transactions récentes",
                      content: (
                        <RecentTransactionsWidget
                          portfolioId={selected.id}
                          title="Transactions récentes"
                        />
                      ),
                    },
                  ]}
                />
              </FoldedPanel>
            </section>
          </HintedExplanationsContext.Provider>
        </QuietCardsContext>
      )}
      {portfolios !== null && hasSeveral && (
        <section aria-labelledby="synthese-portefeuilles">
          <h2 id="synthese-portefeuilles" className="sr-only">
            Synthèse
          </h2>
          <FoldedPanel title="Comparer les portefeuilles" mountsOnOpen>
            <div className="flex flex-col gap-3">
              <HintedExplanationsContext.Provider value>
                <div aria-live="polite">
                  <TakeawayLine>{summarize(portfolios)}</TakeawayLine>
                </div>
              </HintedExplanationsContext.Provider>
              <ul className="grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-3">
                {portfolios.map((portfolio) => (
                  <li key={portfolio.id}>
                    <PortfolioCard
                      portfolio={portfolio}
                      isSelected={portfolio.id === selected?.id}
                      onSelect={() => {
                        select(portfolio.id);
                      }}
                    />
                  </li>
                ))}
              </ul>
            </div>
          </FoldedPanel>
        </section>
      )}
    </div>
  );
}
