import { BookmarkPlus } from "lucide-react";
import { Link } from "react-router";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useKeepPrediction } from "../hooks/useKeepPrediction";
import { useTrendPrediction } from "../hooks/useTrendPrediction";
import { TrendPredictionView } from "./TrendPredictionView";

const MODEL_PERMISSION = "ai_model:manage";

/**
 * Prédiction de tendance sur la fiche actif (IA-PRD-01) : la prévision expliquée de la version
 * active, ou, sans modèle entraîné pour l'instrument, un état vide qui le dit (ADR-028 D3).
 */
export function TrendPredictionCard({ symbol }: { symbol: string }) {
  const { prediction, isLoading, hasNoModel, problem, retry } = useTrendPrediction(symbol);
  const { keep, isKeeping } = useKeepPrediction();
  const { hasPermission } = useCurrentUser();

  return (
    <Card
      title="Tendance prévue par l'IA"
      glossaryCode="trend-prediction"
      description="Prévision sur les 5 prochaines séances, son incertitude et son explication."
      actions={
        prediction !== null && (
          <Button
            variant="secondary"
            icon={<BookmarkPlus size={16} aria-hidden="true" />}
            onClick={() => {
              keep(symbol);
            }}
            disabled={isKeeping}
          >
            {isKeeping ? "Enregistrement…" : "Garder dans Mes analyses"}
          </Button>
        )
      }
    >
      {prediction !== null ? (
        <TrendPredictionView prediction={prediction} />
      ) : hasNoModel ? (
        <EmptyState
          title="Pas encore de modèle pour cet instrument"
          description="Aucune prévision n'est inventée : un administrateur doit d'abord entraîner et comparer les modèles de cet instrument."
          {...(hasPermission(MODEL_PERMISSION)
            ? {
                action: (
                  <Link to="/admin/ai-models" className="font-medium text-accent-text underline">
                    Entraîner un modèle
                  </Link>
                ),
              }
            : {})}
        />
      ) : problem !== null ? (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      ) : (
        isLoading && <Skeleton className="h-96" />
      )}
    </Card>
  );
}
