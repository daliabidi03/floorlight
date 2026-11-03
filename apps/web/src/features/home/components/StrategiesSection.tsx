import { methodHref, methodSourceName } from "@/features/sources/utils/methods";

import { formatDate, formatMoney, formatPercent } from "@/shared/i18n/format";
import type { ReferenceCurrency } from "@/shared/i18n/currencies";
import { DataBadge } from "@/shared/ui/DataBadge";
import { ErrorState } from "@/shared/ui/ErrorState";
import { SourceLink } from "@/shared/ui/SourceLink";
import { SectionTitle } from "@/shared/ui/SectionTitle";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { useStrategyShowcase } from "../hooks/useEconomyOverview";
import { StrategyShowcaseTable } from "./StrategyShowcaseTable";

const CARD_SKELETONS = 5;

/**
 * « Stratégies » de la page d'accueil (refonte 2, ADR-022 D6) : les stratégies de la bibliothèque
 * de la Phase 5, testées sur cinq ans avec le modèle d'exécution unique, en tableau (passe de design
 * 3) : chacune avec la courbe de son backtest réel en base 100 et ses mesures. Recalculées chaque
 * jour par le serveur.
 */
export function StrategiesSection() {
  const { showcase, isNotReady, isLoading, error, retry } = useStrategyShowcase();
  const best =
    showcase === null
      ? null
      : showcase.strategies.reduce((left, right) =>
          right.totalReturn > left.totalReturn ? right : left,
        );
  return (
    <section aria-labelledby="strategies" className="flex flex-col gap-5">
      <SectionTitle
        id="strategies"
        title="Stratégies"
        to="/strategies"
        description="Les stratégies de la bibliothèque, testées sur cinq ans avec le même modèle d'exécution que vos ordres."
        actions={showcase?.isSynthetic === true ? <DataBadge kind="synthetic" /> : undefined}
      />
      {isNotReady ? (
        <p className="text-sm text-text-muted">
          Les backtests de la vitrine se calculent quelques minutes après le démarrage de la
          plateforme ; revenez dans un instant.
        </p>
      ) : error !== null ? (
        <ErrorState message="Les stratégies n'ont pas pu être lues." onRetry={retry} />
      ) : isLoading || showcase === null ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: CARD_SKELETONS }, (_, index) => (
            <Skeleton key={index} className="h-16 w-full" />
          ))}
        </div>
      ) : (
        <>
          <StrategyShowcaseTable strategies={showcase.strategies} />
          {best !== null && (
            <TakeawayLine>
              Du {formatDate(showcase.firstDay)} au {formatDate(showcase.lastDay)}, sur{" "}
              {showcase.instrumentName} avec{" "}
              {formatMoney(showcase.initialCapital, showcase.currency as ReferenceCurrency, 0)} de
              départ, « {best.name} » a le mieux rendu ({formatPercent(best.totalReturn, 1)}) : un
              rendement passé ne promet rien pour l'avenir.{" "}
              <SourceLink
                href={methodHref("strategies")}
                sourceName={methodSourceName("strategies")}
              />
            </TakeawayLine>
          )}
        </>
      )}
    </section>
  );
}
