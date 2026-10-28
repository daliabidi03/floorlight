import { useQueryClient } from "@tanstack/react-query";

import {
  type DashboardResponse,
  getGetMyDashboardQueryKey,
  useGetMyDashboard,
  useReplaceMyDashboard,
  useResetMyDashboard,
} from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { useToastStore } from "@/shared/ui/toast-store";

import type { WidgetCode } from "../utils/dashboard-layout";

/**
 * Tableau de bord de l'utilisateur (UI-02) : ses widgets, enregistrés par le serveur à chaque
 * changement. L'écran change tout de suite ; si l'enregistrement échoue, il revient en arrière.
 */
export function useDashboard() {
  const queryClient = useQueryClient();
  const notify = useToastStore((state) => state.notify);
  const query = useGetMyDashboard();
  const dashboard = query.data?.status === 200 ? query.data.data : null;
  const key = getGetMyDashboardQueryKey();

  function show(next: DashboardResponse) {
    queryClient.setQueryData(key, { data: next, status: 200, headers: new Headers() });
  }

  function failed(previous: DashboardResponse | null, error: unknown) {
    if (previous !== null) {
      show(previous);
    }
    notify({
      tone: "error",
      title: "Tableau de bord non enregistré",
      description: toProblem(error).detail,
    });
  }

  const replace = useReplaceMyDashboard();
  const reset = useResetMyDashboard();

  return {
    dashboard,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
    isSaving: replace.isPending || reset.isPending,
    save: (widgets: WidgetCode[]) => {
      if (dashboard === null) {
        return;
      }
      const labels = new Map(dashboard.available.map((widget) => [widget.code, widget.label]));
      show({
        ...dashboard,
        isDefault: false,
        widgets: widgets.map((code) => ({ code, label: labels.get(code) ?? code })),
      });
      replace.mutate(
        { data: { widgets } },
        {
          onSuccess: (response) => {
            show(response.data);
          },
          onError: (error) => {
            failed(dashboard, error);
          },
        },
      );
    },
    restoreDefault: () => {
      reset.mutate(undefined, {
        onSuccess: (response) => {
          show(response.data);
        },
        onError: (error) => {
          failed(dashboard, error);
        },
      });
    },
  };
}
