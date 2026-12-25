import { resultsPath } from "@/features/stress-testing/utils/launch-steps";
import {
  type AgentRunSummaryResponse,
  type AssetAnalysisResponse,
  getGetAiJobUrl,
  getListMyPortfolioRecommendationsUrl,
  type JobResponse,
  type PredictionAnalysisResponse,
  type RecommendationSummaryResponse,
} from "@/shared/lib/api/generated/ai-service";
import {
  getListWeeklyReportsUrl,
  type WeeklyReportResponse,
} from "@/shared/lib/api/generated/core-api";
import {
  type BacktestSummaryResponse,
  getGetMarketJobUrl,
  getListStrategyStudiesUrl,
  type PairsBacktestSummaryResponse,
  type StudySummaryResponse as StrategyStudyResponse,
} from "@/shared/lib/api/generated/market-engine";
import {
  getGetRiskLabJobUrl,
  type StressRunSummaryResponse,
  type StudySummaryResponse as ActuarialStudyResponse,
  type StudySummaryResponseTab as ActuarialTab,
} from "@/shared/lib/api/generated/risk-lab";
import {
  PATHS_STUDY_PARAM,
  TUNING_STUDY_PARAM,
  UNCERTAINTY_STUDY_PARAM,
} from "@/features/strategies/hooks/useRobustnessStudy";

import { agentResult, backtestResult, pairsResult, stressResult } from "./analysis-result";
import { ASSET_ANALYSIS_LABELS } from "./asset-analysis-labels";

/** Les sortes d'analyses de l'écran, dans l'ordre du filtre « Type ». */
export const ANALYSIS_TYPES = {
  BACKTEST: "Backtest",
  ROBUSTNESS: "Test de robustesse",
  PAIRS: "Backtest de paires",
  PREDICTION: "Prédiction",
  ASSET_ANALYSIS: "Signal ou note",
  WEEKLY_REPORT: "Rapport hebdomadaire",
  RECOMMENDATION: "Recommandation",
  AGENT: "Agent de trading",
  STRESS_TEST: "Stress test",
  ACTUARIAL: "Étude actuarielle",
  OTHER: "Autre calcul",
} as const;
export type AnalysisType = keyof typeof ANALYSIS_TYPES;

/** Statut lisible : un résultat enregistré est « Terminé » ; un calcul suit son job. */
export const ANALYSIS_STATUSES = {
  DONE: "Terminé",
  QUEUED: "En file d'attente",
  RUNNING: "En cours",
  FAILED: "Échoué",
  CANCELLED: "Annulé",
} as const;
export type AnalysisStatus = keyof typeof ANALYSIS_STATUSES;

/** Le service qui a calculé l'analyse et la garde. */
export type ServiceName = "market-engine" | "ai-service" | "risk-lab" | "core-api";

/** Un calcul d'un des trois services, avec le service qui l'a répondu. */
export type ServiceJob = JobResponse & { service: Exclude<ServiceName, "core-api"> };

/**
 * Où relire tout ce que le service garde de l'analyse, pour l'export détaillé (EXT-79) : son
 * détail par identifiant, sa ligne dans la liste de son onglet (étude actuarielle), ou le résumé
 * déjà reçu quand le service ne garde rien de plus (rapport, recommandation, calcul en cours).
 */
export type AnalysisRecord =
  | {
      kind:
        | "backtest"
        | "tuning"
        | "paths"
        | "uncertainty"
        | "pairs"
        | "prediction"
        | "asset"
        | "agent"
        | "stress";
      id: string;
    }
  | { kind: "actuarial"; tab: ActuarialTab; id: string }
  | { kind: "summary"; service: ServiceName; endpoint: string; value: object };

/** Comment rouvrir le résultat : une adresse, ou la fenêtre d'une analyse gardée. */
export type Reopen =
  | { kind: "link"; to: string }
  | { kind: "prediction"; id: string }
  | { kind: "asset"; id: string }
  | { kind: "none" };

export interface AnalysisEntry {
  id: string;
  type: AnalysisType;
  title: string;
  /** Symbole(s) concerné(s), ou null (stress test, étude actuarielle, rapport). */
  instrument: string | null;
  status: AnalysisStatus;
  /** Date de calcul ou d'enregistrement (ISO). */
  at: string;
  isSynthetic: boolean;
  /** Raison d'un échec, ou état d'un calcul en cours. */
  detail: string | null;
  /** Le résultat en quelques mots, quand le résumé reçu en porte un. */
  result?: string | null;
  reopen: Reopen;
  record: AnalysisRecord;
}

/** Ce que l'écran a reçu des trois services ; une liste absente (droit manquant) compte vide. */
export interface AnalysisSources {
  backtests?: BacktestSummaryResponse[] | null;
  strategyStudies?: StrategyStudyResponse[] | null;
  pairs?: PairsBacktestSummaryResponse[] | null;
  predictions?: PredictionAnalysisResponse[] | null;
  assetAnalyses?: AssetAnalysisResponse[] | null;
  weeklyReports?: WeeklyReportResponse[] | null;
  recommendations?: RecommendationSummaryResponse[] | null;
  agentRuns?: AgentRunSummaryResponse[] | null;
  stressRuns?: StressRunSummaryResponse[] | null;
  actuarialStudies?: ActuarialStudyResponse[] | null;
  /** Les derniers calculs des trois services : seuls ceux qui n'ont pas abouti s'ajoutent. */
  jobs?: ServiceJob[] | null;
}

const JOB_TYPES: Record<string, AnalysisType> = {
  backtest: "BACKTEST",
  strategy_tuning: "ROBUSTNESS",
  strategy_paths: "ROBUSTNESS",
  strategy_uncertainty: "ROBUSTNESS",
  pairs_backtest: "PAIRS",
  agent_training: "AGENT",
  portfolio_recommendation: "RECOMMENDATION",
  stress_test: "STRESS_TEST",
  reserving_study: "ACTUARIAL",
  ruin_simulation: "ACTUARIAL",
  pricing_training: "ACTUARIAL",
  claim_training: "ACTUARIAL",
};
/** Le paramètre d'adresse qui rouvre chaque sorte d'étude de robustesse. */
const STUDY_PARAMS: Record<string, string> = {
  PATHS: PATHS_STUDY_PARAM,
  TUNING: TUNING_STUDY_PARAM,
  UNCERTAINTY: UNCERTAINTY_STUDY_PARAM,
};
/** Le détail de chaque sorte d'étude de robustesse. */
const STUDY_RECORDS: Record<string, "tuning" | "paths" | "uncertainty"> = {
  PATHS: "paths",
  TUNING: "tuning",
  UNCERTAINTY: "uncertainty",
};
const JOB_URLS: Record<ServiceJob["service"], (jobId: string) => string> = {
  "market-engine": getGetMarketJobUrl,
  "ai-service": getGetAiJobUrl,
  "risk-lab": getGetRiskLabJobUrl,
};

function studyRecord(study: StrategyStudyResponse): AnalysisRecord {
  const kind = STUDY_RECORDS[study.kind];
  return kind === undefined
    ? {
        kind: "summary",
        service: "market-engine",
        endpoint: getListStrategyStudiesUrl(),
        value: study,
      }
    : { kind, id: study.id };
}

function done(
  entry: Omit<AnalysisEntry, "status" | "detail" | "isSynthetic"> & { isSynthetic?: boolean },
): AnalysisEntry {
  return { status: "DONE", detail: null, isSynthetic: false, ...entry };
}

function unfinishedJobs(jobs: ServiceJob[]): AnalysisEntry[] {
  return jobs
    .filter((job) => job.status !== "SUCCEEDED")
    .map((job) => {
      const type = JOB_TYPES[job.kind] ?? "OTHER";
      return {
        id: job.jobId,
        type,
        title: `${ANALYSIS_TYPES[type]} (calcul)`,
        instrument: null,
        status: job.status as AnalysisStatus,
        at: job.createdAt,
        isSynthetic: false,
        detail:
          job.status === "FAILED"
            ? `${job.error ?? "Calcul interrompu"} · Référence : ${job.jobId}`
            : job.message,
        reopen: { kind: "none" },
        record: {
          kind: "summary",
          service: job.service,
          endpoint: JOB_URLS[job.service](job.jobId),
          value: job,
        },
      } satisfies AnalysisEntry;
    });
}

/**
 * Toutes les analyses de l'utilisateur sur une seule liste (EXT-30), de la plus récente à la plus
 * ancienne : les résultats enregistrés de chaque service, et les calculs encore en file, en cours,
 * échoués ou annulés.
 */
export function indexAnalyses(sources: AnalysisSources): AnalysisEntry[] {
  const entries: AnalysisEntry[] = [
    ...(sources.backtests ?? []).map((backtest) =>
      done({
        id: backtest.id,
        type: "BACKTEST",
        title: backtest.name,
        instrument: backtest.symbol,
        at: backtest.createdAt,
        isSynthetic: backtest.isSynthetic,
        reopen: { kind: "link", to: `/strategies?backtest=${backtest.id}` },
        result: backtestResult(backtest),
        record: { kind: "backtest", id: backtest.id },
      }),
    ),
    ...(sources.strategyStudies ?? []).map((study) =>
      done({
        id: study.id,
        type: "ROBUSTNESS",
        title: study.name,
        instrument: null,
        at: study.createdAt,
        reopen: {
          kind: "link",
          to: `/strategies?${STUDY_PARAMS[study.kind] ?? TUNING_STUDY_PARAM}=${study.id}`,
        },
        record: studyRecord(study),
      }),
    ),
    ...(sources.pairs ?? []).map((pair) =>
      done({
        id: pair.id,
        type: "PAIRS",
        title: pair.name,
        instrument: `${pair.symbolA} / ${pair.symbolB}`,
        at: pair.createdAt,
        isSynthetic: pair.isSynthetic,
        reopen: {
          kind: "link",
          to: `/academy/advanced-strategies?onglet=paires&resultat=${pair.id}`,
        },
        result: pairsResult(pair),
        record: { kind: "pairs", id: pair.id },
      }),
    ),
    ...(sources.predictions ?? []).map((analysis) =>
      done({
        id: analysis.id,
        type: "PREDICTION",
        title: `Tendance prévue de ${analysis.symbol}`,
        instrument: analysis.symbol,
        at: analysis.createdAt,
        reopen: { kind: "prediction", id: analysis.id },
        record: { kind: "prediction", id: analysis.id },
      }),
    ),
    ...(sources.assetAnalyses ?? []).map((analysis) =>
      done({
        id: analysis.id,
        type: "ASSET_ANALYSIS",
        title: `${ASSET_ANALYSIS_LABELS[analysis.kind]} de ${analysis.symbol}`,
        instrument: analysis.symbol,
        at: analysis.createdAt,
        reopen: { kind: "asset", id: analysis.id },
        record: { kind: "asset", id: analysis.id },
      }),
    ),
    ...(sources.weeklyReports ?? []).map((report) =>
      done({
        id: report.id,
        type: "WEEKLY_REPORT",
        title: `Rapport de « ${report.portfolioName} »`,
        instrument: null,
        at: report.createdAt,
        reopen: { kind: "link", to: `/portfolios/${report.portfolioId}` },
        record: {
          kind: "summary",
          service: "core-api",
          endpoint: getListWeeklyReportsUrl(),
          value: report,
        },
      }),
    ),
    ...(sources.recommendations ?? []).map((recommendation) =>
      done({
        id: recommendation.id,
        type: "RECOMMENDATION",
        title: "Recommandation de répartition",
        instrument: null,
        at: recommendation.computedAt,
        reopen: { kind: "link", to: `/portfolios/${recommendation.portfolioId}` },
        record: {
          kind: "summary",
          service: "ai-service",
          endpoint: getListMyPortfolioRecommendationsUrl(),
          value: recommendation,
        },
      }),
    ),
    ...(sources.agentRuns ?? []).map((run) =>
      done({
        id: run.id,
        type: "AGENT",
        title: `Agent entraîné sur ${run.symbol}`,
        instrument: run.symbol,
        at: run.computedAt,
        isSynthetic: run.isSynthetic,
        reopen: { kind: "link", to: `/ai-agent?run=${run.id}` },
        result: agentResult(run),
        record: { kind: "agent", id: run.id },
      }),
    ),
    ...(sources.stressRuns ?? []).map((run) =>
      done({
        id: run.id,
        type: "STRESS_TEST",
        title: run.scenarioName,
        instrument: null,
        at: run.computedAt,
        reopen: { kind: "link", to: resultsPath(run.id) },
        result: stressResult(run),
        record: { kind: "stress", id: run.id },
      }),
    ),
    ...(sources.actuarialStudies ?? []).map((study) =>
      done({
        id: study.id,
        type: "ACTUARIAL",
        title: study.name,
        instrument: null,
        at: study.createdAt,
        reopen: { kind: "link", to: `/actuarial?onglet=${study.tab}&etude=${study.id}` },
        record: { kind: "actuarial", tab: study.tab, id: study.id },
      }),
    ),
    ...unfinishedJobs(sources.jobs ?? []),
  ];
  return entries.sort((first, second) => second.at.localeCompare(first.at));
}

/** Les filtres de l'écran : chacun dans l'adresse ; « » veut dire tous. */
export interface AnalysisFilters {
  type: AnalysisType | "";
  status: AnalysisStatus | "";
  /** Nombre de jours en arrière, ou « » pour toute la période. */
  days: string;
  /** Un symbole ou une partie du titre, sans tenir compte des majuscules. */
  text: string;
}

export const NO_ANALYSIS_FILTERS: AnalysisFilters = { type: "", status: "", days: "", text: "" };

const DAY_MS = 86_400_000;

export function filterAnalyses(
  entries: AnalysisEntry[],
  filters: AnalysisFilters,
  now: Date,
): AnalysisEntry[] {
  const text = filters.text.trim().toLowerCase();
  const since = filters.days === "" ? null : now.getTime() - Number(filters.days) * DAY_MS;
  return entries.filter(
    (entry) =>
      (filters.type === "" || entry.type === filters.type) &&
      (filters.status === "" || entry.status === filters.status) &&
      (since === null || new Date(entry.at).getTime() >= since) &&
      (text === "" ||
        entry.title.toLowerCase().includes(text) ||
        (entry.instrument?.toLowerCase().includes(text) ?? false)),
  );
}

/**
 * Une liste d'analyses est réglée quand le rôle n'y a pas droit, ou quand sa lecture a donné ses
 * données ou son échec. Le nombre d'analyses ne se montre qu'une fois toutes réglées : avant, il
 * grandissait sous les yeux (« 3 analyses », puis « 5 analyses », EXT-241 V-11).
 */
export function isEverySourceSettled(
  sources: readonly { isAllowed: boolean; data: unknown; failure: unknown }[],
): boolean {
  return sources.every(
    ({ isAllowed, data, failure }) => !isAllowed || data !== null || failure !== null,
  );
}
