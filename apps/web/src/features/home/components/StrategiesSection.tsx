import { Link } from "react-router";

import { formatDate, formatMoney, formatNumber, formatPercent } from "@/shared/i18n/format";
import type { ReferenceCurrency } from "@/shared/i18n/currencies";
import { trendOf } from "@/shared/lib/trend";
import { ChangeValue } from "@/shared/ui/ChangeValue";
import { Sparkline } from "@/shared/ui/charts/Sparkline";
import { DataBadge } from "@/shared/ui/DataBadge";
import { ErrorState } from "@/shared/ui/ErrorState";
import { HorizontalScroller } from "@/shared/ui/HorizontalScroller";
import { SectionTitle } from "@/shared/ui/SectionTitle";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { useStrategyShowcase } from "../hooks/useEconomyOverview";

const BASE = 100;
const CARD_SKELETONS = 5;

/**
 * « Stratégies » de la page d'accueil (refonte 2, ADR-022 D6) : les stratégies de la bibliothèque
 * de la Phase 5, testées sur cinq ans avec le modèle d'exécution unique, chacune avec la courbe de
 * son backtest réel en base 100 et ses mesures. Recalculées chaque jour par le serveur.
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
        description={
          showcase === null
            ? "Les stratégies de la bibliothèque, testées sur cinq ans avec le même modèle d'exécution que vos ordres."
            : `Les stratégies de la bibliothèque, testées du ${formatDate(showcase.firstDay)} au ${formatDate(showcase.lastDay)} sur ${showcase.instrumentName} (${showcase.symbol}), avec ${formatMoney(showcase.initialCapital, showcase.currency as ReferenceCurrency, 0)} de départ et le même modèle d'exécution que vos ordres.`
        }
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
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: CARD_SKELETONS }, (_, index) => (
            <Skeleton key={index} className="h-56 w-full" />
          ))}
        </div>
      ) : (
        <>
          <HorizontalScroller label="Stratégies de la bibliothèque">
            {showcase.strategies.map((strategy) => (
              <li key={strategy.templateId} className="w-64 shrink-0 snap-start">
                <article className="flex h-full flex-col gap-3 rounded-card border border-border bg-surface-1 p-4">
                  <h3 className="line-clamp-2 min-h-12 text-base font-medium">{strategy.name}</h3>
                  <p className="line-clamp-2 text-sm text-text-muted">{strategy.description}</p>
                  <div className="flex items-end justify-between gap-2">
                    <ChangeValue ratio={strategy.totalReturn} className="text-lg" />
                    <Sparkline
                      values={strategy.points.map((point) => point.value)}
                      trend={trendOf(strategy.totalReturn)}
                      width={96}
                      height={36}
                      reference={BASE}
                    />
                  </div>
                  <dl className="grid grid-cols-3 gap-1 text-xs">
                    <div>
                      <dt className="text-text-muted">Sharpe</dt>
                      <dd className="font-numeric">
                        {strategy.sharpeRatio === null
                          ? "—"
                          : formatNumber(strategy.sharpeRatio, 2)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-text-muted">Baisse max.</dt>
                      <dd className="font-numeric">{formatPercent(-strategy.maxDrawdown, 1)}</dd>
                    </div>
                    <div>
                      <dt className="text-text-muted">Transactions</dt>
                      <dd className="font-numeric">{strategy.tradeCount}</dd>
                    </div>
                  </dl>
                  <Link
                    to="/strategies"
                    className="mt-auto text-sm text-accent-text hover:underline"
                  >
                    La tester vous-même
                  </Link>
                </article>
              </li>
            ))}
          </HorizontalScroller>
          {best !== null && (
            <TakeawayLine>
              Sur cette période, « {best.name} » a le mieux rendu (
              {formatPercent(best.totalReturn, 1)}) ; un bon rendement passé ne promet rien pour
              l'avenir, et la baisse maximale dit le prix à payer en chemin.
            </TakeawayLine>
          )}
        </>
      )}
    </section>
  );
}
