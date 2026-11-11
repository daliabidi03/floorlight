import {
  getAgentRun,
  getAssetAnalysis,
  getGetAgentRunUrl,
  getGetAssetAnalysisUrl,
  getGetTrendPredictionAnalysisUrl,
  getTrendPredictionAnalysis,
} from "@/shared/lib/api/generated/ai-service";
import {
  getBacktest,
  getGetBacktestUrl,
  getGetPairsBacktestUrl,
  getGetPathsStudyUrl,
  getGetTuningStudyUrl,
  getGetUncertaintyStudyUrl,
  getPairsBacktest,
  getPathsStudy,
  getTuningStudy,
  getUncertaintyStudy,
} from "@/shared/lib/api/generated/market-engine";
import {
  getGetInsuranceDatasetUrl,
  getGetStressTestUrl,
  getInsuranceDataset,
  getListClaimModelsUrl,
  getListPricingModelsUrl,
  getListReservingStudiesUrl,
  getListRuinSimulationsUrl,
  getStressTest,
  listClaimModels,
  listPricingModels,
  listReservingStudies,
  listRuinSimulations,
  type StudySummaryResponseTab as ActuarialTab,
} from "@/shared/lib/api/generated/risk-lab";

import type { AnalysisRecord, ServiceName } from "../utils/analysis-index";
import type { Completeness } from "../utils/detailed-export";

/** Où relire une analyse : son service, l'adresse de l'API, et la lecture elle-même. */
export interface RecordSource {
  service: ServiceName;
  endpoint: string;
  completeness: Completeness;
  read: () => Promise<unknown>;
}

interface Identified {
  id: string;
}

/**
 * Une étude actuarielle se relit dans la liste de son onglet : son identifiant y est le même. Les
 * modèles de tarif et de sinistralité apprennent sur le jeu d'assurance : sa fiche (nom, lien,
 * licence, date) est jointe, comme provenance.
 */
const ACTUARIAL_LISTS: Record<
  ActuarialTab,
  { endpoint: () => string; read: () => Promise<Identified[]>; isTrainedOnDataset: boolean }
> = {
  pricing: {
    isTrainedOnDataset: true,
    endpoint: getListPricingModelsUrl,
    read: async () => {
      const response = await listPricingModels();
      return response.status === 200 ? response.data : [];
    },
  },
  claims: {
    isTrainedOnDataset: true,
    endpoint: getListClaimModelsUrl,
    read: async () => {
      const response = await listClaimModels();
      return response.status === 200 ? response.data : [];
    },
  },
  reserving: {
    isTrainedOnDataset: false,
    endpoint: getListReservingStudiesUrl,
    read: async () => {
      const response = await listReservingStudies();
      return response.status === 200 ? response.data : [];
    },
  },
  ruin: {
    isTrainedOnDataset: false,
    endpoint: getListRuinSimulationsUrl,
    read: async () => {
      const response = await listRuinSimulations();
      return response.status === 200 ? response.data : [];
    },
  },
};

function complete(
  service: ServiceName,
  endpoint: string,
  read: () => Promise<{ data: unknown }>,
): RecordSource {
  return {
    service,
    endpoint,
    completeness: "complet",
    read: async () => (await read()).data,
  };
}

async function datasetOf(): Promise<unknown> {
  return (await getInsuranceDataset()).data;
}

function actuarialStudy(tab: ActuarialTab, id: string): RecordSource {
  const list = ACTUARIAL_LISTS[tab];
  return {
    service: "risk-lab",
    endpoint: list.isTrainedOnDataset
      ? `${list.endpoint()} + ${getGetInsuranceDatasetUrl()}`
      : list.endpoint(),
    completeness: "complet",
    read: async () => {
      const study = (await list.read()).find((item) => item.id === id);
      if (study === undefined) {
        throw new Error("Cette étude n'existe plus dans risk-lab.");
      }
      return list.isTrainedOnDataset ? { ...study, dataset: await datasetOf() } : study;
    },
  };
}

/** Où et comment relire tout ce que le service garde de l'analyse (EXT-79), par le client généré. */
export function sourceOf(record: AnalysisRecord): RecordSource {
  switch (record.kind) {
    case "backtest":
      return complete("market-engine", getGetBacktestUrl(record.id), () => getBacktest(record.id));
    case "tuning":
      return complete("market-engine", getGetTuningStudyUrl(record.id), () =>
        getTuningStudy(record.id),
      );
    case "paths":
      return complete("market-engine", getGetPathsStudyUrl(record.id), () =>
        getPathsStudy(record.id),
      );
    case "uncertainty":
      return complete("market-engine", getGetUncertaintyStudyUrl(record.id), () =>
        getUncertaintyStudy(record.id),
      );
    case "pairs":
      return complete("market-engine", getGetPairsBacktestUrl(record.id), () =>
        getPairsBacktest(record.id),
      );
    case "prediction":
      return complete("ai-service", getGetTrendPredictionAnalysisUrl(record.id), () =>
        getTrendPredictionAnalysis(record.id),
      );
    case "asset":
      return complete("ai-service", getGetAssetAnalysisUrl(record.id), () =>
        getAssetAnalysis(record.id),
      );
    case "agent":
      return complete("ai-service", getGetAgentRunUrl(record.id), () => getAgentRun(record.id));
    case "stress":
      return complete("risk-lab", getGetStressTestUrl(record.id), () => getStressTest(record.id));
    case "actuarial":
      return actuarialStudy(record.tab, record.id);
    case "summary":
      return {
        service: record.service,
        endpoint: record.endpoint,
        completeness: "résumé",
        read: () => Promise.resolve(record.value),
      };
  }
}
