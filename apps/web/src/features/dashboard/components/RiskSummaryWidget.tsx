import { useContext } from "react";
import { Link } from "react-router";

import { RiskScoreGauge } from "@/features/portfolios/components/RiskScoreGauge";
import { usePortfolioRisk } from "@/features/portfolios/hooks/usePortfolioRisk";
import { usePortfolioRiskLight } from "@/features/portfolios/hooks/usePortfolioRiskLight";
import { historicalLoss, varTitle } from "@/features/portfolios/utils/risk";
import { formatAmount, type ReferenceCurrency } from "@/shared/i18n/currencies";
import { formatDateTimeSeconds, formatRate } from "@/shared/i18n/format";
import type { PortfolioRiskResponse } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { HintedExplanationsContext } from "@/shared/lib/surface";
import { Card } from "@/shared/ui/Card";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";
import { TermLabel } from "@/shared/ui/TermLabel";

import { riskLightTakeaway } from "../utils/dashboard-text";
import { RiskLimitsTable } from "./RiskLimitsTable";

/**
 * « 152,34 USD, soit 1,50 % de la valeur », ou, au Poste de commande, « 152,34 USD · 1,50 % »
 * (EXT-211) ; ou pourquoi elle manque.
 */
function varText(
  risk: PortfolioRiskResponse | null,
  currency: ReferenceCurrency,
  isHinted: boolean,
): string {
  const loss = risk === null ? undefined : historicalLoss(risk);
  if (loss === undefined) {
    return "non calculable : aucune position, ou historique trop court";
  }
  const amount = formatAmount(loss.valueAtRisk, currency);
  const ratio = formatRate(loss.valueAtRiskRatio, 2);
  return isHinted ? `${amount} · ${ratio}` : `${amount}, soit ${ratio} de la valeur`;
}

const DESCRIPTION =
  "Le feu de vos limites sur le portefeuille tel qu'il est, et la perte qu'un jour ordinaire pourrait dépasser.";

/** Au Poste de commande, la jauge est dans les quatre chiffres : sa lecture passe dans la bulle. */
const HINTED_DESCRIPTION = `${DESCRIPTION} Chaque part est comparée à ses seuils : au-delà de l'avertissement, l'ordre passe ; au-delà du blocage, un ordre qui l'alourdit est refusé. Mesuré aux cours du moment.`;

/**
 * Risque du portefeuille (UI-02, RSK-01, RSK-02) : le feu de ses limites mesuré sur le portefeuille
 * tel qu'il est, ses trois raisons, et la VaR historique avec son niveau de confiance et son
 * horizon. Tout vient du serveur ; le feu est remesuré chaque minute et après chaque ordre. Au Poste
 * de commande (EXT-211), sans phrase : la VaR, un tableau des limites, la lecture derrière ⓘ ; le
 * score et le feu y sont déjà dans les quatre chiffres.
 */
export function RiskSummaryWidget({
  portfolioId,
  currency,
  title,
}: {
  portfolioId: string;
  currency: ReferenceCurrency;
  title: string;
}) {
  const { riskLight, isLoading, error, retry } = usePortfolioRiskLight(portfolioId);
  const { risk, error: riskError } = usePortfolioRisk(portfolioId);
  const timezone = usePreferencesStore((state) => state.timezone);
  const problem = error === null ? null : toProblem(error);
  const isHinted = useContext(HintedExplanationsContext);
  return (
    <Card
      title={title}
      description={isHinted ? HINTED_DESCRIPTION : DESCRIPTION}
      actions={
        <Link
          to={`/portfolios/${portfolioId}`}
          className="text-sm font-medium text-accent-text underline"
        >
          Détail du risque
        </Link>
      }
    >
      {isLoading && (
        <div aria-busy="true" className="flex flex-col gap-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      )}
      {problem !== null && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {riskLight !== null && (
        <div className="flex flex-col gap-4">
          {!isHinted && (
            <RiskScoreGauge
              light={riskLight.light}
              score={riskLight.score}
              note="Repère à 60 : seuil d'avertissement ; 100 : seuil de blocage, un ordre qui alourdit la part est refusé."
            />
          )}
          <dl className="flex flex-col gap-1 text-sm">
            <dt className="text-text-muted">
              <TermLabel
                label={
                  risk === null
                    ? "VaR 95 % à 1 jour (historique)"
                    : `${varTitle(risk)} (historique)`
                }
                code="value-at-risk"
              />
            </dt>
            <dd className="font-numeric text-text">
              {risk !== null && varText(risk, currency, isHinted)}
              {risk === null && riskError === null && <Skeleton className="h-5 w-48" />}
              {risk === null && riskError !== null && "indisponible pour le moment"}
            </dd>
          </dl>
          {!riskLight.isVarMeasured && riskLight.usages.length > 0 && (
            <p className="text-sm text-text-muted">
              La VaR n'a pas pu entrer dans le feu (historique trop court ou calcul indisponible) :
              il ne juge que les parts du portefeuille.
            </p>
          )}
          {isHinted && <RiskLimitsTable usages={riskLight.usages} />}
          {!isHinted && riskLight.reasons.length > 0 && (
            <ul
              aria-label="Raisons du feu de risque"
              className="flex list-disc flex-col gap-1 pl-5 text-sm"
            >
              {riskLight.reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          )}
          <TakeawayLine>{riskLightTakeaway(riskLight)}</TakeawayLine>
          <p className="text-xs text-text-muted">
            Mesuré le {formatDateTimeSeconds(new Date(riskLight.measuredAt), timezone)}
            {!isHinted && ", aux cours du moment."}
          </p>
        </div>
      )}
    </Card>
  );
}
