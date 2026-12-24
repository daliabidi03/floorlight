import { useIsFetching, useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";

import { formatTime } from "@/shared/i18n/format";
import { Button } from "@/shared/ui/Button";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";

import { useDashboardPeriod } from "../hooks/useDashboardPeriod";
import { DASHBOARD_PERIODS, type DashboardPeriod } from "../utils/dashboard-period";

/**
 * La barre commune des tableaux de bord (EXT-201) : la période, l'heure de la dernière mise à jour
 * des données affichées, et « Actualiser », qui relit toutes les cases de la page.
 */
export function DashboardToolbar({ hasPeriod = true }: { hasPeriod?: boolean }) {
  const [period, choose] = useDashboardPeriod();
  const queryClient = useQueryClient();
  // Relu à chaque fin de lecture : l'heure de la plus récente réponse affichée
  const fetching = useIsFetching();
  const latest = queryClient
    .getQueryCache()
    .getAll()
    .reduce((newest, query) => Math.max(newest, query.state.dataUpdatedAt), 0);
  const updatedAt = latest === 0 ? null : new Date(latest);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      {hasPeriod && (
        <SegmentedControl<DashboardPeriod>
          label="Période"
          value={period}
          onChange={choose}
          options={DASHBOARD_PERIODS.map(({ code, label }) => ({ value: code, label }))}
        />
      )}
      <div className="ml-auto flex items-center gap-3 text-xs text-text-muted">
        {updatedAt !== null && (
          <span>
            Mis à jour à{" "}
            <time dateTime={updatedAt.toISOString()} className="font-numeric text-text">
              {formatTime(updatedAt)}
            </time>
          </span>
        )}
        <Button
          variant="secondary"
          size="sm"
          disabled={fetching > 0}
          onClick={() => {
            void queryClient.invalidateQueries({ type: "active" });
          }}
        >
          <RefreshCw size={14} aria-hidden="true" />
          {fetching > 0 ? "Actualisation…" : "Actualiser"}
        </Button>
      </div>
    </div>
  );
}
