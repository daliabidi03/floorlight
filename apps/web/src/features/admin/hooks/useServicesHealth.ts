import type { UseQueryResult } from "@tanstack/react-query";

import { useGetAiServiceHealth } from "@/shared/lib/api/generated/ai-service";
import { useGetCoreApiHealth } from "@/shared/lib/api/generated/core-api";
import { useGetMarketEngineHealth } from "@/shared/lib/api/generated/market-engine";
import { useGetRiskLabHealth } from "@/shared/lib/api/generated/risk-lab";
import { ApiError } from "@/shared/lib/api/http-client";

export type DependencyStatus = "UP" | "DOWN";
export type ServiceState = "checking" | "up" | "down" | "unreachable";

interface HealthBody {
  status: DependencyStatus;
  version: string;
  checks: Record<string, DependencyStatus>;
}

export interface ServiceHealthView {
  name: string;
  role: string;
  state: ServiceState;
  version: string | null;
  checks: Record<string, DependencyStatus>;
  /** Référence de la dernière requête en échec, pour retrouver les logs. */
  correlationId: string | null;
  /** Date de la dernière réponse (millisecondes), ou null avant la première. */
  checkedAt: number | null;
}

export const HEALTH_REFRESH_INTERVAL_MS = 15_000;

const QUERY_OPTIONS = { query: { refetchInterval: HEALTH_REFRESH_INTERVAL_MS, retry: false } };

function isHealthBody(body: unknown): body is HealthBody {
  return typeof body === "object" && body !== null && "status" in body && "checks" in body;
}

function toView(
  name: string,
  role: string,
  result: UseQueryResult<{ data: HealthBody }, ApiError<HealthBody>>,
): ServiceHealthView {
  const base = { name, role, version: null, checks: {}, correlationId: null, checkedAt: null };
  if (result.isPending) {
    return { ...base, state: "checking" };
  }
  if (result.isSuccess) {
    const health = result.data.data;
    return {
      ...base,
      state: health.status === "UP" ? "up" : "down",
      version: health.version,
      checks: health.checks,
      checkedAt: result.dataUpdatedAt,
    };
  }
  const error = result.error;
  const body: unknown = error instanceof ApiError ? error.body : undefined;
  const correlationId = error instanceof ApiError ? error.correlationId : null;
  if (isHealthBody(body)) {
    // Le service répond, mais une de ses dépendances (ex. la base) est en panne : 503 détaillé.
    return {
      ...base,
      state: "down",
      version: body.version,
      checks: body.checks,
      correlationId,
      checkedAt: result.errorUpdatedAt,
    };
  }
  // Pas de réponse du service lui-même (réseau, gateway, conteneur arrêté).
  return { ...base, state: "unreachable", correlationId, checkedAt: result.errorUpdatedAt };
}

/** État des 4 services, vérifié à travers le gateway toutes les 15 secondes (ADM-12). */
export function useServicesHealth(): { services: ServiceHealthView[]; refreshAll: () => void } {
  const coreApi = useGetCoreApiHealth(QUERY_OPTIONS);
  const marketEngine = useGetMarketEngineHealth(QUERY_OPTIONS);
  const aiService = useGetAiServiceHealth(QUERY_OPTIONS);
  const riskLab = useGetRiskLabHealth(QUERY_OPTIONS);

  const services = [
    toView("core-api", "Cœur métier : comptes, ordres, portefeuilles, formation", coreApi),
    toView(
      "market-engine",
      "Moteur de marché : prix, historique, exécution, backtesting",
      marketEngine,
    ),
    toView("ai-service", "IA des marchés : prédiction, sentiment, agent, XAI", aiService),
    toView("risk-lab", "Risk Lab : stress testing bancaire, actuariat", riskLab),
  ];

  function refreshAll() {
    for (const query of [coreApi, marketEngine, aiService, riskLab]) {
      void query.refetch();
    }
  }

  return { services, refreshAll };
}
