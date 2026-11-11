import { csvDecimal, type CsvColumn, toCsv } from "@/shared/lib/csv";

import { ANALYSIS_TYPES, type AnalysisEntry, type ServiceName } from "./analysis-index";

/**
 * Export détaillé de « Mes analyses » (EXT-79) : chaque valeur que le service garde d'une analyse
 * devient une ligne, rangée dans une section, avec son chemin dans la réponse de l'API, son étape
 * et sa date d'étape quand c'est une série. Format long : une seule forme de tableau pour toutes
 * les sortes d'analyses, filtrable dans un tableur.
 */

/** Au-delà, l'export attendrait trop de réponses : on filtre d'abord. */
export const MAX_DETAILED_ANALYSES = 20;

/** Les sections, dans l'ordre où une valeur y est cherchée. */
export const EXPORT_SECTIONS = {
  PROVENANCE: {
    label: "Provenance",
    description:
      "D'où viennent les données : source, licence, date de récupération, réel ou synthétique.",
  },
  VERSIONS: {
    label: "Méthode et versions",
    description: "Comment le calcul a été fait : méthode, algorithme, version du modèle, graine.",
  },
  EXPLANATIONS: {
    label: "Explications",
    description: "Pourquoi : explications, raisons d'une décision, part de chaque variable.",
  },
  PARAMETERS: {
    label: "Paramètres",
    description: "Ce qui a été choisi : instrument, période, capital, règles, scénario, chocs.",
  },
  IDENTIFIERS: {
    label: "Identifiants",
    description:
      "Ce qui nomme l'analyse, son calcul et ses éléments (stratégie, banque, indicateur).",
  },
  TIMESTAMPS: {
    label: "Horodatage",
    description: "Quand l'analyse a été calculée ou enregistrée (UTC).",
  },
  STEPS: {
    label: "Étapes",
    description: "Les résultats pas à pas (séance ou année), avec leur numéro et leur date.",
  },
  RESULTS: {
    label: "Résultats",
    description: "Les mesures finales : rendement, risque, pertes, scores, comparaisons.",
  },
  ERROR: {
    label: "Lecture impossible",
    description:
      "Le détail n'a pas pu être lu : le message de l'API est donné ; relancez l'export.",
  },
} as const;
export type ExportSection = keyof typeof EXPORT_SECTIONS;

const PROVENANCE_KEY =
  /^(sources?|origin|isSynthetic|dataSource|provider|licen[cs]e|usesSentiment|dataset)$/;
const VERSION_KEY =
  /version|^seed$|method$|^algorithm$|^trainingSteps$|^model|mlflow|^(train|test)Rows$/i;
const EXPLANATION_KEY =
  /^(explanation|explanations|why|reasons|sentences|importance|limeWeights|disclaimer)$/;
const PARAMETER_CONTAINER =
  /^(parameters|params|settings|request|rules|rulesText|shocks|assumptions)$/;
const PARAMETER_LEAF =
  /^(name|symbol|symbols|symbolA|symbolB|currency|kind|firstDay|lastDay|initialCapital|riskFreeRate|horizon|baseYear|scenario[A-Z]\w*|triangle[A-Z]\w*|productName|templateId|train[A-Z]\w*Day|test[A-Z]\w*Day|portfolioId|portfolioName)$/;
const IDENTIFIER_LEAF = /^(id|jobId|resultId|key|code)$|Code$/;
/** Le champ qui date un élément de série. */
const STEP_DATE_KEYS = ["day", "date", "time", "year", "at"] as const;
/** Un axe de dates partagé par des séries parallèles (ex. `curves.days`, `years`). */
const STEP_AXIS_KEYS = ["days", "dates", "years"] as const;

const NUMBER_TEXT = /^-?\d+(\.\d+)?([eE][+-]?\d+)?$/;
const DATE_TEXT = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?)?$/;

export type ValueNature = "nombre" | "texte" | "date" | "booléen" | "vide";

/** Une valeur de la réponse, à plat. */
export interface FlatValue {
  path: string;
  section: ExportSection;
  /** Numéro de l'étape (1 pour la première), ou null hors série. */
  step: number | null;
  stepDate: string;
  value: string;
  nature: ValueNature;
}

interface Step {
  index: number;
  date: string;
}

type Json = Record<string, unknown>;

function isRecord(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Une valeur pour un tableur en français : virgule décimale, oui ou non, dates ISO 8601. */
export function cellOf(value: unknown): { value: string; nature: ValueNature } {
  if (value === null || value === undefined) {
    return { value: "", nature: "vide" };
  }
  if (typeof value === "boolean") {
    return { value: value ? "oui" : "non", nature: "booléen" };
  }
  if (typeof value === "number") {
    return { value: csvDecimal(value), nature: "nombre" };
  }
  const text = typeof value === "string" ? value : JSON.stringify(value);
  if (NUMBER_TEXT.test(text)) {
    return { value: csvDecimal(text), nature: "nombre" };
  }
  return { value: text, nature: DATE_TEXT.test(text) ? "date" : "texte" };
}

/** La section d'une valeur : la première règle qui reconnaît une clé de son chemin. */
export function sectionOf(keys: string[], step: Step | null): ExportSection {
  const leaf = keys.at(-1) ?? "";
  if (keys.some((key) => PROVENANCE_KEY.test(key))) return "PROVENANCE";
  if (keys.some((key) => VERSION_KEY.test(key))) return "VERSIONS";
  if (keys.some((key) => EXPLANATION_KEY.test(key))) return "EXPLANATIONS";
  if (keys.some((key) => PARAMETER_CONTAINER.test(key)) || PARAMETER_LEAF.test(leaf)) {
    return "PARAMETERS";
  }
  if (IDENTIFIER_LEAF.test(leaf)) return "IDENTIFIERS";
  if (step === null && leaf.endsWith("At")) return "TIMESTAMPS";
  return step === null ? "RESULTS" : "STEPS";
}

function dateOf(element: unknown): string | null {
  if (!isRecord(element)) return null;
  const key = STEP_DATE_KEYS.find((candidate) => element[candidate] !== undefined);
  return key === undefined ? null : String(element[key]);
}

function axisOf(length: number, parents: Json[]): unknown[] | null {
  for (const parent of parents) {
    for (const key of STEP_AXIS_KEYS) {
      const axis: unknown = parent[key];
      if (Array.isArray(axis) && axis.length === length) {
        const values: unknown[] = axis;
        return values;
      }
    }
  }
  return null;
}

/** Le pas d'une série : l'élément porte sa date, ou un axe de dates de même longueur la donne. */
function stepsOf(items: unknown[], parents: Json[]): (Step | null)[] {
  const dates = items.map(dateOf);
  if (items.length > 0 && dates.every((date) => date !== null)) {
    return dates.map((date, index) => ({ index: index + 1, date }));
  }
  const axis = items.every((item) => !isRecord(item)) ? axisOf(items.length, parents) : null;
  return items.map((_, index) =>
    axis === null ? null : { index: index + 1, date: String(axis[index]) },
  );
}

function walk(
  value: unknown,
  path: string,
  keys: string[],
  parents: Json[],
  step: Step | null,
  rows: FlatValue[],
): void {
  const isEmptyContainer =
    (Array.isArray(value) && value.length === 0) ||
    (isRecord(value) && Object.keys(value).length === 0);
  if (Array.isArray(value) && !isEmptyContainer) {
    const steps = stepsOf(value, parents);
    value.forEach((item, index) => {
      walk(item, `${path}[${index}]`, keys, parents, steps[index] ?? step, rows);
    });
    return;
  }
  if (isRecord(value) && !isEmptyContainer) {
    for (const [key, child] of Object.entries(value)) {
      walk(
        child,
        path === "" ? key : `${path}.${key}`,
        [...keys, key],
        [value, ...parents],
        step,
        rows,
      );
    }
    return;
  }
  const cell = isEmptyContainer ? { value: "", nature: "vide" as const } : cellOf(value);
  rows.push({
    path,
    section: sectionOf(keys, step),
    step: step?.index ?? null,
    stepDate: step?.date ?? "",
    ...cell,
  });
}

/** Toutes les valeurs d'une réponse, dans l'ordre de la réponse. */
export function flattenRecord(body: unknown): FlatValue[] {
  const rows: FlatValue[] = [];
  walk(body, "", [], [], null, rows);
  return rows;
}

export type Completeness = "complet" | "résumé";

/** Une analyse relue, ou la raison pour laquelle elle n'a pas pu l'être. */
export interface ReadAnalysis {
  entry: AnalysisEntry;
  service: ServiceName;
  endpoint: string;
  completeness: Completeness;
  readAt: string;
  outcome: { kind: "read"; body: unknown } | { kind: "failed"; message: string };
}

interface DetailedRow extends FlatValue {
  analysis: ReadAnalysis;
}

/** Une colonne de l'export, décrite une seule fois pour l'en-tête et pour le dictionnaire. */
interface DetailedColumn extends CsvColumn<DetailedRow> {
  description: string;
  example: string;
}

export const DETAILED_COLUMNS: DetailedColumn[] = [
  {
    header: "analyse_id",
    description: "Identifiant de l'analyse dans son service ; le même pour toutes ses lignes.",
    example: "a4e2a0f5-c8c8-4f01-8f08-003389eb1acc",
    value: (row) => row.analysis.entry.id,
  },
  {
    header: "type_analyse",
    description: "La sorte d'analyse, comme dans le filtre « Type ».",
    example: "Backtest",
    value: (row) => ANALYSIS_TYPES[row.analysis.entry.type],
  },
  {
    header: "titre",
    description: "Le titre de l'analyse dans la liste.",
    example: "Exemple — quatre stratégies sur KO",
    value: (row) => row.analysis.entry.title,
  },
  {
    header: "instrument",
    description:
      "Le ou les symboles concernés ; vide pour un stress test ou une étude actuarielle.",
    example: "KO",
    value: (row) => row.analysis.entry.instrument ?? "",
  },
  {
    header: "date_analyse",
    description: "Date de calcul ou d'enregistrement de l'analyse (ISO 8601, UTC).",
    example: "2026-11-08T20:18:36Z",
    value: (row) => row.analysis.entry.at,
  },
  {
    header: "service",
    description: "Le service de Floorlight qui a calculé et garde l'analyse.",
    example: "market-engine",
    value: (row) => row.analysis.service,
  },
  {
    header: "source_api",
    description:
      "L'adresse de l'API (via le gateway) d'où l'analyse a été lue ; « + » joint la fiche des données d'un modèle actuariel.",
    example: "/api/v1/market/backtests/a4e2a0f5-…",
    value: (row) => row.analysis.endpoint,
  },
  {
    header: "niveau_detail",
    description:
      "« complet » : tout ce que le service garde ; « résumé » : le service ne garde que la ligne de la liste.",
    example: "complet",
    value: (row) => row.analysis.completeness,
  },
  {
    header: "section",
    description: "Le rangement de la valeur (voir les sections ci-dessous).",
    example: "Étapes",
    value: (row) => EXPORT_SECTIONS[row.section].label,
  },
  {
    header: "chemin",
    description: "L'emplacement de la valeur dans la réponse, avec les noms du contrat OpenAPI.",
    example: "strategies[0].equity[12].value",
    value: (row) => row.path,
  },
  {
    header: "etape",
    description: "Numéro de l'étape dans sa série (1 pour la première) ; vide hors série.",
    example: "13",
    value: (row) => (row.step === null ? "" : String(row.step)),
  },
  {
    header: "date_etape",
    description: "La date de cette étape (séance ou année), telle que la série la donne.",
    example: "2024-11-22",
    value: (row) => row.stepDate,
  },
  {
    header: "valeur",
    description:
      "La valeur, sans arrondi : virgule décimale, taux en fraction (0,05 = 5 %), montants dans la devise de l'analyse.",
    example: "10234,50",
    value: (row) => row.value,
  },
  {
    header: "nature",
    description: "nombre, texte, date (ISO 8601), booléen (oui ou non) ou vide.",
    example: "nombre",
    value: (row) => row.nature,
  },
  {
    header: "lu_le",
    description: "L'instant où cette analyse a été relue pour l'export (ISO 8601, UTC).",
    example: "2026-11-11T14:05:00.000Z",
    value: (row) => row.analysis.readAt,
  },
];

function rowsOf(analysis: ReadAnalysis): DetailedRow[] {
  if (analysis.outcome.kind === "failed") {
    return [
      {
        analysis,
        path: "",
        section: "ERROR",
        step: null,
        stepDate: "",
        value: analysis.outcome.message,
        nature: "texte",
      },
    ];
  }
  return flattenRecord(analysis.outcome.body).map((value) => ({ analysis, ...value }));
}

/** Le CSV détaillé des analyses relues, une ligne par valeur. */
export function toDetailedCsv(analyses: ReadAnalysis[]): string {
  return toCsv(DETAILED_COLUMNS, analyses.flatMap(rowsOf));
}

interface DictionaryLine {
  element: "colonne" | "section";
  name: string;
  description: string;
  example: string;
}

/** Le dictionnaire : chaque colonne, puis chaque section, avec un exemple. */
export const DICTIONARY: DictionaryLine[] = [
  ...DETAILED_COLUMNS.map((column) => ({
    element: "colonne" as const,
    name: column.header,
    description: column.description,
    example: column.example,
  })),
  ...Object.values(EXPORT_SECTIONS).map((section) => ({
    element: "section" as const,
    name: section.label,
    description: section.description,
    example: "",
  })),
];

export function toDictionaryCsv(): string {
  return toCsv<DictionaryLine>(
    [
      { header: "element", value: (line) => line.element },
      { header: "nom", value: (line) => line.name },
      { header: "description", value: (line) => line.description },
      { header: "exemple", value: (line) => line.example },
    ],
    DICTIONARY,
  );
}
