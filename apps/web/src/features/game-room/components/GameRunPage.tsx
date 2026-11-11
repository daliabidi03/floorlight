import { useParams } from "react-router";

import { NewsFeed } from "@/features/scenarios/components/NewsFeed";
import { PositionsCard } from "@/features/scenarios/components/PositionsCard";
import { RunCandlesChart } from "@/features/scenarios/components/RunCandlesChart";
import { RunCharts } from "@/features/scenarios/components/RunCharts";
import { RunStatusCard } from "@/features/scenarios/components/RunStatusCard";
import { ScenarioOrderForm } from "@/features/scenarios/components/ScenarioOrderForm";
import { TradesCard } from "@/features/scenarios/components/TradesCard";
import { formatRate } from "@/shared/i18n/format";
import { toProblem } from "@/shared/lib/api/problem";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Notice } from "@/shared/ui/Notice";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useGameRun } from "../hooks/useGameRun";
import { useStartGameRun } from "../hooks/useStartGameRun";
import { natureBadgeOf, PLAYING } from "../utils/game-labels";
import { GAME_ROOM_PATH } from "../utils/game-room-paths";
import { DrawdownMeter } from "./DrawdownMeter";
import { LevelReportCard } from "./LevelReportCard";
import { PlayerToolsCard } from "./PlayerToolsCard";

/**
 * Une partie de niveau (EXT-39 à EXT-41) : la partie de scénario ordinaire (mêmes ordres, même
 * modèle d'exécution que le trading), la contrainte de perte suivie séance après séance, les
 * outils du joueur, puis le rapport de fin de niveau.
 */
export function GameRunPage() {
  const { gameRunId = "" } = useParams();
  const { run, play, error, retry } = useGameRun(gameRunId);
  const starting = useStartGameRun();
  const scenario = play.run;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={run === null ? "Partie de niveau" : run.levelTitle}
        backLink={{ to: GAME_ROOM_PATH, label: "Salle des jeux" }}
        badges={run === null ? undefined : <DataBadge kind={natureBadgeOf(run.nature)} />}
        description={
          run === null
            ? undefined
            : `Finir en gain, sans perdre plus de ${formatRate(run.maxDrawdownAllowed, 0)} depuis le plus haut.`
        }
      />
      {error !== null && run === null && (
        <ErrorState message={toProblem(error).detail} onRetry={retry} />
      )}
      {play.error !== null && scenario === null && (
        <ErrorState message={toProblem(play.error).detail} onRetry={play.retry} />
      )}
      {(run === null || scenario === null) && error === null && play.error === null && (
        <Skeleton className="h-96" />
      )}
      {starting.problem !== null && (
        <Notice tone="warning" title="Niveau non ouvert">
          {starting.problem}
        </Notice>
      )}
      {run !== null && run.status !== PLAYING && (
        <LevelReportCard run={run} onStart={starting.start} startingCode={starting.startingCode} />
      )}
      {run !== null && scenario !== null && (
        <>
          {play.moveProblem !== null && (
            <Notice tone="warning" title="Coup refusé">
              {play.moveProblem}
            </Notice>
          )}
          {run.status === PLAYING && (
            <Card>
              <DrawdownMeter drawdown={run.drawdownSoFar} allowed={run.maxDrawdownAllowed} />
            </Card>
          )}
          <RunStatusCard
            run={scenario}
            isMoving={play.isMoving}
            hasProblem={play.moveProblem !== null}
            onAdvance={play.advance}
          />
          <RunCandlesChart run={scenario} />
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <NewsFeed run={scenario} />
            {scenario.status === "IN_PROGRESS" ? (
              <ScenarioOrderForm
                run={scenario}
                isMoving={play.isMoving}
                onOrder={play.placeOrder}
                onCancel={play.cancelOrders}
              />
            ) : (
              <PositionsCard run={scenario} />
            )}
          </div>
          {scenario.status === "IN_PROGRESS" && <PositionsCard run={scenario} />}
          <PlayerToolsCard
            gameRunId={run.id}
            assets={scenario.scenario.assets}
            step={scenario.step}
          />
          <RunCharts run={scenario} />
          <TradesCard run={scenario} />
        </>
      )}
    </div>
  );
}
