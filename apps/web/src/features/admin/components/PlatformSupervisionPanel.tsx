import { formatTime } from "@/shared/i18n/format";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { ErrorState } from "@/shared/ui/ErrorState";
import { FoldedPanel } from "@/shared/ui/FoldedPanel";
import { Skeleton } from "@/shared/ui/Skeleton";

import {
  SUPERVISION_REFRESH_INTERVAL_MS,
  usePlatformSupervision,
} from "../hooks/usePlatformSupervision";
import { DatabaseHealthCard } from "./DatabaseHealthCard";
import { ServiceMetricsCard } from "./ServiceMetricsCard";
import { SlowQueriesCard } from "./SlowQueriesCard";
import { SourceStatusList } from "./SourceStatusList";

const MILLISECONDS_PER_SECOND = 1000;

/** Mesures des services, sources de données et base, relues toutes les 10 secondes (ADM-12). */
export function PlatformSupervisionPanel() {
  const { supervision, isLoading, error, retry } = usePlatformSupervision();
  const timezone = usePreferencesStore((state) => state.timezone);
  if (isLoading) {
    return (
      <div aria-busy="true" className="flex flex-col gap-3">
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }
  if (error !== null || supervision === null) {
    return (
      <ErrorState
        message={toProblem(error).detail}
        correlationId={toProblem(error).correlationId}
        onRetry={retry}
      />
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <ServiceMetricsCard metrics={supervision.metrics} />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 xl:items-start">
        <FoldedPanel
          title={`Sources de données · ${supervision.sources.filter((source) => source.state !== "OK").length} à vérifier`}
          mountsOnOpen
        >
          <SourceStatusList sources={supervision.sources} />
        </FoldedPanel>
        <DatabaseHealthCard database={supervision.database} />
      </div>
      <FoldedPanel title="Examiner les requêtes SQL lentes" mountsOnOpen>
        <SlowQueriesCard database={supervision.database} />
      </FoldedPanel>
      <p className="text-xs text-text-muted">
        Relevé à {formatTime(new Date(supervision.checkedAt), timezone)}, relu toutes les{" "}
        {SUPERVISION_REFRESH_INTERVAL_MS / MILLISECONDS_PER_SECOND} secondes. Historique détaillé :
        tableau Grafana « Floorlight — Santé de la plateforme ».
      </p>
    </div>
  );
}
