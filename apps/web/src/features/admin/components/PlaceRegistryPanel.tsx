import { useState } from "react";

import { PlaceStateMark } from "@/features/markets/components/PlaceStateMark";
import { countryName } from "@/features/markets/utils/place-registry";
import { formatNumber } from "@/shared/i18n/format";
import { toProblem } from "@/shared/lib/api/problem";
import { Card } from "@/shared/ui/Card";
import { DataTable, type DataTableColumn } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TableToolbar } from "@/shared/ui/TableToolbar";
import { TextField } from "@/shared/ui/TextField";

import { type RegistryRow, usePlaceRegistryAdmin } from "../hooks/usePlaceRegistryAdmin";

type Shown = "all" | "open" | "hidden";
const SHOWN_OPTIONS: { value: Shown; label: string }[] = [
  { value: "all", label: "Toutes" },
  { value: "open", label: "En séance" },
  { value: "hidden", label: "Hors public" },
];
const UNKNOWN = <span className="text-text-muted">—</span>;

const COLUMNS: DataTableColumn<RegistryRow>[] = [
  {
    key: "mic",
    header: "MIC",
    render: (row) => <span className="font-numeric">{row.mic}</span>,
    sortValue: (row) => row.mic,
  },
  {
    key: "name",
    header: "Place",
    render: (row) => (
      <span className="flex min-w-40 flex-col">
        <span>{row.name}</span>
        <span className="text-xs text-text-muted">{countryName(row.countryCode)}</span>
      </span>
    ),
    sortValue: (row) => row.name,
  },
  {
    key: "session",
    header: "Séance",
    render: (row) => <PlaceStateMark state={row.sessionState} />,
    sortValue: (row) => row.sessionState ?? "",
  },
  {
    key: "hours",
    header: "Heures locales",
    render: (row) =>
      row.hours === null ? (
        UNKNOWN
      ) : (
        <span className="font-numeric whitespace-nowrap">{row.hours}</span>
      ),
    sortValue: (row) => row.hours ?? "",
  },
  {
    key: "timezone",
    header: "Fuseau",
    render: (row) =>
      row.timezone === null ? UNKNOWN : <span className="font-numeric">{row.timezone}</span>,
    sortValue: (row) => row.timezone ?? "",
  },
  {
    key: "public",
    header: "Public",
    render: (row) => (row.hasData ? "Oui" : <span title="Aucune donnée">Non</span>),
    sortValue: (row) => (row.hasData ? 1 : 0),
  },
];

function plain(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

function isShown(row: RegistryRow, query: string, shown: Shown): boolean {
  const text = plain(`${row.mic} ${row.name} ${row.city} ${countryName(row.countryCode)}`);
  return (
    text.includes(plain(query.trim())) &&
    (shown !== "open" || row.sessionState === "OPEN") &&
    (shown !== "hidden" || !row.hasData)
  );
}

/**
 * Le registre complet des places (EXT-66) : le public ne voit que celles qui ont des données
 * (instruments au catalogue ou indice suivi) ; toutes restent ici, pour les imports.
 */
export function PlaceRegistryPanel() {
  const { places, isLoading, error, retry } = usePlaceRegistryAdmin();
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState<Shown>("all");
  if (error !== null) {
    return (
      <ErrorState
        message={toProblem(error).detail}
        correlationId={toProblem(error).correlationId}
        onRetry={retry}
      />
    );
  }
  if (isLoading || places === null) {
    return <Skeleton className="h-96 w-full" />;
  }
  const publicCount = places.filter((place) => place.hasData).length;
  return (
    <Card
      title="Registre des places"
      description={`${formatNumber(String(places.length), 0)} places au registre, dont ${formatNumber(String(publicCount), 0)} au public.`}
    >
      <div className="flex flex-col gap-4">
        <TableToolbar
          search={
            <TextField
              label="Rechercher une place"
              type="search"
              value={query}
              maxLength={50}
              placeholder="Code MIC, nom, ville ou pays"
              onChange={(event) => {
                setQuery(event.target.value);
              }}
              className="min-w-0 flex-1"
            />
          }
          filters={
            <SegmentedControl
              label="Places affichées"
              value={shown}
              options={SHOWN_OPTIONS}
              onChange={setShown}
            />
          }
        />
        <DataTable
          caption="Registre des places"
          columns={COLUMNS}
          rows={places.filter((place) => isShown(place, query, shown))}
          getRowId={(row) => row.mic}
          emptyState={
            <EmptyState
              title="Aucune place ne correspond"
              description="Essayez un autre mot, ou affichez toutes les places."
            />
          }
          pageSize={25}
          hasCardsOnPhone
        />
      </div>
    </Card>
  );
}
