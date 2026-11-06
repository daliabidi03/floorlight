import { RefreshCw } from "lucide-react";

import type { DataFeed, DataRefreshResponse } from "@/shared/lib/api/generated/market-engine";
import { formatDateTime } from "@/shared/i18n/format";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Button } from "@/shared/ui/Button";
import { useToastStore } from "@/shared/ui/toast-store";

import { useDataRefreshes } from "../hooks/useDataSources";

const FEEDS: Record<DataFeed, { name: string; content: string }> = {
  NEWS: { name: "Actualités", content: "tous les flux" },
  OFFICIAL_DATA: { name: "Données officielles", content: "courbes, indicateurs, calendriers" },
};

function stateSentence(refresh: DataRefreshResponse, timezone: string): string {
  if (refresh.requestedAt === null) {
    return "Jamais relancée à la main.";
  }
  if (refresh.handledAt === null) {
    return "Demandée : part dans la minute.";
  }
  return `Relancée le ${formatDateTime(refresh.handledAt, timezone)}.`;
}

/**
 * Relancer une mise à jour (ADM-02, ADR-035) : sans attendre le prochain passage. La demande est
 * inscrite au journal d'audit, et le processus de collecte la prend dans la minute.
 */
export function DataRefreshButtons() {
  const { refreshes, request, isRequesting } = useDataRefreshes();
  const timezone = usePreferencesStore((state) => state.timezone);
  const notify = useToastStore((state) => state.notify);
  const relaunch = (feed: DataFeed) => {
    request(feed)
      .then(() => {
        notify({
          tone: "success",
          title: "Mise à jour relancée",
          description: `${FEEDS[feed].name} : la collecte part dans la minute.`,
        });
      })
      .catch((error: unknown) => {
        notify({ tone: "error", title: "Action refusée", description: toProblem(error).detail });
      });
  };
  return (
    <ul className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-2">
      {refreshes.map((refresh) => (
        <li
          key={refresh.feed}
          className="flex items-center justify-between gap-3 rounded-field border border-border p-3"
        >
          <span className="flex min-w-0 flex-col">
            <span className="font-medium text-text">{FEEDS[refresh.feed].name}</span>
            <span className="text-sm text-text-muted">{FEEDS[refresh.feed].content}</span>
            <span className="text-xs text-text-muted">{stateSentence(refresh, timezone)}</span>
          </span>
          <Button
            variant="secondary"
            size="sm"
            icon={<RefreshCw size={16} aria-hidden="true" />}
            aria-label={`Relancer : ${FEEDS[refresh.feed].name}`}
            disabled={isRequesting}
            onClick={() => {
              relaunch(refresh.feed);
            }}
          >
            Relancer
          </Button>
        </li>
      ))}
    </ul>
  );
}
