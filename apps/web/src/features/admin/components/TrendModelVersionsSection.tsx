import { useState } from "react";

import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Pagination } from "@/shared/ui/Pagination";
import { SelectField } from "@/shared/ui/SelectField";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useTrendModels } from "../hooks/useTrendModels";
import { VERSIONS_PER_PAGE, versionsInOrder } from "../utils/model-versions";
import { TrendModelVersionsTable } from "./TrendModelVersionsTable";

/** La valeur du filtre qui montre tous les instruments. */
const ALL_SYMBOLS = "";

/**
 * Les versions entraînées des modèles de tendance (ADM-07, EXT-243 A.2 n° 9) : un seul tableau
 * paginé, les versions actives en tête, filtrable par instrument. Lues à l'ouverture de leur onglet
 * seulement : le catalogue complet n'est plus lu au premier affichage de la page.
 */
export function TrendModelVersionsSection({
  symbol,
  onSymbolChange,
}: {
  /** L'instrument filtré, vide pour tous (gardé dans l'adresse par la page). */
  symbol: string;
  onSymbolChange: (symbol: string) => void;
}) {
  const { models, error, retry } = useTrendModels();
  const [page, setPage] = useState(0);
  if (models === null) {
    return error === null ? (
      <Skeleton className="h-96 w-full" />
    ) : (
      <ErrorState message="Les modèles sont indisponibles pour le moment." onRetry={retry} />
    );
  }
  if (models.length === 0) {
    return (
      <Card title="Versions entraînées">
        <EmptyState
          title="Aucun modèle entraîné"
          description="Choisissez un instrument dans « Entraîner » et lancez le premier entraînement : sa première version deviendra active."
        />
      </Card>
    );
  }
  const symbols = [...new Set(models.map((model) => model.symbol))].sort();
  const isFiltered = symbol !== ALL_SYMBOLS && symbols.includes(symbol);
  const ordered = versionsInOrder(
    isFiltered ? models.filter((model) => model.symbol === symbol) : models,
  );
  const pageCount = Math.ceil(ordered.length / VERSIONS_PER_PAGE);
  const shownPage = Math.min(page, pageCount - 1);
  const shown = ordered.slice(shownPage * VERSIONS_PER_PAGE, (shownPage + 1) * VERSIONS_PER_PAGE);
  const caption = isFiltered ? `Versions des modèles de ${symbol}` : "Versions entraînées";
  return (
    <Card
      title="Versions entraînées"
      description={`${String(ordered.length)} version${ordered.length > 1 ? "s" : ""}, les actives en tête`}
    >
      <div className="flex flex-col gap-4">
        <div className="max-w-xs">
          <SelectField
            label="Instrument"
            value={isFiltered ? symbol : ALL_SYMBOLS}
            options={[
              { value: ALL_SYMBOLS, label: `Tous (${String(symbols.length)})` },
              ...symbols.map((value) => ({ value, label: value })),
            ]}
            onChange={(event) => {
              setPage(0);
              onSymbolChange(event.target.value);
            }}
          />
        </div>
        <TrendModelVersionsTable models={shown} caption={caption} />
        {pageCount > 1 && (
          <Pagination
            page={shownPage}
            pageCount={pageCount}
            totalCount={ordered.length}
            itemLabel="versions"
            onPageChange={setPage}
          />
        )}
      </div>
    </Card>
  );
}
