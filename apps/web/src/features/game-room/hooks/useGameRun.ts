import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

import { useScenarioRun } from "@/features/scenarios/hooks/useScenarioRun";
import { getGetGameRoomLeaderboardQueryKey } from "@/shared/lib/api/generated/core-api";
import {
  getGetGameRoomQueryKey,
  getGetGameRunQueryKey,
  useGetGameRun,
} from "@/shared/lib/api/generated/market-engine";

import { PLAYING } from "../utils/game-labels";

/**
 * Une partie de niveau et sa partie de scénario. La partie de niveau est relue à chaque séance
 * jouée : sa perte depuis le plus haut suit la partie, et le jugement arrive avec la dernière
 * séance ; jugée, la Salle des jeux et son classement sont relus (niveau suivant ouvert, score,
 * rang : le résumé du classement, lu avant la partie, ne doit pas rester en cache, EXT-239).
 */
export function useGameRun(gameRunId: string) {
  const queryClient = useQueryClient();
  const query = useGetGameRun(gameRunId);
  const run = query.data?.status === 200 ? query.data.data : null;
  const scenarioRunId = run?.scenarioRunId ?? "";
  const play = useScenarioRun(scenarioRunId, scenarioRunId !== "");
  const step = play.run?.step ?? null;
  const lastStep = useRef<number | null>(null);
  useEffect(() => {
    if (step === null) {
      return;
    }
    if (lastStep.current !== null && lastStep.current !== step) {
      void queryClient.invalidateQueries({ queryKey: getGetGameRunQueryKey(gameRunId) });
    }
    lastStep.current = step;
  }, [step, gameRunId, queryClient]);
  const isJudged = run !== null && run.status !== PLAYING;
  useEffect(() => {
    if (isJudged) {
      void queryClient.invalidateQueries({ queryKey: getGetGameRoomQueryKey() });
      void queryClient.invalidateQueries({ queryKey: getGetGameRoomLeaderboardQueryKey() });
    }
  }, [isJudged, queryClient]);
  return {
    run,
    play,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
