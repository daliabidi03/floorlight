import {
  ANALYSIS_STATUSES,
  ANALYSIS_TYPES,
  type AnalysisEntry,
  type AnalysisFilters,
  type AnalysisStatus,
  type AnalysisType,
  filterAnalyses,
} from "./analysis-index";

export const PERIODS = [
  { value: "", label: "Toute la période" },
  { value: "7", label: "7 derniers jours" },
  { value: "30", label: "30 derniers jours" },
  { value: "90", label: "90 derniers jours" },
];

/** Paramètres de l'adresse : un filtre choisi survit au rechargement et se partage. */
export const ANALYSIS_URL_PARAMS = {
  type: "type",
  status: "statut",
  days: "periode",
  text: "q",
} as const;

function known<Key extends string>(values: Record<Key, string>, value: string | null): Key | "" {
  return value !== null && value in values ? (value as Key) : "";
}

/** Les filtres de la liste, lus dans l'adresse : la liste et l'export détaillé les partagent. */
export function filtersOf(params: URLSearchParams): AnalysisFilters {
  return {
    type: known<AnalysisType>(ANALYSIS_TYPES, params.get(ANALYSIS_URL_PARAMS.type)),
    status: known<AnalysisStatus>(ANALYSIS_STATUSES, params.get(ANALYSIS_URL_PARAMS.status)),
    days: PERIODS.some((period) => period.value === params.get(ANALYSIS_URL_PARAMS.days))
      ? (params.get(ANALYSIS_URL_PARAMS.days) ?? "")
      : "",
    text: params.get(ANALYSIS_URL_PARAMS.text) ?? "",
  };
}

/** Les analyses affichées par la liste, filtres compris : celles de l'export détaillé (EXT-236). */
export function shownAnalyses(entries: AnalysisEntry[], params: URLSearchParams): AnalysisEntry[] {
  return filterAnalyses(entries, filtersOf(params), new Date());
}
