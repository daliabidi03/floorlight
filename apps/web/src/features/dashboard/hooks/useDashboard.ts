import { useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";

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
 * changement. L'écran change tout de suite ; les enregistrements partent un par un, le dernier état
 * voulu en dernier (deux changements rapides ne peuvent pas arriver dans le désordre) ; si un
 * enregistrement échoue, l'écran revient au dernier état enregistré.
 */
export function useDashboard() {
  const queryClient = useQueryClient();
  const notify = useToastStore((state) => state.notify);
  const query = useGetMyDashboard();
  const dashboard = query.data?.status === 200 ? query.data.data : null;
  const key = getGetMyDashboardQueryKey();
  const replace = useReplaceMyDashboard();
  const reset = useResetMyDashboard();
  const isSending = useRef(false);
  const waiting = useRef<WidgetCode[] | null>(null);
  const confirmed = useRef<DashboardResponse | null>(null);
  if (dashboard !== null && confirmed.current === null) {
    confirmed.current = dashboard;
  }

  function show(next: DashboardResponse) {
    queryClient.setQueryData(key, { data: next, status: 200, headers: new Headers() });
  }

  function failed(error: unknown) {
    waiting.current = null;
    if (confirmed.current !== null) {
      show(confirmed.current);
    }
    notify({
      tone: "error",
      title: "Tableau de bord non enregistré",
      description: toProblem(error).detail,
    });
  }

  function send(widgets: WidgetCode[]) {
    isSending.current = true;
    replace.mutate(
      { data: { widgets } },
      {
        onSuccess: (response) => {
          confirmed.current = response.data;
          if (waiting.current === null) {
            show(response.data);
          }
        },
        onError: failed,
        onSettled: () => {
          isSending.current = false;
          const next = waiting.current;
          waiting.current = null;
          if (next !== null) {
            send(next);
          }
        },
      },
    );
  }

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
      if (isSending.current) {
        waiting.current = widgets;
      } else {
        send(widgets);
      }
    },
    restoreDefault: () => {
      reset.mutate(undefined, {
        onSuccess: (response) => {
          confirmed.current = response.data;
          show(response.data);
        },
        onError: failed,
      });
    },
  };
}
