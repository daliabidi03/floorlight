import { Ban, CircleCheck, CircleX, Clock, LoaderCircle } from "lucide-react";
import { Link, useSearchParams } from "react-router";

import { formatDateTime } from "@/shared/i18n/format";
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
  type AnalysisFilters,
  type AnalysisStatus,
  type AnalysisType,
  filterAnalyses,
} from "../utils/analysis-index";
import { entryKeyOf } from "../utils/analysis-preview";
import { DetailedExport } from "./DetailedExport";

const STATUS_ICONS: Record<AnalysisStatus, { Icon: typeof Clock; className: string }> = {
  DONE: { Icon: CircleCheck, className: "text-gain-text" },
  QUEUED: { Icon: Clock, className: "text-text-muted" },
  RUNNING: { Icon: LoaderCircle, className: "text-info-text" },
  FAILED: { Icon: CircleX, className: "text-loss-text" },
  CANCELLED: { Icon: Ban, className: "text-text-muted" },
};
const PERIODS = [
  { value: "", label: "Toute la période" },
  { value: "7", label: "7 derniers jours" },
  { value: "30", label: "30 derniers jours" },
  { value: "90", label: "90 derniers jours" },
];
/** Paramètres de l'adresse : un filtre choisi survit au rechargement et se partage. */
const PARAMS = { type: "type", status: "statut", days: "periode", text: "q" } as const;

function known<Key extends string>(values: Record<Key, string>, value: string | null): Key | "" {
  return value !== null && value in values ? (value as Key) : "";
}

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
  const filters: AnalysisFilters = {
    type: known<AnalysisType>(ANALYSIS_TYPES, params.get(PARAMS.type)),
    status: known<AnalysisStatus>(ANALYSIS_STATUSES, params.get(PARAMS.status)),
    days: PERIODS.some((period) => period.value === params.get(PARAMS.days))
      ? (params.get(PARAMS.days) ?? "")
      : "",
    text: params.get(PARAMS.text) ?? "",
  };
  const shown = filterAnalyses(entries, filters, new Date());
  const presentTypes = (Object.keys(ANALYSIS_TYPES) as AnalysisType[]).filter((type) =>
    entries.some((entry) => entry.type === type),
  );
  const isFiltered = Object.values(filters).some((value) => value !== "");

  function setFilter(key: keyof typeof PARAMS, value: string) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value === "") {
          next.delete(PARAMS[key]);
        } else {
          next.set(PARAMS[key], value);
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
        Object.values(PARAMS).forEach((param) => {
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
      <div
        role="group"
        aria-label="Filtres des analyses"
        className="grid gap-3 @md:grid-cols-2 @4xl:grid-cols-4"
      >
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
          value={filters.days}
          onChange={(event) => {
            setFilter("days", event.target.value);
          }}
          options={PERIODS}
        />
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
      <DataTable
        caption="Toutes mes analyses"
        rows={shown}
        getRowId={entryKeyOf}
        csvFileName="mes-analyses"
        hasCardsOnPhone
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
            render: (entry) => (
              <span className="flex flex-col gap-1">
                {title(entry)}
                {entry.isSynthetic && <DataBadge kind="synthetic" />}
              </span>
            ),
            sortValue: (entry) => entry.title,
            csvValue: (entry) => entry.title,
          },
          {
            key: "type",
            header: "Type",
            render: (entry) => ANALYSIS_TYPES[entry.type],
            sortValue: (entry) => ANALYSIS_TYPES[entry.type],
            csvValue: (entry) => ANALYSIS_TYPES[entry.type],
          },
          {
            key: "instrument",
            header: "Instrument",
            render: (entry) => <span className="font-numeric">{entry.instrument ?? "—"}</span>,
            sortValue: (entry) => entry.instrument ?? "",
            csvValue: (entry) => entry.instrument ?? "",
          },
          {
            key: "status",
            header: "Statut",
            render: (entry) => {
              const { Icon, className } = STATUS_ICONS[entry.status];
              return (
                <span className="flex flex-col">
                  <span className={`inline-flex items-center gap-1 ${className}`}>
                    <Icon size={14} aria-hidden="true" />
                    {ANALYSIS_STATUSES[entry.status]}
                  </span>
                  {entry.detail !== null && entry.status !== "DONE" && (
                    <span className="text-xs text-text-muted">{entry.detail}</span>
                  )}
                </span>
              );
            },
            sortValue: (entry) => ANALYSIS_STATUSES[entry.status],
            csvValue: (entry) => ANALYSIS_STATUSES[entry.status],
          },
          {
            key: "at",
            header: "Date",
            isNumeric: true,
            render: (entry) => formatDateTime(entry.at),
            sortValue: (entry) => entry.at,
            csvValue: (entry) => entry.at,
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
                        variant={key === previewedKey ? "secondary" : "ghost"}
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
      <DetailedExport entries={shown} />
    </div>
  );
}
