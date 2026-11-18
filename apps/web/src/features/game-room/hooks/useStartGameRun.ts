import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";

import {
  getGetGameRoomQueryKey,
  type StartGameRunRequestDurationMinutes,
  useStartGameRun as useStartGameRunMutation,
} from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";

import { gameRunPath } from "../utils/game-room-paths";

/** Jouer un niveau ouvert, puis aller à la partie ; un niveau fermé est expliqué. */
export function useStartGameRun() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const mutation = useStartGameRunMutation({
    mutation: {
      onSuccess: (response) => {
        if (response.status === 201) {
          void queryClient.invalidateQueries({ queryKey: getGetGameRoomQueryKey() });
          void navigate(gameRunPath(response.data.id));
        }
      },
    },
  });
  return {
    start: (levelCode: string, durationMinutes: StartGameRunRequestDurationMinutes = null) => {
      mutation.mutate({ levelCode, data: { durationMinutes } });
    },
    startingCode: mutation.isPending ? mutation.variables.levelCode : null,
    problem: mutation.error === null ? null : toProblem(mutation.error).detail,
  };
}
