import { useQueryClient } from "@tanstack/react-query";

import {
  getListCompetitionsQueryKey,
  getListPortfoliosQueryKey,
  type PrivateCompetitionRequest,
  useJoinPrivateCompetition,
  useOpenPrivateCompetition,
} from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";

/** Concours privés entre amis (EXT-244) : en ouvrir un, ou entrer avec un code reçu. */
export function usePrivateCompetitions(onDone: () => void) {
  const queryClient = useQueryClient();
  const onSuccess = () => {
    void queryClient.invalidateQueries({ queryKey: getListCompetitionsQueryKey() });
    void queryClient.invalidateQueries({ queryKey: getListPortfoliosQueryKey() });
    onDone();
  };
  const open = useOpenPrivateCompetition({ mutation: { onSuccess } });
  const join = useJoinPrivateCompetition({ mutation: { onSuccess } });
  return {
    open: (request: PrivateCompetitionRequest) => {
      open.mutate({ data: request });
    },
    isOpening: open.isPending,
    openProblem: open.error === null ? null : toProblem(open.error).detail,
    join: (code: string) => {
      join.mutate({ data: { code } });
    },
    isJoining: join.isPending,
    joinProblem: join.error === null ? null : toProblem(join.error).detail,
    resetOpen: open.reset,
  };
}
