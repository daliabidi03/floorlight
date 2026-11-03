import { SourcesLine } from "@/features/markets/components/SourcesLine";
import { ModelComparisonTable } from "@/features/predictions/components/ModelComparisonTable";
import type { TrendModelResponse } from "@/shared/lib/api/generated/ai-service";
import { formatDate, formatDateTime, formatPoints } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { HorizontalBars } from "@/shared/ui/charts/HorizontalBars";
import { DataBadge } from "@/shared/ui/DataBadge";
import { Modal } from "@/shared/ui/Modal";
import { TermLabel } from "@/shared/ui/TermLabel";

interface TrendModelDetailModalProps {
  model: TrendModelResponse | null;
  onClose: () => void;
}

/**
 * Le détail d'une version (ADM-07, NFR-09) : mesures de chaque modèle face à la référence,
 * importance globale des variables, période de test, sources, graine et exécution MLflow.
 */
export function TrendModelDetailModal({ model, onClose }: TrendModelDetailModalProps) {
  const timezone = usePreferencesStore((state) => state.timezone);
  return (
    <Modal
      open={model !== null}
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onClose();
        }
      }}
      title={model === null ? "Version" : `${model.symbol} · version ${String(model.version)}`}
      isWide
    >
      {model !== null && (
        <div className="flex flex-col gap-5">
          <p className="flex flex-wrap items-center gap-2 text-sm text-text-muted">
            Entraînée le {formatDateTime(model.trainedAt, timezone)} sur les séances du{" "}
            {formatDate(model.firstDay)} au {formatDate(model.lastDay)}
            {model.hasSyntheticDays && <DataBadge kind="synthetic" />}
          </p>
          <section className="flex flex-col gap-2">
            <h3 className="text-base">
              Comparaison en <TermLabel label="validation walk-forward" code="walk-forward" />
            </h3>
            <p className="text-sm text-text-muted">
              Séances de test du {formatDate(model.firstTestDay)} au {formatDate(model.lastTestDay)}
              .
            </p>
            <ModelComparisonTable model={model} />
          </section>
          <section className="flex flex-col gap-2">
            <h3 className="text-base">
              <TermLabel
                label={`Importance des variables pour ${model.chosenLabel}`}
                code="feature-importance"
              />
            </h3>
            <HorizontalBars
              label={`Importance moyenne de chaque variable pour ${model.chosenLabel}`}
              bars={model.globalImportance.map((item) => ({
                key: item.feature,
                label: item.label,
                value: item.importance,
                valueText: formatPoints(item.importance).replace(/^\+/, ""),
              }))}
            />
          </section>
          <section className="flex flex-col gap-1 text-sm text-text-muted">
            <h3 className="text-base text-text">Reproductibilité</h3>
            <p>
              Graine {model.seed} · exécution MLflow{" "}
              <span className="font-numeric text-text">{model.mlflowRunId}</span>
            </p>
            <SourcesLine sources={model.dataSources} timezone={timezone} />
          </section>
        </div>
      )}
    </Modal>
  );
}
