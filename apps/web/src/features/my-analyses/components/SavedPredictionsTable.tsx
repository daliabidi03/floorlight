import { BrainCircuit } from "lucide-react";

import { DIRECTION_LABELS, intervalText } from "@/features/predictions/utils/prediction-text";
import { formatDate, formatDateTime } from "@/shared/i18n/format";
import type { PredictionAnalysisResponse } from "@/shared/lib/api/generated/ai-service";
import { csvDecimal } from "@/shared/lib/csv";
import { Button } from "@/shared/ui/Button";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { ChangeValue } from "@/shared/ui/ChangeValue";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";

interface SavedPredictionsTableProps {
  analyses: PredictionAnalysisResponse[];
  onOpen: (analysisId: string) => void;
}

/**
 * Mes prédictions gardées (IA-PRD-01, UI-09) : chacune se rouvre telle qu'elle était affichée, avec
 * son explication ; la liste s'exporte en CSV.
 */
export function SavedPredictionsTable({ analyses, onOpen }: SavedPredictionsTableProps) {
  return (
    <DataTable<PredictionAnalysisResponse>
      caption="Mes prédictions gardées"
      rows={analyses}
      getRowId={(analysis) => analysis.id}
      csvFileName="mes-predictions.csv"
      csvOnlyColumns={[
        { header: "Borne basse", value: (analysis) => csvDecimal(analysis.prediction.lowerChange) },
        { header: "Borne haute", value: (analysis) => csvDecimal(analysis.prediction.upperChange) },
        { header: "Modèle", value: (analysis) => analysis.prediction.model.chosenLabel },
        { header: "Version", value: (analysis) => String(analysis.prediction.model.version) },
      ]}
      emptyState={
        <EmptyState
          isCompact
          icon={<BrainCircuit size={24} aria-hidden="true" />}
          title="Aucune prédiction gardée"
          description="Ouvrez la fiche d'un instrument, puis « Garder dans Mes analyses » sous sa tendance prévue."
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
          render: (analysis) => (
            <span className="flex flex-wrap items-center gap-2">
              {analysis.symbol}
              {analysis.prediction.hasSyntheticDays && <DataBadge kind="synthetic" />}
            </span>
          ),
          sortValue: (analysis) => analysis.symbol,
          csvValue: (analysis) => analysis.symbol,
        },
        {
          key: "from",
          header: "Depuis la clôture du",
          render: (analysis) => formatDate(analysis.prediction.lastDay),
          sortValue: (analysis) => analysis.prediction.lastDay,
          csvValue: (analysis) => analysis.prediction.lastDay,
        },
        {
          key: "direction",
          header: "Sens",
          render: (analysis) => DIRECTION_LABELS[analysis.prediction.direction],
          sortValue: (analysis) => analysis.prediction.direction,
          csvValue: (analysis) => analysis.prediction.direction,
        },
        {
          key: "expected",
          header: "Variation prévue",
          isNumeric: true,
          render: (analysis) => <ChangeValue ratio={analysis.prediction.expectedChange} />,
          sortValue: (analysis) => analysis.prediction.expectedChange,
          csvValue: (analysis) => csvDecimal(analysis.prediction.expectedChange),
        },
        {
          key: "interval",
          header: "Intervalle",
          render: (analysis) => intervalText(analysis.prediction),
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
              Rouvrir <span className="sr-only">la prédiction de {analysis.symbol}</span>
            </Button>
          ),
        },
      ]}
    />
  );
}
