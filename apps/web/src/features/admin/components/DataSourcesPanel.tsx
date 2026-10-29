import { useState } from "react";

import type { AdminDataSourceResponse } from "@/shared/lib/api/generated/market-engine";
import { formatDateTime } from "@/shared/i18n/format";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { normalizeForSearch } from "@/shared/lib/search-text";
import { Card } from "@/shared/ui/Card";
import { DataTable, type DataTableColumn } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TextField } from "@/shared/ui/TextField";

import { useDataSources } from "../hooks/useDataSources";
import { SOURCE_KIND_LABELS } from "../utils/instrument-admin";
import { DataSourceModal } from "./DataSourceModal";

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

/**
 * Sources de données citées sous les chiffres (ADM-02, règle d'or 6) : nature, lien, licence et
 * dernière récupération.
 */
export function DataSourcesPanel() {
  const { sources, isLoading, error, retry } = useDataSources();
  const timezone = usePreferencesStore((state) => state.timezone);
  const [query, setQuery] = useState("");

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
          <span className="font-numeric text-xs text-text-muted">
            {source.code} · {SOURCE_KIND_LABELS[source.kind] ?? source.kind}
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
      render: (source) => <span className="block max-w-md">{source.licence}</span>,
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

  return (
    <Card title="Sources de données">
      <p className="mb-4 text-sm text-text-muted">
        Chaque chiffre affiché cite sa source : son nom, son lien et sa licence viennent d'ici.
      </p>
      <div className="mb-4 max-w-md">
        <TextField
          label="Rechercher une source"
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
          }}
          placeholder="Code, nom ou licence : YAHOO, BCT, CC BY…"
        />
      </div>
      <DataTable
        caption="Sources de données citées"
        columns={columns}
        rows={sources.filter((source) => matchesSource(source, query))}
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
