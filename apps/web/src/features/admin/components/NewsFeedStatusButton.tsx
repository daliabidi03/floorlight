import { Archive, ArchiveRestore } from "lucide-react";

import type { NewsFeedResponse } from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { useToastStore } from "@/shared/ui/toast-store";

import { useChangeFeedStatus } from "../hooks/useNewsFeeds";

/** Archiver un flux (plus lu, titres retirés du fil) ou le réactiver : réversible, audité. */
export function NewsFeedStatusButton({ feed }: { feed: NewsFeedResponse }) {
  const change = useChangeFeedStatus();
  const notify = useToastStore((state) => state.notify);
  const willArchive = feed.isActive;

  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={change.isPending}
      icon={
        willArchive ? (
          <Archive size={16} aria-hidden="true" />
        ) : (
          <ArchiveRestore size={16} aria-hidden="true" />
        )
      }
      aria-label={`${willArchive ? "Archiver" : "Réactiver"} ${feed.code}`}
      onClick={() => {
        change.mutate(
          { code: feed.code, data: { isActive: !willArchive, version: feed.version } },
          {
            onSuccess: () => {
              notify({
                tone: "success",
                title: willArchive ? "Flux archivé" : "Flux réactivé",
                description: willArchive
                  ? `${feed.publisher} : plus lu, ses titres sont retirés du fil.`
                  : `${feed.publisher} : lu à la prochaine collecte, ses titres reviennent.`,
              });
            },
            onError: (error) => {
              notify({
                tone: "error",
                title: "Action refusée",
                description: toProblem(error).detail,
              });
            },
          },
        );
      }}
    >
      {willArchive ? "Archiver" : "Réactiver"}
    </Button>
  );
}
