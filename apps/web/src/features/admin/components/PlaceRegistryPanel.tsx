import type { AdminPlaceResponse } from "@/shared/lib/api/generated/market-engine";
import { formatNumber } from "@/shared/i18n/format";
import { toProblem } from "@/shared/lib/api/problem";
import { Card } from "@/shared/ui/Card";
import { DataTable, type DataTableColumn } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { usePlaceRegistryAdmin } from "../hooks/usePlaceRegistryAdmin";

const COLUMNS: DataTableColumn<AdminPlaceResponse>[] = [
  { key: "mic", header: "Code MIC", render: (row) => row.mic, sortValue: (row) => row.mic },
  { key: "name", header: "Place", render: (row) => row.name, sortValue: (row) => row.name },
  {
    key: "country",
    header: "Pays",
    render: (row) => row.countryCode,
    sortValue: (row) => row.countryCode,
  },
  {
    key: "market",
    header: "Au catalogue",
    render: (row) => row.marketCode ?? "—",
    sortValue: (row) => row.marketCode ?? "",
  },
  {
    key: "public",
    header: "Au public",
    render: (row) => (row.hasData ? "Oui" : "Non, aucune donnée"),
    sortValue: (row) => (row.hasData ? 1 : 0),
  },
];

/**
 * Le registre complet des places (EXT-66) : le public ne voit que celles qui ont des données
 * (instruments au catalogue ou indice suivi) ; toutes restent ici, pour les imports.
 */
export function PlaceRegistryPanel() {
  const { places, isLoading, error, retry } = usePlaceRegistryAdmin();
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
  const shown = places.filter((place) => place.hasData).length;
  return (
    <Card
      title="Registre des places"
      description={`${formatNumber(String(places.length), 0)} places au registre, dont ${formatNumber(String(shown), 0)} au public.`}
    >
      <DataTable
        caption="Registre des places"
        columns={COLUMNS}
        rows={places}
        getRowId={(row) => row.mic}
        emptyState={
          <EmptyState
            title="Registre vide"
            description="Le registre se construit avec la commande de construction du catalogue."
            image="carte-du-monde-1689"
          />
        }
        pageSize={25}
      />
    </Card>
  );
}
