import { formatDate, formatMoney, formatPercent } from "@/shared/i18n/format";
import type { ReferenceCurrency } from "@/shared/i18n/currencies";
import { classNames } from "@/shared/lib/class-names";
import { type Trend, trendOf } from "@/shared/lib/trend";
import { DataBadge } from "@/shared/ui/DataBadge";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";
import { SourceHint } from "@/shared/ui/SourceHint";
import { TrendIcon } from "@/shared/ui/TrendIcon";

import { useStrategyShowcase } from "../hooks/useStrategyShowcase";
import { strategiesProvenance } from "../utils/provenance";
import { RESERVED_HEIGHTS } from "../utils/reserved-heights";
import { HomeSectionTitle } from "./HomeSectionTitle";
import { StrategyShowcaseTable } from "./StrategyShowcaseTable";

const CARD_SKELETONS = 5;
/** Comme la colonne « Rendement » du tableau : le même chiffre se lit pareil aux deux endroits. */
const RETURN_DIGITS = 2;
const TREND_COLORS: Record<Trend, string> = {
  up: "text-gain-text",
  down: "text-loss-text",
  flat: "text-text-muted",
};

/**
 * Stratégies (ADR-033 D1) : le meilleur rendement en très grand, puis le tableau de toutes, testées
 * sur cinq ans avec le modèle d'exécution unique. Recalculées chaque jour par le serveur.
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
    <section
      aria-labelledby="strategies"
      className={classNames(
        "mx-auto flex max-w-[1500px] flex-col gap-10 px-4 py-8 md:px-8 md:py-12",
        RESERVED_HEIGHTS.strategies,
      )}
    >
      <HomeSectionTitle
        id="strategies"
        title="Cinq ans pour juger une idée."
        size="quiet"
        actions={showcase?.isSynthetic === true ? <DataBadge kind="synthetic" /> : undefined}
      />
      {isNotReady ? (
        <p className="text-sm text-text-muted">
          Les backtests de la vitrine se calculent quelques minutes après le démarrage de la
          plateforme ; revenez dans un instant.
        </p>
      ) : error !== null ? (
        <ErrorState message="Les stratégies n'ont pas pu être lues." onRetry={retry} />
      ) : isLoading || showcase === null || best === null ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: CARD_SKELETONS }, (_, index) => (
            <Skeleton key={index} className="h-16 w-full" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)] lg:gap-16">
          <div className="flex flex-col gap-3">
            <SourceHint
              provenance={strategiesProvenance(showcase)}
              label={best.name}
              className={classNames(
                "inline-flex items-center gap-3 font-display text-[clamp(3.5rem,7vw,6.5rem)] leading-none font-light tracking-[-0.02em] lining-nums tabular-nums",
                TREND_COLORS[trendOf(best.totalReturn)],
              )}
            >
              <TrendIcon trend={trendOf(best.totalReturn)} size={40} />
              {formatPercent(best.totalReturn, RETURN_DIGITS)}
            </SourceHint>
            <p className="text-text-muted">
              La meilleure des cinq : « {best.name} », du {formatDate(showcase.firstDay)} au{" "}
              {formatDate(showcase.lastDay)}, sur {showcase.instrumentName}, avec{" "}
              {formatMoney(showcase.initialCapital, showcase.currency as ReferenceCurrency, 0)} au
              départ. Un rendement passé ne promet rien.
            </p>
          </div>
          <StrategyShowcaseTable
            strategies={showcase.strategies}
            bestId={best.templateId}
            provenance={strategiesProvenance(showcase)}
          />
        </div>
      )}
    </section>
  );
}
