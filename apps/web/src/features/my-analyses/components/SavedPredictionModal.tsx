import { TrendPredictionView } from "@/features/predictions/components/TrendPredictionView";
import { usePredictionAnalysis } from "@/features/predictions/hooks/usePredictionAnalyses";
import { formatDateTime } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Modal } from "@/shared/ui/Modal";
import { Skeleton } from "@/shared/ui/Skeleton";

/** Une prédiction gardée, rouverte telle qu'elle était affichée, sans recalcul (UI-09). */
export function SavedPredictionModal({
  analysisId,
  onClose,
}: {
  analysisId: string | null;
  onClose: () => void;
}) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const { analysis, error, retry } = usePredictionAnalysis(analysisId);
  return (
    <Modal
      open={analysisId !== null}
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onClose();
        }
      }}
      title={analysis === null ? "Prédiction gardée" : `Prédiction gardée : ${analysis.symbol}`}
      {...(analysis === null
        ? {}
        : { description: `Gardée le ${formatDateTime(analysis.createdAt, timezone)}.` })}
      isWide
    >
      {analysis !== null ? (
        <TrendPredictionView prediction={analysis.prediction} />
      ) : error !== null ? (
        <ErrorState message="Cette prédiction est indisponible pour le moment." onRetry={retry} />
      ) : (
        <Skeleton className="h-96" />
      )}
    </Modal>
  );
}
