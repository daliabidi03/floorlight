import type { ReferenceCurrency } from "@/shared/i18n/currencies";
import { formatRate } from "@/shared/i18n/format";
import { toProblem } from "@/shared/lib/api/problem";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { KpiCard } from "@/shared/ui/KpiCard";
import { Notice } from "@/shared/ui/Notice";
import { Skeleton } from "@/shared/ui/Skeleton";

import { usePortfolioRisk } from "../hooks/usePortfolioRisk";
import { DiversificationPanel } from "./DiversificationPanel";
import { RiskDataBadges } from "./RiskDataBadges";
import { RiskMethodNote } from "./RiskMethodNote";
import { RiskOverview } from "./RiskOverview";

/** Séances communes minimales pour estimer la volatilité et la VaR (market-engine, F-RSK-01). */
const MIN_OBSERVATIONS = 60;

/**
 * Risque et performance du portefeuille (RSK-02, UI-08) : la composition d'aujourd'hui rejouée sur
 * la dernière année de cotations, calculée par le serveur.
 */
export function RiskCard({
  portfolioId,
  currency,
}: {
  portfolioId: string;
  currency: ReferenceCurrency;
}) {
  const { risk, isLoading, error, retry } = usePortfolioRisk(portfolioId);
  const problem = error === null ? null : toProblem(error);
  return (
    <Card
      title="Risque et performance"
      description="La composition d'aujourd'hui, rejouée sur la dernière année de cotations : ce qu'elle aurait rapporté, et ce qu'elle peut perdre en une séance."
      actions={risk === null ? undefined : <RiskDataBadges risk={risk} />}
    >
      {isLoading && <Skeleton className="h-48 w-full" />}
      {problem !== null && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {risk?.status === "NO_POSITION" && (
        <EmptyState
          title="Aucune position à évaluer"
          description="Le portefeuille n'est qu'en liquidités : il ne bouge pas avec les marchés. Achetez un instrument pour voir ici sa volatilité, sa VaR et son exposition."
          action={
            <ButtonLink to={`/trade?portfolioId=${portfolioId}`} variant="secondary" size="sm">
              Passer un ordre
            </ButtonLink>
          }
        />
      )}
      {risk?.status === "HISTORY_TOO_SHORT" && (
        <div className="flex flex-col gap-4">
          <Notice tone="info" title="Historique trop court">
            <p className="text-sm">
              Vos instruments n'ont que {String(risk.observations)} séances de cotation en commun ;
              il en faut au moins {String(MIN_OBSERVATIONS)} pour estimer la volatilité et la VaR
              sans rien inventer.
            </p>
          </Notice>
          {risk.exposure.grossExposure !== null && (
            <KpiCard
              label="Exposition"
              glossaryCode="market-exposure"
              value={formatRate(risk.exposure.grossExposure, 1)}
            />
          )}
          <DiversificationPanel risk={risk} />
          <RiskMethodNote risk={risk} currency={currency} />
        </div>
      )}
      {risk?.status === "COMPLETE" && <RiskOverview risk={risk} currency={currency} />}
    </Card>
  );
}
