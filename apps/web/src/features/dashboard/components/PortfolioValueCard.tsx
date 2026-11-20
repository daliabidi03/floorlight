import { useState } from "react";

import { usePortfolioPerformance } from "@/features/portfolios/hooks/usePortfolioPerformance";
import { usePortfolio } from "@/features/portfolios/hooks/usePortfolios";
import { formatAmount, formatSignedAmount } from "@/shared/i18n/currencies";
import { formatDate, formatPercent } from "@/shared/i18n/format";
import type {
  PeriodPerformanceResponsePeriod,
  PortfolioResponse,
} from "@/shared/lib/api/generated/core-api";
import { classNames } from "@/shared/lib/class-names";
import { toProblem } from "@/shared/lib/api/problem";
import { ChangeValue } from "@/shared/ui/ChangeValue";
import { ErrorState } from "@/shared/ui/ErrorState";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { MutedDecimals } from "@/shared/ui/MutedDecimals";
import { Skeleton } from "@/shared/ui/Skeleton";

import { periodReturnOf, pointsSince, VALUE_PERIODS } from "../utils/value-periods";
import { ValueCurve } from "./ValueCurve";

/** La variation de la période est relue chaque minute : les cours bougent. */
const REFRESH_MS = 60_000;

/**
 * La valeur du portefeuille, en très grand (EXT-89) : sa variation sur la période choisie, la courbe
 * fine de la période sur une grille pointillée, et les périodes 1J à Tout. La valeur suit les cours
 * (UI-03) ; variation et courbe viennent du calcul du serveur (F-PRF-01, F-PRF-02).
 */
export function PortfolioValueCard({
  portfolio,
  initialPeriod = null,
}: {
  portfolio: PortfolioResponse;
  /** La période de la barre commune quand le serveur la calcule (EXT-201) ; un mois sinon. */
  initialPeriod?: PeriodPerformanceResponsePeriod | null;
}) {
  const [period, setPeriod] = useState<PeriodPerformanceResponsePeriod>(
    initialPeriod ?? "ONE_MONTH",
  );
  const live = usePortfolio(portfolio.id);
  const { performance, error, retry } = usePortfolioPerformance(portfolio.id, {
    refetchIntervalMs: REFRESH_MS,
  });
  const shown = live.portfolio ?? portfolio;
  const currency = shown.referenceCurrency;
  const chosen = performance === null ? null : periodReturnOf(performance, period);
  const curve =
    performance === null || chosen === null ? [] : pointsSince(performance.points, chosen.startDay);
  const chosenName = VALUE_PERIODS.find((found) => found.code === period)?.name ?? "";

  return (
    <section
      aria-labelledby="valeur-portefeuille"
      className="flex min-w-0 flex-col gap-5 rounded-card border border-border bg-surface-1 p-6"
    >
      {/* La bulle à côté du titre, hors du titre : le nom de la section reste le titre seul */}
      <div className="flex items-center gap-1">
        <h2 id="valeur-portefeuille" className="font-sans text-sm font-normal text-text-muted">
          Valeur du portefeuille
        </h2>
        <InfoBubble code="total-value" label="Valeur du portefeuille" />
      </div>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-col gap-2">
          <MutedDecimals
            text={formatAmount(shown.totalValue, currency)}
            className="font-sans text-[clamp(2.25rem,4.5vw,3.25rem)] leading-none font-medium tracking-[-0.02em] text-text tabular-nums"
          />
          <div className="min-h-6 text-sm">
            {chosen !== null && (
              <span className="flex flex-wrap items-center gap-x-2">
                <ChangeValue
                  ratio={chosen.portfolioReturn}
                  text={`${formatSignedAmount(chosen.valueChange, currency)} (${formatPercent(chosen.portfolioReturn, 2)})`}
                  direction={chosen.portfolioReturn}
                />
                <span className="text-text-muted">
                  {chosen.isSinceStart
                    ? `depuis l'ouverture, le ${formatDate(chosen.startDay)}`
                    : chosenName.toLowerCase()}
                </span>
              </span>
            )}
          </div>
        </div>
        <div
          role="group"
          aria-label="Période de la courbe"
          className="-mx-1 flex max-w-full gap-0.5 overflow-x-auto px-1"
        >
          {VALUE_PERIODS.map((option) => {
            const isAvailable =
              performance !== null && periodReturnOf(performance, option.code) !== null;
            return (
              <button
                key={option.code}
                type="button"
                aria-pressed={period === option.code}
                aria-label={`${option.short}, ${option.name.toLowerCase()}`}
                title={isAvailable ? option.name : `${option.name} : pas encore calculée`}
                disabled={!isAvailable}
                onClick={() => {
                  setPeriod(option.code);
                }}
                className={classNames(
                  "min-h-9 min-w-9 shrink-0 rounded-full px-2 font-numeric text-xs disabled:opacity-40",
                  period === option.code
                    ? "bg-pill-active text-pill-active-text"
                    : "text-text-muted hover:bg-surface-2 hover:text-text",
                )}
              >
                {option.short}
              </button>
            );
          })}
        </div>
      </div>
      {error !== null && performance === null ? (
        <ErrorState message={toProblem(error).detail} onRetry={retry} />
      ) : performance === null ? (
        <Skeleton className="h-56 w-full" />
      ) : curve.length === 0 ? (
        <p className="flex h-56 items-center justify-center text-sm text-text-muted">
          La courbe commence au premier relevé de fin de journée.
        </p>
      ) : (
        <ValueCurve
          points={curve}
          currency={currency}
          label={`Valeur, ${chosenName.toLowerCase()}`}
        />
      )}
    </section>
  );
}
