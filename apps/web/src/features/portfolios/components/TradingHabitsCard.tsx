import type { ReactNode } from "react";

import { toProblem } from "@/shared/lib/api/problem";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { MoreDetails } from "@/shared/ui/MoreDetails";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TermLabel } from "@/shared/ui/TermLabel";

import { usePortfolioDebrief } from "../hooks/usePortfolioDebrief";
import {
  type HabitVerdict,
  dispositionSentence,
  missingStopLossSentence,
  overtradingSentence,
  VERDICT_LABELS,
} from "../utils/debrief";

interface HabitRowProps {
  name: ReactNode;
  verdict: HabitVerdict;
  sentence: string;
}

/** Une habitude : son nom, un verdict écrit en toutes lettres, et le chiffre qui le fonde. */
function HabitRow({ name, verdict, sentence }: HabitRowProps) {
  return (
    <li className="flex flex-col gap-1 border-t border-border py-3 first:border-t-0 first:pt-0 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
      <div className="min-w-0">
        <p className="text-sm font-medium text-text">{name}</p>
        <p className="text-sm text-text-muted">{sentence}</p>
      </div>
      <p
        className={
          verdict === "DETECTED"
            ? "shrink-0 text-sm font-medium text-warning-text"
            : "shrink-0 text-sm text-text-muted"
        }
      >
        {VERDICT_LABELS[verdict]}
      </p>
    </li>
  );
}

/**
 * Le coach de débriefing (EXT-03) : trois habitudes lues dans les positions fermées, chacune selon
 * une règle écrite (F-EXT-05 à F-EXT-07). Sous le minimum de positions, il ne conclut rien.
 */
export function TradingHabitsCard({ portfolioId }: { portfolioId: string }) {
  const { debrief, isLoading, error, retry } = usePortfolioDebrief(portfolioId);
  return (
    <Card
      title="Vos habitudes de trading"
      description="Ce que disent vos positions fermées. Chaque position se détaille avec « Comprendre »."
    >
      {isLoading && <Skeleton className="h-32 w-full" />}
      {error !== null && <ErrorState message={toProblem(error).detail} onRetry={retry} />}
      {debrief !== null && debrief.habits.reviewedPositions === 0 && (
        <EmptyState
          title="Aucune position fermée pour l'instant"
          description="Dès que vous revendez une position, le coach vous explique ce qui s'est passé."
        />
      )}
      {debrief !== null && debrief.habits.reviewedPositions > 0 && (
        <div className="flex flex-col gap-3">
          <ul>
            <HabitRow
              name={<TermLabel label="Sur-trading" code="overtrading" />}
              verdict={debrief.habits.overtrading.verdict}
              sentence={overtradingSentence(debrief.habits.overtrading)}
            />
            <HabitRow
              name={<TermLabel label="Effet de disposition" code="disposition-effect" />}
              verdict={debrief.habits.disposition.verdict}
              sentence={dispositionSentence(debrief.habits.disposition)}
            />
            <HabitRow
              name={<TermLabel label="Absence de stop-loss" code="stop-loss" />}
              verdict={debrief.habits.missingStopLoss.verdict}
              sentence={missingStopLossSentence(debrief.habits.missingStopLoss)}
            />
          </ul>
          <MoreDetails label="Comment ces habitudes sont lues">
            <p className="text-sm text-text-muted">
              Les 100 dernières positions fermées au plus. Sur-trading : 10 positions fermées en 7
              jours, ou, dès 5 positions, 30 % des gains avant frais partis en frais. Effet de
              disposition : dès 3 gains et 3 pertes, des pertes gardées au moins 1,5 fois plus
              longtemps. Stop-loss : dès 3 positions, au moins la moitié sans stop-loss ni stop
              suiveur.
            </p>
          </MoreDetails>
        </div>
      )}
    </Card>
  );
}
