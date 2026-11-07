import { BrainCircuit } from "lucide-react";

import { formatDateTime } from "@/shared/i18n/format";
import type { AssetAnalysisResponse } from "@/shared/lib/api/generated/ai-service";
import { Button } from "@/shared/ui/Button";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";

import { ASSET_ANALYSIS_LABELS } from "../utils/asset-analysis-labels";

function summaryOf(analysis: AssetAnalysisResponse): string {
  if (analysis.assetScore !== null) {
    const { riskScore, performanceScore } = analysis.assetScore;
    return `Risque ${String(riskScore)}, performance ${String(performanceScore)}`;
  }
  return analysis.marketSignals?.regime?.label ?? "Sans régime";
}

interface SavedAssetAnalysesTableProps {
  analyses: AssetAnalysisResponse[];
  onOpen: (analysisId: string) => void;
}

/** Signaux et notes gardés (IA-PRD-03, IA-PRD-04, UI-09), rouvrables tels qu'ils étaient affichés. */
export function SavedAssetAnalysesTable({ analyses, onOpen }: SavedAssetAnalysesTableProps) {
  return (
    <DataTable<AssetAnalysisResponse>
      caption="Mes signaux et notes gardés"
      rows={analyses}
      getRowId={(analysis) => analysis.id}
      csvFileName="mes-signaux-et-notes.csv"
      hasCardsOnPhone
      emptyState={
        <EmptyState
          isCompact
          icon={<BrainCircuit size={24} aria-hidden="true" />}
          title="Rien de gardé pour l'instant"
          description="Sur la fiche d'un instrument, « Garder dans Mes analyses » fige le régime ou les notes du jour."
          action={
            <ButtonLink to="/markets" variant="secondary">
              Voir les marchés
            </ButtonLink>
          }
        />
      }
      columns={[
        {
          key: "symbol",
          header: "Instrument",
          render: (analysis) => analysis.symbol,
          sortValue: (analysis) => analysis.symbol,
          csvValue: (analysis) => analysis.symbol,
        },
        {
          key: "kind",
          header: "Analyse",
          render: (analysis) => ASSET_ANALYSIS_LABELS[analysis.kind],
          sortValue: (analysis) => analysis.kind,
          csvValue: (analysis) => ASSET_ANALYSIS_LABELS[analysis.kind],
        },
        {
          key: "summary",
          header: "Résultat",
          render: summaryOf,
          csvValue: summaryOf,
        },
        {
          key: "createdAt",
          header: "Gardée le",
          render: (analysis) => formatDateTime(analysis.createdAt),
          sortValue: (analysis) => analysis.createdAt,
          csvValue: (analysis) => analysis.createdAt,
        },
        {
          key: "open",
          header: "Ouvrir",
          render: (analysis) => (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                onOpen(analysis.id);
              }}
            >
              Rouvrir <span className="sr-only">l'analyse de {analysis.symbol}</span>
            </Button>
          ),
        },
      ]}
    />
  );
}
