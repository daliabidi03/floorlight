import { Link } from "react-router";

import { RiskDataBadges } from "@/features/portfolios/components/RiskDataBadges";
import { usePortfolioPerformance } from "@/features/portfolios/hooks/usePortfolioPerformance";
import { usePortfolio } from "@/features/portfolios/hooks/usePortfolios";
import { formatAmount, MINOR_UNITS } from "@/shared/i18n/currencies";
import type { PortfolioResponse } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { ErrorState } from "@/shared/ui/ErrorState";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { AnimatedNumber } from "@/shared/ui/motion/AnimatedNumber";
import { Skeleton } from "@/shared/ui/Skeleton";

import { dayChangeOf, liveChangeOf, weekChangeOf } from "../utils/dashboard-text";
import { DayChangeLine } from "./DayChangeLine";
import { PortfolioSpectrum } from "./PortfolioSpectrum";
import { ValueSparkline } from "./ValueSparkline";
import { WeekChangeLine } from "./WeekChangeLine";

/** La valeur bouge à chaque cours ; la variation du jour est recalculée chaque minute. */
const DAY_CHANGE_REFRESH_MS = 60_000;

/** En graisse fine, l'espace fine des milliers se voit mal : une espace insécable la remplace. */
const NARROW_SPACE = "\u202f";

/** Bloc de la valeur : même hauteur chargé ou non, rien ne saute quand les chiffres arrivent. */
const VALUE_BLOCK = "flex min-h-28 min-w-0 flex-col justify-center gap-2";

/**
 * En-tête du tableau de bord (UI-02, ADR-013 D6) : la valeur totale du portefeuille, qui défile
 * jusqu'au dernier chiffre de l'API à chaque cours ; sa variation du jour, calculée sur cette même
 * valeur ; sa mini-courbe. La séance et le mode des données sont dans la barre du haut, qui les
 * montre sur chaque écran (passe de design 3). Une grille de terminal discrète en fond (docs/02 §8).
 */
export function DashboardHero({ portfolio }: { portfolio: PortfolioResponse }) {
  const live = usePortfolio(portfolio.id);
  const { performance, error: performanceError } = usePortfolioPerformance(portfolio.id, {
    refetchIntervalMs: DAY_CHANGE_REFRESH_MS,
  });
  const shown = live.portfolio ?? portfolio;
  const currency = shown.referenceCurrency;
  const serverChange = dayChangeOf(performance);
  // La variation part de la valeur affichée, celle du direct : l'en-tête ne se contredit pas
  const dayChange =
    serverChange === null || performance === null
      ? null
      : liveChangeOf(serverChange, performance.points, shown.totalValue, currency);
  const serverWeek = weekChangeOf(performance);
  const weekChange =
    serverWeek === null || performance === null
      ? null
      : liveChangeOf(serverWeek, performance.points, shown.totalValue, currency);
  const problem = live.error === null ? null : toProblem(live.error);

  return (
    <section
      aria-label={`Portefeuille ${shown.name}`}
      className="relative isolate h-full min-w-0 pr-3 pb-3"
    >
      <div aria-hidden="true" className="light-room -z-20 rounded-[22px]" />
      <div
        aria-hidden="true"
        className="glass-pane absolute inset-[18px_0_0_18px] -z-10 opacity-70"
      />
      <div aria-hidden="true" className="glass-pane absolute inset-[9px_6px_6px_9px] -z-10" />
      <div className="glass-pane grid h-full content-start gap-6 p-6 md:p-8">
        <div className={VALUE_BLOCK}>
          <p className="flex items-center gap-1 text-sm text-text-muted">
            Valeur totale · {shown.name}
            <InfoBubble code="total-value" label="Valeur totale" />
          </p>
          {problem === null ? (
            <AnimatedNumber
              value={shown.totalValue}
              format={(value) => formatAmount(value, currency).replaceAll(NARROW_SPACE, " ")}
              decimals={MINOR_UNITS[currency]}
              isCountingFromZero
              className="font-display text-[clamp(1.7rem,8.4vw,2.6rem)] leading-[1.05] font-light tracking-[-0.02em] whitespace-nowrap text-text"
            />
          ) : (
            <ErrorState
              message={problem.detail}
              correlationId={problem.correlationId}
              onRetry={live.retry}
            />
          )}
          {/* Même hauteur pendant le calcul et après : la ligne ne pousse rien en arrivant */}
          <div className="min-h-[3.25rem]">
            {dayChange !== null && <DayChangeLine change={dayChange} currency={currency} />}
            {dayChange === null && performanceError === null && (
              <div className="flex flex-col gap-1">
                <Skeleton className="h-6 w-full max-w-56" />
                <Skeleton className="h-6 w-full max-w-72" />
              </div>
            )}
            {performanceError !== null && (
              <p className="text-sm text-text-muted">
                Variation du jour indisponible pour le moment : elle revient au prochain calcul.
              </p>
            )}
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <PortfolioSpectrum portfolioId={shown.id} />
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="flex min-h-10 w-full max-w-40 items-center">
              {performance === null ? (
                <Skeleton className="h-10 w-full" />
              ) : (
                <ValueSparkline points={performance.points} />
              )}
            </div>
            {weekChange !== null && <WeekChangeLine week={weekChange} currency={currency} />}
            <div className="flex min-h-6 flex-wrap items-center gap-2 text-xs text-text-muted">
              <Link
                to={`/portfolios/${shown.id}`}
                className="font-medium text-accent-text underline"
              >
                Voir le portefeuille
              </Link>
              {performance !== null && <RiskDataBadges risk={performance} />}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
