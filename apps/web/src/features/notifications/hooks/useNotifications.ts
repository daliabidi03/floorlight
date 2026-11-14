import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect } from "react";

import {
  getCountMyUnreadNotificationsQueryKey,
  getListMyNotificationsQueryKey,
  type ListMyNotificationsParams,
  type NotificationPageResponse,
  useCountMyUnreadNotifications,
  useListMyNotifications,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
} from "@/shared/lib/api/generated/core-api";
import { subscribeRealtime } from "@/shared/lib/realtime/realtime-client";
import { useToastStore } from "@/shared/ui/toast-store";

import { parseNotificationMessage } from "../utils/notification-message";

/** Les listes et le compteur sont relus ensemble : une notification change les deux. */
function useRefreshNotifications() {
  const queryClient = useQueryClient();
  return useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: getListMyNotificationsQueryKey() });
    void queryClient.invalidateQueries({ queryKey: getCountMyUnreadNotificationsQueryKey() });
  }, [queryClient]);
}

/** Le nombre de non lues de la cloche ; « null » tant qu'il n'est pas lu. */
export function useUnreadCount(): number | null {
  const query = useCountMyUnreadNotifications();
  return query.data?.status === 200 ? query.data.data.unreadCount : null;
}

/**
 * Les notifications en temps réel (/user/queue/notifications) : le compteur et les listes sont relus,
 * et un message discret dit ce qui vient d'arriver, sauf s'il est déjà affiché. Monté une seule fois,
 * par la cloche.
 */
export function useNotificationStream() {
  const refresh = useRefreshNotifications();
  const notify = useToastStore((state) => state.notify);
  useEffect(
    () =>
      subscribeRealtime("/user/queue/notifications", (body) => {
        const message = parseNotificationMessage(body);
        if (message !== null) {
          refresh();
          // Un fait déjà annoncé à l'écran (le ticket dit « Ordre exécuté ») ne l'est pas deux fois
          const isAlreadyShown = useToastStore
            .getState()
            .toasts.some((toast) => message.title.startsWith(toast.title));
          if (!isAlreadyShown) {
            notify({
              tone: "info",
              title: message.summary ?? message.title,
              description: message.body,
            });
          }
        }
      }),
    [refresh, notify],
  );
}

interface NotificationList {
  page: NotificationPageResponse | null;
  isLoading: boolean;
  isError: boolean;
  retry: () => void;
}

/** @param isEnabled faux tant que le panneau de la cloche est fermé : rien n'est lu pour rien */
export function useNotificationList(
  params: ListMyNotificationsParams,
  isEnabled = true,
): NotificationList {
  const query = useListMyNotifications(params, { query: { enabled: isEnabled } });
  return {
    page: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    isError: query.isError,
    retry: () => void query.refetch(),
  };
}

/** « Marquer comme lu » et « Tout marquer comme lu » ; un échec le dit. */
export function useNotificationActions() {
  const refresh = useRefreshNotifications();
  const notify = useToastStore((state) => state.notify);
  const onError = () => {
    notify({
      tone: "error",
      title: "Notification non marquée comme lue",
      description: "Réessayez.",
    });
  };
  const markOne = useMarkNotificationRead({ mutation: { onSuccess: refresh, onError } });
  const markAll = useMarkAllNotificationsRead({ mutation: { onSuccess: refresh, onError } });
  return {
    markRead: (notificationId: string) => {
      markOne.mutate({ notificationId });
    },
    markAllRead: () => {
      markAll.mutate();
    },
    isMarkingAll: markAll.isPending,
  };
}
