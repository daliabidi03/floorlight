import { toProblem } from "@/shared/lib/api/problem";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { useAcknowledgeRiskAlertAction, useRiskAlerts } from "../hooks/useRiskAlerts";
import { alertsTakeaway } from "../utils/risk-alert";
import { RiskAlertItem } from "./RiskAlertItem";

/**
 * Alertes de risque du portefeuille (RSK-04) : une limite dépassée après un ordre, après un
 * changement de limites, ou par le seul mouvement des cours ; refermée quand elle est de nouveau
 * respectée.
 */
export function RiskAlertsCard({
  portfolioId,
  title = "Alertes de risque",
}: {
  portfolioId: string;
  /** Au tableau de bord, la question à laquelle la carte répond. */
  title?: string;
}) {
  const { alerts, isLoading, error, retry } = useRiskAlerts(portfolioId);
  const acknowledge = useAcknowledgeRiskAlertAction();
  const problem = error === null ? null : toProblem(error);
  return (
    <Card
      title={title}
      description="Les limites du portefeuille, recontrôlées après chaque ordre, après chaque changement de limites, et chaque minute aux cours du moment."
    >
      {isLoading && <Skeleton className="h-24 w-full" />}
      {problem !== null && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {alerts !== null && alerts.length === 0 && (
        <EmptyState
          title="Aucune alerte"
          isCompact
          description="Toutes les limites du portefeuille sont respectées. Si un ordre ou les cours en font dépasser une, l'alerte apparaît ici et vous êtes prévenu."
        />
      )}
      {alerts !== null && alerts.length > 0 && (
        <>
          <ul aria-label="Alertes du portefeuille" className="flex flex-col gap-3">
            {alerts.map((alert) => (
              <RiskAlertItem
                key={alert.id}
                alert={alert}
                isAcknowledging={acknowledge.isPending}
                onAcknowledge={() => {
                  acknowledge.mutate({ portfolioId, alertId: alert.id });
                }}
              />
            ))}
          </ul>
          <TakeawayLine>{alertsTakeaway(alerts)}</TakeawayLine>
        </>
      )}
    </Card>
  );
}
