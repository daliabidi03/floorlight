import { useState } from "react";

import type { AdminDataSourceResponse } from "@/shared/lib/api/generated/market-engine";
import { formatDateTime, formatNumber } from "@/shared/i18n/format";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { normalizeForSearch } from "@/shared/lib/search-text";
import { Card } from "@/shared/ui/Card";
import { DataTable, type DataTableColumn } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { FilterPills } from "@/shared/ui/FilterPills";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TextField } from "@/shared/ui/TextField";

import { useDataSources } from "../hooks/useDataSources";
import { SOURCE_KIND_LABELS } from "../utils/instrument-admin";
import { DataRefreshButtons } from "./DataRefreshButtons";
import { DataSourceModal } from "./DataSourceModal";
import { SourceStateMark } from "./SourceStateMark";

const PAGE_SIZE = 10;

/** Recherche dans le code, le nom et la licence : « yahoo », « bct », « cc by »… */
function matchesSource(source: AdminDataSourceResponse, query: string): boolean {
  const needle = normalizeForSearch(query);
  return (
    needle === "" ||
    [source.code, source.name, source.licence].some((text) =>
      normalizeForSearch(text).includes(needle),
    )
  );
}

/** Les natures présentes, dans l'ordre de leurs libellés, chacune avec son nombre de sources. */
function kindCounts(sources: AdminDataSourceResponse[]): { kind: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const source of sources) {
    counts.set(source.kind, (counts.get(source.kind) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([kind, count]) => ({ kind, count }))
    .sort((first, second) => kindLabel(first.kind).localeCompare(kindLabel(second.kind), "fr"));
}

function kindLabel(kind: string): string {
  return SOURCE_KIND_LABELS[kind] ?? kind;
}

/**
 * Sources de données citées sous les chiffres (ADM-02, règle d'or 6 ; B3 ADR-022 D14) : nature,
 * lien, licence et dernière récupération ; recherche et natures en pilules qui disent combien de
 * sources elles donnent.
 */
export function DataSourcesPanel() {
  const { sources, isLoading, error, retry } = useDataSources();
  const timezone = usePreferencesStore((state) => state.timezone);
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<string | null>(null);

  if (isLoading) {
    return <Skeleton className="h-96 w-full" />;
  }
  if (error !== null || sources === null) {
    const problem = toProblem(error);
    return (
      <ErrorState message={problem.detail} correlationId={problem.correlationId} onRetry={retry} />
    );
  }

  const columns: DataTableColumn<AdminDataSourceResponse>[] = [
    {
      key: "source",
      header: "Source",
      sortValue: (source) => source.name,
      render: (source) => (
        <span className="flex flex-col">
          <span className="font-medium text-text">{source.name}</span>
          <span className="font-numeric text-sm text-text-muted">
            {source.code} · {kindLabel(source.kind)}
          </span>
          {source.url !== null && (
            <a
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
              className="max-w-xs truncate text-xs text-accent-text underline"
            >
              {source.url}
            </a>
          )}
        </span>
      ),
    },
    {
      key: "licence",
      header: "Licence",
      render: (source) => <span className="block max-w-md min-w-56">{source.licence}</span>,
    },
    {
      key: "state",
      header: "État",
      sortValue: (source) => source.state,
      render: (source) => (
        <span className="flex flex-col gap-0.5">
          <SourceStateMark state={source.state} />
          <span className="max-w-48 text-xs text-text-muted">{source.cadence}</span>
        </span>
      ),
    },
    {
      key: "retrieved",
      header: "Récupérée le",
      sortValue: (source) => source.retrievedAt ?? "",
      render: (source) =>
        source.retrievedAt === null ? (
          <span className="text-text-muted">Sans objet</span>
        ) : (
          <span className="font-numeric whitespace-nowrap">
            {formatDateTime(source.retrievedAt, timezone)}
          </span>
        ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (source) => <DataSourceModal source={source} />,
    },
  ];

  const matching = sources.filter((source) => matchesSource(source, query));
  const shown = matching.filter((source) => kind === null || source.kind === kind);

  return (
    <Card
      title="Sources de données"
      description="Chaque chiffre affiché cite sa source : son nom, son lien et sa licence viennent d'ici."
    >
      <DataRefreshButtons />
      <div className="mb-4 flex flex-col gap-3">
        <div className="flex flex-col gap-3">
          <TextField
            label="Rechercher une source"
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
            }}
            placeholder="Code, nom ou licence : YAHOO, BCT, CC BY…"
            maxLength={80}
            className="min-w-0 sm:max-w-md"
          />
          <FilterPills
            label="Nature de la source"
            value={kind}
            allOption={{ label: "Toutes", count: matching.length }}
            options={kindCounts(matching).map((item) => ({
              value: item.kind,
              label: kindLabel(item.kind),
              count: item.count,
            }))}
            onChange={setKind}
          />
        </div>
        <p role="status" className="text-sm text-text-muted">
          {formatNumber(String(shown.length), 0)}{" "}
          {shown.length > 1 ? "sources affichées" : "source affichée"} sur{" "}
          {formatNumber(String(sources.length), 0)}
        </p>
      </div>
      <DataTable
        caption="Sources de données citées"
        columns={columns}
        rows={shown}
        getRowId={(source) => source.code}
        pageSize={PAGE_SIZE}
        emptyState={
          <EmptyState
            title="Aucune source"
            description="Les sources apparaissent avec le premier import ou la première collecte de données (task data:import)."
          />
        }
      />
    </Card>
  );
}
