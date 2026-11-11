import { BookmarkPlus } from "lucide-react";
import { Link } from "react-router";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useKeepAsset } from "../hooks/useAssetAnalyses";
import { useAssetScore } from "../hooks/useAssetScore";
import { AssetScoreView } from "./AssetScoreView";

const MODEL_PERMISSION = "ai_model:manage";

/**
 * Notes de l'actif sur sa fiche (IA-PRD-04) : la version active du modèle commun, ou, sans elle, un
 * état vide qui le dit : aucune note n'est inventée.
 */
export function AssetScoreCard({ symbol }: { symbol: string }) {
  const { score, isLoading, hasNoScore, problem, retry } = useAssetScore(symbol);
  const { keep, isKeeping } = useKeepAsset("ASSET_SCORE");
  const { hasPermission } = useCurrentUser();
  return (
    <Card
      title="Risque et performance attendue"
      glossaryCode="asset-risk-score"
      description="Deux notes de 0 à 100, lues par rapport aux instruments du panier."
      actions={
        score !== null && (
          <Button
            variant="secondary"
            icon={<BookmarkPlus size={16} aria-hidden="true" />}
            disabled={isKeeping}
            onClick={() => {
              keep(symbol);
            }}
          >
            {isKeeping ? "Enregistrement…" : "Garder dans Mes analyses"}
          </Button>
        )
      }
    >
      {isLoading && <Skeleton className="h-64 w-full" />}
      {problem !== null && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {score !== null && <AssetScoreView score={score} />}
      {hasNoScore && (
        <EmptyState
          title="Pas encore de note pour cet instrument"
          description="Aucune note n'est inventée : il faut un modèle entraîné et assez de séances d'historique."
          {...(hasPermission(MODEL_PERMISSION)
            ? {
                action: (
                  <Link to="/admin/ai-models" className="font-medium text-accent-text underline">
                    Entraîner le modèle
                  </Link>
                ),
              }
            : {})}
        />
      )}
    </Card>
  );
}
