import { useQueryClient } from "@tanstack/react-query";

import {
  getGetMyNotificationPreferencesQueryKey,
  type PreferenceChangeChannel,
  type PreferenceChangeType,
  type PreferenceResponse,
  useGetMyNotificationPreferences,
  useUpdateMyNotificationPreferences,
} from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { useToastStore } from "@/shared/ui/toast-store";

interface NotificationPreferences {
  preferences: PreferenceResponse[] | null;
  isLoading: boolean;
  isError: boolean;
  retry: () => void;
  change: (type: PreferenceChangeType, channel: PreferenceChangeChannel) => void;
  isSaving: boolean;
}

/** Le choix de chaque type (EXT-54) : enregistré dès qu'il change, appliqué par le serveur. */
export function useNotificationPreferences(): NotificationPreferences {
  const queryClient = useQueryClient();
  const notify = useToastStore((state) => state.notify);
  const query = useGetMyNotificationPreferences();
  const update = useUpdateMyNotificationPreferences({
    mutation: {
      onSuccess: (response) => {
        queryClient.setQueryData(getGetMyNotificationPreferencesQueryKey(), response);
        notify({ tone: "success", title: "Préférence enregistrée" });
      },
      onError: (error) => {
        notify({
          tone: "error",
          title: "Préférence non enregistrée",
          description: toProblem(error).detail,
        });
      },
    },
  });
  return {
    preferences: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    isError: query.isError,
    retry: () => void query.refetch(),
    change: (type, channel) => {
      update.mutate({ data: { preferences: [{ type, channel }] } });
    },
    isSaving: update.isPending,
  };
}
