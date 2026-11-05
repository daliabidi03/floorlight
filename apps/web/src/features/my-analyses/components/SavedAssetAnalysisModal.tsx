import { AssetScoreView } from "@/features/predictions/components/AssetScoreView";
import { SignalsView } from "@/features/predictions/components/MarketSignalsCard";
import { useAssetAnalysis } from "@/features/predictions/hooks/useAssetAnalyses";
import { formatDateTime } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Modal } from "@/shared/ui/Modal";
import { Skeleton } from "@/shared/ui/Skeleton";

import { ASSET_ANALYSIS_LABELS } from "../utils/asset-analysis-labels";

/** Des signaux ou une note gardés, rouverts tels qu'ils étaient affichés, sans recalcul (UI-09). */
export function SavedAssetAnalysisModal({
  analysisId,
  onClose,
}: {
  analysisId: string | null;
  onClose: () => void;
}) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const { analysis, error, retry } = useAssetAnalysis(analysisId);
  return (
    <Modal
      open={analysisId !== null}
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onClose();
        }
      }}
      title={
        analysis === null
          ? "Analyse gardée"
          : `${ASSET_ANALYSIS_LABELS[analysis.kind]} : ${analysis.symbol}`
      }
      {...(analysis === null
        ? {}
        : { description: `Gardée le ${formatDateTime(analysis.createdAt, timezone)}.` })}
      isWide
    >
      {analysis?.assetScore != null && <AssetScoreView score={analysis.assetScore} />}
      {analysis?.marketSignals != null && <SignalsView signals={analysis.marketSignals} />}
      {analysis === null && error !== null && (
        <ErrorState message="Cette analyse est indisponible pour le moment." onRetry={retry} />
      )}
      {analysis === null && error === null && <Skeleton className="h-96" />}
    </Modal>
  );
}
