import {
  Ban,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  CircleX,
  Clock,
  LoaderCircle,
} from "lucide-react";
import { Link, useSearchParams } from "react-router";

import { countOf, formatDate } from "@/shared/i18n/format";
import { classNames } from "@/shared/lib/class-names";
import { useMediaQuery } from "@/shared/lib/use-media-query";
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

/** Un téléphone : les filtres se replient sous la recherche. */
const PHONE_QUERY = "(max-width: 639px)";

const STATUS_ICONS: Record<AnalysisStatus, { Icon: typeof Clock; className: string }> = {
  DONE: { Icon: CircleCheck, className: "text-gain-text" },
  QUEUED: { Icon: Clock, className: "text-text-muted" },
  RUNNING: { Icon: LoaderCircle, className: "text-info-text" },
  FAILED: { Icon: CircleX, className: "text-loss-text" },
  CANCELLED: { Icon: Ban, className: "text-text-muted" },
};
interface AllAnalysesPanelProps {
  entries: AnalysisEntry[];
  /** Toutes les listes sont lues : le nombre de résultats est définitif (EXT-241, V-11). */
  isComplete?: boolean;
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
  isComplete = true,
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
  // Les listes déroulantes actives (la recherche, toujours visible, n'en fait pas partie)
  const activeCount = [filters.type, filters.status, filters.days].filter(
    (value) => value !== "",
  ).length;
  const isPhone = useMediaQuery(PHONE_QUERY);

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

  const selects = (
    <>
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
    </>
  );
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
        {isPhone ? (
          // Sur un téléphone, les trois listes repliées sous « Filtres » : la première analyse
          // reste dans le premier écran (critique du 24/11/2026) ; leurs libellés restent visibles
          <details className="group rounded-field border border-border">
            <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-2 px-3 text-sm font-medium text-text">
              <span>
                Filtres
                {activeCount > 0 && (
                  <span className="font-normal text-text-muted">
                    {" "}
                    · {activeCount} actif{activeCount > 1 ? "s" : ""}
                  </span>
                )}
              </span>
              <ChevronDown
                size={16}
                aria-hidden="true"
                className="text-text-muted transition-transform group-open:rotate-180 motion-reduce:transition-none"
              />
            </summary>
            <div className="grid gap-3 border-t border-border p-3">{selects}</div>
          </details>
        ) : (
          selects
        )}
      </div>
      <p className="-mb-2 text-xs text-text-muted" aria-live="polite">
        {isComplete
          ? `${countOf(shown.length, "résultat", "résultats")}${isFiltered ? ` sur ${String(entries.length)}` : ""}`
          : "Lecture de toutes vos analyses…"}
      </p>
      <DataTable
        caption="Toutes mes analyses"
        rows={shown}
        getRowId={entryKeyOf}
        csvFileName="mes-analyses"
        hasCardsOnPhone
        selectedRowId={previewedKey ?? null}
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
                // Une carte compacte (image 3) : le titre et la date sur la première ligne, le type,
                // l'instrument et la pastille d'état sur la seconde ; l'analyse ouverte, un filet
                // émeraude et un fond plus clair
                <span
                  className={classNames(
                    "-my-1 -ml-2 flex flex-col gap-1 rounded-r-field border-l-2 py-1.5 pr-1 pl-2",
                    isOpen ? "border-gain" : "border-transparent",
                  )}
                >
                  {/* Le titre, et la flèche de l'aperçu à sa droite : dans la carte, pas dans une
                      colonne à part qui faisait défiler le tableau de côté ; la date passe dans la
                      méta (critique du 24/11/2026 : à côté du titre, elle le coupait en deux lignes) */}
                  <span className="flex items-start justify-between gap-2">
                    <span className={classNames("min-w-0 py-0.5", isOpen && "font-semibold")}>
                      {title(entry)}
                    </span>
                    {onPreview !== undefined && (
                      // Une flèche plutôt qu'un mot ; le nom lu reste « Voir l'aperçu de… »
                      <button
                        type="button"
                        aria-pressed={isOpen}
                        onClick={() => {
                          onPreview(entryKeyOf(entry));
                        }}
                        className="-my-1 inline-flex size-8 shrink-0 items-center justify-center rounded-field text-text-muted hover:bg-surface-2 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent aria-pressed:text-gain-text"
                      >
                        <ChevronRight size={16} aria-hidden="true" />
                        <span className="sr-only">Voir l'aperçu de {entry.title}</span>
                      </button>
                    )}
                  </span>
                  {/* Largeur nulle mais au moins celle de la cellule : la méta ne force jamais la
                      largeur du tableau ; trop longue, elle passe à la ligne (une date n'est pas coupée) */}
                  <span className="flex w-0 min-w-full items-center justify-between gap-2 text-xs text-text-muted">
                    <span className="min-w-0">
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
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full border border-current/40 px-2 py-px ${className}`}
                    >
                      <Icon size={12} aria-hidden="true" />
                      {ANALYSIS_STATUSES[entry.status]}
                    </span>
                  </span>
                  {entry.isSynthetic && (
                    <span>
                      <DataBadge kind="synthetic" />
                    </span>
                  )}
                  {entry.detail !== null && entry.status !== "DONE" && (
                    <span className="text-xs text-text-muted">{entry.detail}</span>
                  )}
                </span>
              );
            },
            sortValue: (entry) => entry.title,
            csvValue: (entry) => entry.title,
          },
        ]}
      />
    </div>
  );
}
