import { useMemo, useState } from "react";

import { formatDateTime } from "@/shared/i18n/format";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { FilterPills } from "@/shared/ui/FilterPills";
import { Notice } from "@/shared/ui/Notice";
import { PageHeader } from "@/shared/ui/PageHeader";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TableToolbar } from "@/shared/ui/TableToolbar";
import { TextField } from "@/shared/ui/TextField";

import { useAdminResults } from "../hooks/useAdminResults";
import {
  ownerText,
  RESULT_MODULES,
  type ResultModule,
  type ResultRow,
  RESULT_PERIODS,
  type ResultPeriod,
  periodStart,
  resultKey,
} from "../utils/admin-results";

/**
 * Résultats des simulations (ADM-08, ADR-039 D1) : tout ce qui a été calculé sur la plateforme, par
 * qui et quand. Un résultat ne se crée ni ne se modifie : c'est une trace, figée telle que montrée
 * à son auteur. Seul son auteur le rouvre : l'administration voit qu'il existe, pas son contenu.
 */
export function ResultsPage() {
  const [query, setQuery] = useState("");
  const [moduleChoice, setModuleChoice] = useState<ResultModule | null>(null);
  const { rows, missing, isLoading, retry } = useAdminResults(query);
  const [period, setPeriod] = useState<ResultPeriod>("all");
  // Le début de la période ne bouge qu'avec le choix : la liste ne change pas toute seule
  const start = useMemo(() => periodStart(period, new Date()), [period]);
  const inPeriod = rows.filter((row) => start === null || row.createdAt >= start);
  const shown = inPeriod.filter((row) => moduleChoice === null || row.module === moduleChoice);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Résultats des simulations"
        description="Les 200 plus récents de chaque module."
      />
      {missing.map((item) => (
        <Notice key={item.module} tone="warning" title={`Résultats manquants : ${item.module}`}>
          <span className="flex flex-wrap items-center gap-3">
            {item.detail}
            <Button variant="secondary" size="sm" onClick={retry}>
              Réessayer
            </Button>
          </span>
        </Notice>
      ))}
      {/* La liste des résultats et sa recherche : l'objet principal (EXT-243, partie C) */}
      <div className="min-w-0" data-primary>
        <Card>
          <div className="mb-4 flex flex-col gap-4">
            <TableToolbar
              search={
                <TextField
                  label="Chercher un résultat"
                  placeholder="KO, Récession, Tarif…"
                  value={query}
                  className="min-w-0 flex-1"
                  onChange={(event) => {
                    setQuery(event.target.value);
                  }}
                />
              }
              filters={
                <SegmentedControl
                  label="Période"
                  value={period}
                  options={RESULT_PERIODS}
                  onChange={setPeriod}
                />
              }
            />
            <FilterPills<ResultModule>
              label="Module"
              value={moduleChoice}
              onChange={setModuleChoice}
              allOption={{ label: "Tous", count: inPeriod.length }}
              options={RESULT_MODULES.map((value) => ({
                value,
                label: value,
                count: inPeriod.filter((row) => row.module === value).length,
              }))}
            />
          </div>
          {isLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : (
            <DataTable<ResultRow>
              caption="Résultats de la plateforme"
              rows={shown}
              getRowId={resultKey}
              csvFileName="resultats-de-la-plateforme.csv"
              hasCardsOnPhone
              pageSize={20}
              emptyState={
                <EmptyState
                  title="Aucun résultat"
                  description="Rien ne correspond : essayez un autre mot, ou un autre module."
                />
              }
              columns={[
                {
                  key: "name",
                  header: "Résultat",
                  render: (row) => <span className="font-medium">{row.name}</span>,
                  sortValue: (row) => row.name,
                  csvValue: (row) => row.name,
                },
                {
                  key: "date",
                  header: "Calculé le",
                  render: (row) => (
                    <span className="font-numeric whitespace-nowrap">
                      {formatDateTime(row.createdAt)}
                    </span>
                  ),
                  sortValue: (row) => row.createdAt,
                  csvValue: (row) => row.createdAt,
                },
                {
                  key: "kind",
                  header: "Type",
                  render: (row) => row.kindLabel,
                  sortValue: (row) => row.kindLabel,
                  csvValue: (row) => row.kindLabel,
                },
                {
                  key: "module",
                  header: "Module",
                  render: (row) => row.module,
                  csvValue: (row) => row.module,
                },
                {
                  key: "owner",
                  header: "Auteur",
                  render: ownerText,
                  sortValue: ownerText,
                  csvValue: ownerText,
                },
              ]}
            />
          )}
        </Card>
      </div>
    </div>
  );
}
