import { toProblem } from "@/shared/lib/api/problem";
import { Card } from "@/shared/ui/Card";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { useRiskLimits } from "../hooks/useRiskLimits";
import { type LimitGroup, groupLimits } from "../utils/limit-form";
import { LIMIT_KIND_LABELS, limitTargetLabel, thresholdText } from "../utils/limit-labels";
import { RiskLimitsModal } from "./RiskLimitsModal";

/** Un seuil, ou un tiret lu « aucun » quand la limite n'a pas ce seuil. */
function ThresholdCell({ threshold }: { threshold: string | null }) {
  if (threshold === null) {
    return (
      <>
        <span aria-hidden="true">—</span>
        <span className="sr-only">aucun</span>
      </>
    );
  }
  return <>{thresholdText(threshold)}</>;
}

/**
 * Limites de risque du portefeuille (RSK-03, ADR-012 D21) : pour chaque limite, le seuil
 * d'avertissement (l'ordre passe, le feu devient orange) et le seuil de blocage (l'ordre qui
 * alourdirait la part est refusé) ; celles de la plateforme tant que le propriétaire n'a pas réglé
 * les siennes.
 */
export function RiskLimitsCard({ portfolioId }: { portfolioId: string }) {
  const { limits, isLoading, error, retry } = useRiskLimits(portfolioId);
  const problem = error === null ? null : toProblem(error);
  return (
    <Card
      title="Limites de risque"
      description="Part de la valeur du portefeuille au-delà de laquelle chaque ordre est signalé ou refusé ; vérifiée avant chaque ordre."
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
          <DataTable<LimitGroup>
            caption="Limites de risque du portefeuille"
            rows={groupLimits(limits.rules)}
            getRowId={(group) => `${group.kind}-${group.target ?? "tous"}`}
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
                render: (group) => LIMIT_KIND_LABELS[group.kind],
              },
              {
                key: "target",
                header: "Cible",
                render: (group) => limitTargetLabel(group.kind, group.target),
              },
              {
                key: "warning",
                header: "Avertissement au-delà de",
                isNumeric: true,
                render: (group) => <ThresholdCell threshold={group.warning?.threshold ?? null} />,
              },
              {
                key: "blocking",
                header: "Blocage au-delà de",
                isNumeric: true,
                render: (group) => <ThresholdCell threshold={group.blocking?.threshold ?? null} />,
              },
              {
                key: "origin",
                header: "Origine",
                render: (group) => (group.isPlatformDefault ? "Plateforme" : "Votre règle"),
              },
            ]}
          />
          <TakeawayLine>
            au-delà d'un seuil d'avertissement, le feu de risque passe à l'orange et l'ordre reste
            possible ; au-delà d'un seuil de blocage, un ordre qui alourdirait la part est refusé.
          </TakeawayLine>
        </>
      )}
    </Card>
  );
}
