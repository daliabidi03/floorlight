import { useQueryClient } from "@tanstack/react-query";

import {
  type CompetitionRequest,
  getGetCompetitionLeaderboardQueryKey,
  getGetCompetitionQueryKey,
  getListCompetitionsQueryKey,
  getListPortfoliosQueryKey,
  useAnnounceToCompetition,
  useArchiveCompetition,
  useCreateCompetition,
  useGetCompetitionLeaderboard,
  useJoinCompetition,
  usePublishCompetition,
  useListCompetitions,
  useUpdateCompetition,
} from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";

/** Un classement en direct se relit chaque minute ; figé, il ne change plus. */
const LIVE_REFRESH_MS = 60_000;

/** Les concours de l'Arène (FOR-06), avec mon inscription ; archivés compris pour qui les gère. */
export function useCompetitions() {
  const query = useListCompetitions();
  return {
    competitions: query.data?.status === 200 ? query.data.data : null,
    isFetched: query.isFetched,
    error: query.error,
    retry: () => void query.refetch(),
  };
}

/** Un concours et son classement ajusté au risque (ADR-026 D2), relu chaque minute tant qu'il vit. */
export function useLeaderboard(competitionId: string) {
  const query = useGetCompetitionLeaderboard(competitionId, {
    query: {
      retry: false,
      refetchInterval: (current) => {
        const data = current.state.data;
        return data?.status === 200 && !data.data.isFinal ? LIVE_REFRESH_MS : false;
      },
    },
  });
  return {
    leaderboard: query.data?.status === 200 ? query.data.data : null,
    error: query.error,
    retry: () => void query.refetch(),
  };
}

/** Après une inscription ou un changement, la liste, le concours et son classement se relisent. */
function useCompetitionRefresh() {
  const queryClient = useQueryClient();
  return (competitionId: string | null) => {
    void queryClient.invalidateQueries({ queryKey: getListCompetitionsQueryKey() });
    if (competitionId !== null) {
      void queryClient.invalidateQueries({ queryKey: getGetCompetitionQueryKey(competitionId) });
      void queryClient.invalidateQueries({
        queryKey: getGetCompetitionLeaderboardQueryKey(competitionId),
      });
    }
  };
}

/** S'inscrire : un portefeuille dédié s'ouvre, qui rejoint aussi la liste de mes portefeuilles. */
export function useJoinCompetitionAction() {
  const queryClient = useQueryClient();
  const refresh = useCompetitionRefresh();
  const join = useJoinCompetition({
    mutation: {
      onSuccess: (_response, { competitionId }) => {
        refresh(competitionId);
        void queryClient.invalidateQueries({ queryKey: getListPortfoliosQueryKey() });
      },
    },
  });
  return {
    join: (competitionId: string) => {
      join.mutate({ competitionId });
    },
    joiningId: join.isPending ? join.variables.competitionId : null,
    problem: join.error === null ? null : toProblem(join.error).detail,
  };
}

/** Écrire, modifier ou archiver un concours (ADR-026 D4) : permission `competition:manage`. */
export function useCompetitionChanges(onSaved: () => void) {
  const refresh = useCompetitionRefresh();
  const create = useCreateCompetition({
    mutation: {
      onSuccess: () => {
        refresh(null);
        onSaved();
      },
    },
  });
  const update = useUpdateCompetition({
    mutation: {
      onSuccess: (_response, { competitionId }) => {
        refresh(competitionId);
        onSaved();
      },
    },
  });
  const archive = useArchiveCompetition({
    mutation: {
      onSuccess: (_response, { competitionId }) => {
        refresh(competitionId);
        onSaved();
      },
    },
  });
  const error = create.error ?? update.error ?? archive.error;
  return {
    save: (request: CompetitionRequest, competitionId: string | null) => {
      if (competitionId === null) {
        create.mutate({ data: request });
      } else {
        update.mutate({ competitionId, data: request });
      }
    },
    archive: (competitionId: string) => {
      archive.mutate({ competitionId });
    },
    isSaving: create.isPending || update.isPending || archive.isPending,
    problem: error === null ? null : toProblem(error).detail,
    reset: () => {
      create.reset();
      update.reset();
      archive.reset();
    },
  };
}

/** Publier un brouillon, écrire une annonce (EXT-156) : permission `competition:manage`. */
export function useCompetitionNotices() {
  const refresh = useCompetitionRefresh();
  const publish = usePublishCompetition({
    mutation: {
      onSuccess: (_response, { competitionId }) => {
        refresh(competitionId);
      },
    },
  });
  const announce = useAnnounceToCompetition({
    mutation: {
      onSuccess: (_response, { competitionId }) => {
        refresh(competitionId);
      },
    },
  });
  const error = publish.error ?? announce.error;
  return {
    publish: (competitionId: string) => {
      publish.mutate({ competitionId });
    },
    publishingId: publish.isPending ? publish.variables.competitionId : null,
    announce: (competitionId: string, message: string, onDone: () => void) => {
      announce.mutate({ competitionId, data: { message } }, { onSuccess: onDone });
    },
    isAnnouncing: announce.isPending,
    problem: error === null ? null : toProblem(error).detail,
  };
}
