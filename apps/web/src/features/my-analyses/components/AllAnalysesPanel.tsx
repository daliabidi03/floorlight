import { Ban, CircleCheck, CircleX, Clock, LoaderCircle } from "lucide-react";
import { Link, useSearchParams } from "react-router";

import { formatDate } from "@/shared/i18n/format";
import { Button } from "@/shared/ui/Button";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { SelectField } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";

import {
  ANALYSIS_STATUSES,
  ANALYSIS_TYPES,
  type AnalysisEntry,
  type AnalysisStatus,
  type AnalysisType,
  filterAnalyses,
} from "../utils/analysis-index";
import { ANALYSIS_URL_PARAMS, filtersOf, PERIODS } from "../utils/analysis-url-filters";
import { entryKeyOf } from "../utils/analysis-preview";

const STATUS_ICONS: Record<AnalysisStatus, { Icon: typeof Clock; className: string }> = {
  DONE: { Icon: CircleCheck, className: "text-gain-text" },
  QUEUED: { Icon: Clock, className: "text-text-muted" },
  RUNNING: { Icon: LoaderCircle, className: "text-info-text" },
  FAILED: { Icon: CircleX, className: "text-loss-text" },
  CANCELLED: { Icon: Ban, className: "text-text-muted" },
};
interface AllAnalysesPanelProps {
  entries: AnalysisEntry[];
  onOpenPrediction: (id: string) => void;
  onOpenAssetAnalysis: (id: string) => void;
  /** La ligne dont l'aperçu est ouvert à côté de la liste (EXT-234), ou null. */
  previewedKey?: string | null;
  onPreview?: (key: string) => void;
}

/**
 * Toutes mes analyses (EXT-30) : une liste, des filtres par type, statut, période et instrument,
 * le statut lisible de chaque calcul, la réouverture du résultat et l'export de la sélection.
 */
export function AllAnalysesPanel({
  entries,
  onOpenPrediction,
  onOpenAssetAnalysis,
  previewedKey = null,
  onPreview,
}: AllAnalysesPanelProps) {
  const [params, setParams] = useSearchParams();
  const filters = filtersOf(params);
  const shown = filterAnalyses(entries, filters, new Date());
  const presentTypes = (Object.keys(ANALYSIS_TYPES) as AnalysisType[]).filter((type) =>
    entries.some((entry) => entry.type === type),
  );
  const isFiltered = Object.values(filters).some((value) => value !== "");

  function setFilter(key: keyof typeof ANALYSIS_URL_PARAMS, value: string) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value === "") {
          next.delete(ANALYSIS_URL_PARAMS[key]);
        } else {
          next.set(ANALYSIS_URL_PARAMS[key], value);
        }
        return next;
      },
      { replace: true },
    );
  }

  function clearFilters() {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        Object.values(ANALYSIS_URL_PARAMS).forEach((param) => {
          next.delete(param);
        });
        return next;
      },
      { replace: true },
    );
  }

  function title(entry: AnalysisEntry) {
    const { reopen } = entry;
    if (reopen.kind === "link") {
      return (
        <Link to={reopen.to} className="font-medium text-text underline-offset-4 hover:underline">
          {entry.title}
        </Link>
      );
    }
    if (reopen.kind === "none") {
      return <span className="font-medium text-text">{entry.title}</span>;
    }
    return (
      <button
        type="button"
        className="text-left font-medium text-text underline-offset-4 hover:underline"
        onClick={() => {
          if (reopen.kind === "prediction") {
            onOpenPrediction(reopen.id);
          } else {
            onOpenAssetAnalysis(reopen.id);
          }
        }}
      >
        {entry.title}
      </button>
    );
  }

  return (
    // Les filtres suivent la largeur de la liste (EXT-234) : quatre de front quand elle a la place
    <div className="@container flex flex-col gap-4">
      {/* La recherche d'abord, puis les filtres (EXT-236) : deux de front dans la colonne,
          trois quand elle a la place */}
      <div
        role="group"
        aria-label="Filtres des analyses"
        className="grid gap-3 @xs:grid-cols-2 @3xl:grid-cols-3"
      >
        <div className="@xs:col-span-2 @3xl:col-span-3">
          <TextField
            label="Instrument ou titre"
            type="search"
            value={filters.text}
            maxLength={60}
            placeholder="KO, Hausse des taux…"
            onChange={(event) => {
              setFilter("text", event.target.value);
            }}
          />
        </div>
        <SelectField
          label="Type"
          value={filters.type}
          onChange={(event) => {
            setFilter("type", event.target.value);
          }}
          options={[
            { value: "", label: "Tous les types" },
            ...presentTypes.map((type) => ({ value: type, label: ANALYSIS_TYPES[type] })),
          ]}
        />
        <SelectField
          label="Statut"
          value={filters.status}
          onChange={(event) => {
            setFilter("status", event.target.value);
          }}
          options={[
            { value: "", label: "Tous les statuts" },
            ...(Object.keys(ANALYSIS_STATUSES) as AnalysisStatus[]).map((status) => ({
              value: status,
              label: ANALYSIS_STATUSES[status],
            })),
          ]}
        />
        <SelectField
          label="Période"
          className="@xs:col-span-2 @3xl:col-span-1"
          value={filters.days}
          onChange={(event) => {
            setFilter("days", event.target.value);
          }}
          options={PERIODS}
        />
      </div>
      <DataTable
        caption="Toutes mes analyses"
        rows={shown}
        getRowId={entryKeyOf}
        csvFileName="mes-analyses"
        hasCardsOnPhone
        csvOnlyColumns={[
          { header: "Date", value: (entry) => entry.at },
          { header: "Type", value: (entry) => ANALYSIS_TYPES[entry.type] },
          { header: "Instrument", value: (entry) => entry.instrument ?? "" },
          { header: "Statut", value: (entry) => ANALYSIS_STATUSES[entry.status] },
        ]}
        emptyState={
          isFiltered ? (
            <EmptyState
              title="Aucune analyse ne correspond"
              description="Retirez un filtre pour voir les autres."
              action={
                <Button variant="secondary" onClick={clearFilters}>
                  Retirer les filtres
                </Button>
              }
            />
          ) : (
            <EmptyState
              title="Aucune analyse pour l'instant"
              description="Vos backtests, prédictions et stress tests arrivent ici."
              action={
                <Link to="/strategies" className="font-medium text-accent-text underline">
                  Tester une stratégie
                </Link>
              }
            />
          )
        }
        columns={[
          {
            key: "title",
            header: "Analyse",
            // Une ligne dense (EXT-236) : le titre, puis le type et l'instrument, puis le statut ;
            // dans le CSV, chacun reste une colonne à part
            render: (entry) => {
              const { Icon, className } = STATUS_ICONS[entry.status];
              // L'analyse ouverte à droite : un filet émeraude à gauche de sa ligne (EXT-236)
              const isOpen = entryKeyOf(entry) === previewedKey;
              return (
                <span
                  className={
                    isOpen
                      ? "-ml-2 flex flex-col gap-0.5 border-l-2 border-gain py-1 pl-2 font-semibold"
                      : "-ml-2 flex flex-col gap-0.5 border-l-2 border-transparent py-1 pl-2"
                  }
                >
                  {title(entry)}
                  <span className="text-xs text-text-muted">
                    {ANALYSIS_TYPES[entry.type]}
                    {entry.instrument !== null && (
                      <>
                        {" · "}
                        <span className="font-numeric">{entry.instrument}</span>
                      </>
                    )}
                    {" · "}
                    <span className="font-numeric">{formatDate(entry.at)}</span>
                  </span>
                  <span className={`inline-flex items-center gap-1 text-xs ${className}`}>
                    <Icon size={12} aria-hidden="true" />
                    {ANALYSIS_STATUSES[entry.status]}
                    {entry.isSynthetic && <DataBadge kind="synthetic" />}
                  </span>
                  {entry.detail !== null && entry.status !== "DONE" && (
                    <span className="text-xs text-text-muted">{entry.detail}</span>
                  )}
                </span>
              );
            },
            sortValue: (entry) => entry.title,
            csvValue: (entry) => entry.title,
          },
          ...(onPreview === undefined
            ? []
            : [
                {
                  key: "preview",
                  header: "Aperçu",
                  render: (entry: AnalysisEntry) => {
                    const key = entryKeyOf(entry);
                    return (
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-pressed={key === previewedKey}
                        onClick={() => {
                          onPreview(key);
                        }}
                      >
                        Voir <span className="sr-only">l'aperçu de {entry.title}</span>
                      </Button>
                    );
                  },
                },
              ]),
        ]}
      />
    </div>
  );
}
