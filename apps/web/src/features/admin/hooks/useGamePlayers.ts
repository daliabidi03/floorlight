import { useQueryClient } from "@tanstack/react-query";

import {
  getListGamePlayersQueryKey,
  useListGamePlayers,
} from "@/shared/lib/api/generated/core-api";
import {
  getGetGamePlayerLevelsQueryKey,
  getGetGameRoomQueryKey,
  getListManagedGameLevelsQueryKey,
  type LevelSettingsRequest,
  useGetGamePlayerLevels,
  useListManagedGameLevels,
  useResetGameProgress,
  useSetGameLevelAccess,
  useUpdateGameLevel,
} from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";

/** Chaque joueur : son compte, ses leçons lues et sa Salle des jeux (EXT-48). */
export function useGamePlayers() {
  const list = useListGamePlayers();
  return {
    players: list.data?.status === 200 ? list.data.data : null,
    isLoading: list.isPending,
    error: list.error,
    retry: () => void list.refetch(),
  };
}

/** Les niveaux, leurs réglages et ceux de leur scénario (EXT-49). */
export function useManagedGameLevels() {
  const list = useListManagedGameLevels();
  return {
    levels: list.data?.status === 200 ? list.data.data : null,
    isLoading: list.isPending,
    error: list.error,
    retry: () => void list.refetch(),
  };
}

/** Les niveaux d'un joueur tels qu'il les voit, et les choix faits pour lui. */
export function useGamePlayerLevels(playerId: string | null) {
  const query = useGetGamePlayerLevels(playerId ?? "", { query: { enabled: playerId !== null } });
  return {
    player: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending && playerId !== null,
    error: query.error,
    retry: () => void query.refetch(),
  };
}

/**
 * Régler un niveau, ouvrir ou fermer un niveau pour un joueur, remettre sa progression à zéro :
 * tout est vérifié et audité par le serveur ; les listes concernées se relisent ensuite.
 */
export function useGameRoomChanges() {
  const queryClient = useQueryClient();
  const refresh = (playerId?: string) => {
    void queryClient.invalidateQueries({ queryKey: getListManagedGameLevelsQueryKey() });
    void queryClient.invalidateQueries({ queryKey: getListGamePlayersQueryKey() });
    void queryClient.invalidateQueries({ queryKey: getGetGameRoomQueryKey() });
    if (playerId !== undefined) {
      void queryClient.invalidateQueries({ queryKey: getGetGamePlayerLevelsQueryKey(playerId) });
    }
  };
  const update = useUpdateGameLevel({
    mutation: {
      onSuccess: () => {
        refresh();
      },
    },
  });
  const access = useSetGameLevelAccess({
    mutation: {
      onSuccess: (_, { playerId }) => {
        refresh(playerId);
      },
    },
  });
  const reset = useResetGameProgress({
    mutation: {
      onSuccess: (_, { playerId }) => {
        refresh(playerId);
      },
    },
  });
  const error = update.error ?? access.error ?? reset.error;
  return {
    updateLevel: (levelCode: string, settings: LevelSettingsRequest, onDone: () => void) => {
      update.mutate({ levelCode, data: settings }, { onSuccess: onDone });
    },
    setAccess: (playerId: string, levelCode: string, isOpen: boolean | null) => {
      access.mutate({ playerId, levelCode, data: { isOpen } });
    },
    resetProgress: (playerId: string, onDone: () => void) => {
      reset.mutate({ playerId }, { onSuccess: onDone });
    },
    isSaving: update.isPending || access.isPending || reset.isPending,
    problem: error === null ? null : toProblem(error).detail,
    clear: () => {
      update.reset();
      access.reset();
      reset.reset();
    },
  };
}
