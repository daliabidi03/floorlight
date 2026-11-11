import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { useParams } from "react-router";

import { toProblem } from "@/shared/lib/api/problem";
import { DataBadge } from "@/shared/ui/DataBadge";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Notice } from "@/shared/ui/Notice";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useScenarioRun } from "../hooks/useScenarioRun";
import { useStartScenarioRun } from "../hooks/useStartScenarioRun";
import { SCENARIOS_PATH } from "../utils/scenario-paths";
import { DebriefSection } from "./DebriefSection";
import { ScenarioDuelCard } from "./ScenarioDuelCard";
import { NewsFeed } from "./NewsFeed";
import { PositionsCard } from "./PositionsCard";
import { RunCandlesChart } from "./RunCandlesChart";
import { RunCharts } from "./RunCharts";
import { RunStatusCard } from "./RunStatusCard";
import { ScenarioOrderForm } from "./ScenarioOrderForm";
import { TradesCard } from "./TradesCard";

const AI_PERMISSION = "ai:use";

/**
 * Une partie de scénario (FOR-05) : où l'on en est, les nouvelles, le portefeuille, les ordres et
 * les graphiques jusqu'à la séance jouée ; le débriefing à la dernière séance.
 */
export function ScenarioRunPage() {
  const { runId = "" } = useParams();
  const game = useScenarioRun(runId);
  const replay = useStartScenarioRun();
  const { hasPermission } = useCurrentUser();
  const canUseAi = hasPermission(AI_PERMISSION);
  const run = game.run;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={run === null ? "Scénario de marché" : run.scenario.title}
        backLink={{ to: SCENARIOS_PATH, label: "Tous les scénarios" }}
        badges={
          run === null ? undefined : (
            <DataBadge kind={(run.scenario.history ?? null) === null ? "simulated" : "replay"} />
          )
        }
        description={run === null ? undefined : `Objectif : ${run.scenario.objective.text}`}
      />
      {game.error !== null && run === null && (
        <ErrorState message={toProblem(game.error).detail} onRetry={game.retry} />
      )}
      {run === null && game.error === null && <Skeleton className="h-96" />}
      {run !== null && (
        <>
          {run.debrief !== null && (
            <DebriefSection
              run={run}
              debrief={run.debrief}
              onReplay={() => {
                replay.start(run.scenario.code);
              }}
              isReplaying={replay.startingCode !== null}
            />
          )}
          {run.debrief !== null && (run.scenario.history ?? null) !== null && canUseAi && (
            <ScenarioDuelCard runId={run.id} />
          )}
          {game.moveProblem !== null && (
            <Notice tone="warning" title="Coup refusé">
              {game.moveProblem}
            </Notice>
          )}
          <RunStatusCard
            run={run}
            isMoving={game.isMoving}
            hasProblem={game.moveProblem !== null}
            onAdvance={game.advance}
          />
          <RunCandlesChart run={run} />
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <NewsFeed run={run} />
            {run.status === "IN_PROGRESS" ? (
              <ScenarioOrderForm
                run={run}
                isMoving={game.isMoving}
                onOrder={game.placeOrder}
                onCancel={game.cancelOrders}
              />
            ) : (
              <PositionsCard run={run} />
            )}
          </div>
          {run.status === "IN_PROGRESS" && <PositionsCard run={run} />}
          <RunCharts run={run} />
          <TradesCard run={run} />
        </>
      )}
    </div>
  );
}
