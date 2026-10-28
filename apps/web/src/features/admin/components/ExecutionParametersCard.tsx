import { ASSET_CLASS_LABELS } from "@/features/markets/utils/labels";
import { formatPlainNumber } from "@/shared/i18n/format";
import type { ExecutionParametersResponse } from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { Card } from "@/shared/ui/Card";
import { DataTable, type DataTableColumn } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { useExecutionParameters } from "../hooks/useExecutionParameters";
import { EXECUTION_FIELD_ORDER, EXECUTION_FIELDS } from "../utils/execution-parameters";
import { ExecutionParametersModal } from "./ExecutionParametersModal";

const COLUMNS: DataTableColumn<ExecutionParametersResponse>[] = [
  {
    key: "assetClass",
    header: "Classe d'actifs",
    render: (row) => ASSET_CLASS_LABELS[row.assetClass].plural,
  },
  ...EXECUTION_FIELD_ORDER.map((field): DataTableColumn<ExecutionParametersResponse> => ({
    key: field,
    header: EXECUTION_FIELDS[field].label,
    ...(EXECUTION_FIELDS[field].glossaryCode === undefined
      ? {}
      : { glossaryCode: EXECUTION_FIELDS[field].glossaryCode }),
    isNumeric: true,
    render: (row) => formatPlainNumber(row[field], 4),
  })),
  {
    key: "actions",
    header: "Actions",
    render: (row) => <ExecutionParametersModal parameters={row} />,
  },
];

/**
 * Coûts du modèle d'exécution unique (TRD-02, ADR-002 D7) : fourchette, frais, impact de la taille,
 * exécution partielle. Les mêmes règles servent au trading, au backtesting et à l'agent IA.
 */
export function ExecutionParametersCard() {
  const { model, isLoading, error, retry } = useExecutionParameters();
  return (
    <Card
      title="Coûts d'exécution"
      description={
        model === null
          ? "Fourchette, frais et glissement de chaque classe d'actifs."
          : `Modèle d'exécution ${model.modelVersion} : fourchette, frais et glissement de chaque classe d'actifs.`
      }
    >
      {isLoading && <Skeleton className="h-40 w-full" />}
      {error !== null && (
        <ErrorState
          message={toProblem(error).detail}
          correlationId={toProblem(error).correlationId}
          onRetry={retry}
        />
      )}
      {model !== null && (
        <>
          <DataTable
            caption="Coûts d'exécution par classe d'actifs"
            columns={COLUMNS}
            rows={model.assetClasses}
            getRowId={(row) => row.assetClass}
            emptyState={
              <EmptyState
                title="Aucun paramètre"
                description="Les paramètres d'exécution n'ont pas été chargés."
              />
            }
          />
          <TakeawayLine>
            un ordre paie la moitié de la fourchette, des frais proportionnels et un glissement qui
            croît comme la racine carrée de sa part du volume quotidien.
          </TakeawayLine>
        </>
      )}
    </Card>
  );
}
