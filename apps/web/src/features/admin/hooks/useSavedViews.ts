import { useQueryClient } from "@tanstack/react-query";

import {
  getListMySavedViewsQueryKey,
  type ListMySavedViewsScreen,
  type SavedViewResponse,
  useDeleteMyView,
  useListMySavedViews,
  useSaveMyView,
} from "@/shared/lib/api/generated/core-api";

/**
 * Mes vues enregistrées d'un écran d'administration (ADR-022 D11) : relues après chaque
 * enregistrement ou effacement.
 */
export function useSavedViews(screen: ListMySavedViewsScreen) {
  const queryClient = useQueryClient();
  const queryKey = getListMySavedViewsQueryKey({ screen });
  const list = useListMySavedViews({ screen });
  const refresh = () => queryClient.invalidateQueries({ queryKey });
  const save = useSaveMyView({ mutation: { onSuccess: refresh } });
  const remove = useDeleteMyView({ mutation: { onSuccess: refresh } });
  const views: SavedViewResponse[] = list.data?.status === 200 ? list.data.data : [];
  return {
    views,
    isLoading: list.isPending,
    error: list.error,
    /** L'erreur (nom déjà pris, limite atteinte) est rendue par `saveError`. */
    save: (name: string, state: Record<string, unknown>, onSaved: () => void) => {
      save.mutate({ data: { screen, name, state } }, { onSuccess: onSaved });
    },
    isSaving: save.isPending,
    saveError: save.error,
    remove: (viewId: string) => {
      remove.mutate({ viewId });
    },
  };
}
