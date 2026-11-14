import { useQueryClient } from "@tanstack/react-query";

import {
  getGetDaliConversationQueryKey,
  getGetDaliConversationQueryOptions,
  getListDaliConversationsQueryKey,
  useDeleteDaliConversation,
  useListDaliConversations,
  useRenameDaliConversation,
} from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { downloadBlob } from "@/shared/lib/download";
import { usePreferencesStore } from "@/shared/lib/preferences-store";

import { conversationFileName, conversationText } from "../utils/conversation-export";

/**
 * Mes conversations avec Dali (EXT-116) : la liste, la plus récente d'abord, et ce qu'on en fait —
 * renommer, supprimer, exporter en texte. Chaque changement relit la liste.
 */
export function useDaliConversations({ isEnabled }: { isEnabled: boolean }) {
  const queryClient = useQueryClient();
  const timezone = usePreferencesStore((state) => state.timezone);
  const list = useListDaliConversations({ query: { enabled: isEnabled } });
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: getListDaliConversationsQueryKey() });
  const rename = useRenameDaliConversation({
    mutation: {
      onSuccess: (_response, variables) => {
        void refresh();
        void queryClient.invalidateQueries({
          queryKey: getGetDaliConversationQueryKey(variables.conversationId),
        });
      },
    },
  });
  const remove = useDeleteDaliConversation({ mutation: { onSuccess: () => void refresh() } });
  const actionError = rename.error ?? remove.error;
  return {
    conversations: list.data?.status === 200 ? list.data.data : null,
    listProblem: list.error === null ? null : toProblem(list.error).detail,
    retry: () => void list.refetch(),
    rename: (conversationId: string, title: string) => {
      rename.mutate({ conversationId, data: { title } });
    },
    remove: (conversationId: string) => {
      remove.mutate({ conversationId });
    },
    /** Télécharge la conversation en Markdown, relue sur le serveur telle qu'elle est gardée. */
    exportOne: async (conversationId: string) => {
      const response = await queryClient.query(getGetDaliConversationQueryOptions(conversationId));
      downloadBlob(
        conversationFileName(response.data.conversation.title),
        new Blob([conversationText(response.data, timezone)], { type: "text/markdown" }),
      );
    },
    isChanging: rename.isPending || remove.isPending,
    actionProblem: actionError === null ? null : toProblem(actionError).detail,
  };
}
