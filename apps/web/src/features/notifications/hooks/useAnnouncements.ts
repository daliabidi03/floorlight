import { useQueryClient } from "@tanstack/react-query";

import {
  type AnnouncementRequest,
  type AnnouncementResponse,
  getListAnnouncementsQueryKey,
  useListAnnouncements,
  useSendAnnouncement,
} from "@/shared/lib/api/generated/core-api";
import { type ProblemDetails, toProblem } from "@/shared/lib/api/problem";
import { successOf } from "@/shared/lib/api/success";

interface Announcements {
  history: AnnouncementResponse[] | null;
  isLoading: boolean;
  isError: boolean;
  retry: () => void;
  send: (request: AnnouncementRequest) => Promise<AnnouncementResponse | null>;
  isSending: boolean;
  problem: ProblemDetails | null;
}

/** Les annonces de l'administration (EXT-55) : envoyer, relire l'historique. */
export function useAnnouncements(): Announcements {
  const queryClient = useQueryClient();
  const query = useListAnnouncements();
  const send = useSendAnnouncement({
    mutation: {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getListAnnouncementsQueryKey() }),
    },
  });
  return {
    history: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    isError: query.isError,
    retry: () => void query.refetch(),
    send: async (request) => {
      try {
        return successOf(await send.mutateAsync({ data: request })).data;
      } catch {
        // Le refus est lu dans l'état de la mutation et affiché sous le formulaire
        return null;
      }
    },
    isSending: send.isPending,
    problem: send.isError ? toProblem(send.error) : null,
  };
}
