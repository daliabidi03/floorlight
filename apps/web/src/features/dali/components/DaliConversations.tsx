import { useState } from "react";

import { toProblem } from "@/shared/lib/api/problem";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useDaliConversations } from "../hooks/useDaliConversations";
import { DaliConversationRow } from "./DaliConversationRow";

/**
 * Mes conversations avec Dali (EXT-116) : la plus récente d'abord. Elles ne sont lues que par
 * leur titulaire ; l'administration n'en voit que des compteurs.
 */
export function DaliConversations({
  currentId,
  onResume,
  onCurrentDeleted,
}: {
  currentId: string | null;
  onResume: (conversationId: string) => void;
  /** La conversation à l'écran vient d'être supprimée : le panneau en recommence une. */
  onCurrentDeleted: () => void;
}) {
  const {
    conversations,
    listProblem,
    retry,
    rename,
    remove,
    exportOne,
    isChanging,
    actionProblem,
  } = useDaliConversations({ isEnabled: true });
  const [exportProblem, setExportProblem] = useState<string | null>(null);
  const problem = actionProblem ?? exportProblem;
  if (listProblem !== null) {
    return <ErrorState message={listProblem} onRetry={retry} />;
  }
  if (conversations === null) {
    return (
      <div aria-busy="true" className="flex flex-col gap-2">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    );
  }
  if (conversations.length === 0) {
    return (
      <p className="text-sm text-text-muted">
        Aucune conversation pour l&apos;instant. Chaque question posée à Dali s&apos;y range.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      {problem !== null && (
        <p role="alert" className="text-sm text-loss-text">
          {problem}
        </p>
      )}
      <ul aria-label="Mes conversations avec Dali" className="flex flex-col gap-1">
        {conversations.map((conversation) => (
          <DaliConversationRow
            key={conversation.id}
            conversation={conversation}
            isCurrent={conversation.id === currentId}
            isChanging={isChanging}
            onResume={() => {
              onResume(conversation.id);
            }}
            onRename={(title) => {
              rename(conversation.id, title);
            }}
            onDelete={() => {
              remove(conversation.id);
              if (conversation.id === currentId) {
                onCurrentDeleted();
              }
            }}
            onExport={() => {
              setExportProblem(null);
              exportOne(conversation.id).catch((error: unknown) => {
                setExportProblem(toProblem(error).detail);
              });
            }}
          />
        ))}
      </ul>
      <p className="text-xs text-text-muted">Visibles par vous seul ; chiffrées sur le serveur.</p>
    </div>
  );
}
