import { formatRate } from "@/shared/i18n/format";
import type { RiskLimitResponse } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { Card } from "@/shared/ui/Card";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { useRiskLimits } from "../hooks/useRiskLimits";
import { LIMIT_KIND_LABELS, SEVERITY_LABELS, limitTargetLabel } from "../utils/limit-labels";
import { RiskLimitsModal } from "./RiskLimitsModal";

/** Décimales d'un seuil : « 40 % », « 2,5 % ». */
function thresholdText(threshold: string): string {
  const percent = Number(threshold) * 100;
  return formatRate(threshold, Number.isInteger(Number(percent.toFixed(2))) ? 0 : 2);
}

/**
 * Limites de risque du portefeuille (RSK-03) : ce qu'un ordre ne peut pas dépasser (bloquante) ou
 * signale (alerte) ; celles de la plateforme tant que le propriétaire n'a pas réglé les siennes.
 */
export function RiskLimitsCard({ portfolioId }: { portfolioId: string }) {
  const { limits, isLoading, error, retry } = useRiskLimits(portfolioId);
  const problem = error === null ? null : toProblem(error);
  return (
    <Card
      title="Limites de risque"
      description="Part maximale de la valeur du portefeuille ; chaque ordre est vérifié avant d'être passé."
      actions={
        limits === null ? undefined : (
          <RiskLimitsModal portfolioId={portfolioId} rules={limits.rules} />
        )
      }
    >
      {isLoading && <Skeleton className="h-32 w-full" />}
      {problem !== null && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {limits !== null && (
        <>
          <DataTable<RiskLimitResponse>
            caption="Limites de risque du portefeuille"
            rows={limits.rules}
            getRowId={(rule) => `${rule.kind}-${rule.target ?? "tous"}`}
            emptyState={
              <EmptyState
                title="Aucune limite"
                description="Les limites de la plateforme s'appliquent."
              />
            }
            columns={[
              {
                key: "kind",
                header: "Limite",
                glossaryCode: "risk-limit",
                render: (rule) => LIMIT_KIND_LABELS[rule.kind],
              },
              {
                key: "target",
                header: "Cible",
                render: (rule) => limitTargetLabel(rule.kind, rule.target),
              },
              {
                key: "threshold",
                header: "Seuil",
                isNumeric: true,
                render: (rule) => thresholdText(rule.threshold),
              },
              {
                key: "severity",
                header: "Nature",
                render: (rule) => SEVERITY_LABELS[rule.severity],
              },
              {
                key: "origin",
                header: "Origine",
                render: (rule) => (rule.isPlatformDefault ? "Plateforme" : "Votre règle"),
              },
            ]}
          />
          <TakeawayLine>
            un ordre qui dépasserait une limite bloquante est refusé ; une limite d'alerte s'affiche
            dans le feu de risque, avant de confirmer.
          </TakeawayLine>
        </>
      )}
    </Card>
  );
}
