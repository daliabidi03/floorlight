import type {
  CurveParametersResponse,
  ParameterValue,
} from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { Card } from "@/shared/ui/Card";
import { DataTable, type DataTableColumn } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useModelParameters } from "../hooks/useModelParameters";
import { PARAMETER_DISPLAY, formatParameter, isAdjusted } from "../utils/model-parameters";
import { CurveParametersModal } from "./CurveParametersModal";

function ParameterList({
  parameters,
  currency,
}: {
  parameters: ParameterValue[];
  currency: string;
}) {
  return (
    <ul className="flex flex-col gap-0.5">
      {parameters.map(({ name, value }) => (
        <li key={name} className="whitespace-nowrap">
          <span className="text-text-muted">{PARAMETER_DISPLAY[name].label} : </span>
          <span className="font-numeric">{formatParameter(name, value, currency)}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Courbes des taux des obligations (ADM-06, ADR-022 D11) : la dynamique de Vasicek des facteurs de
 * Nelson-Siegel de chaque devise ; « réglée » signale une courbe écartée de ses valeurs par défaut.
 */
export function YieldCurvesPanel() {
  const { parameters, isLoading, error, retry } = useModelParameters();

  if (isLoading) {
    return <Skeleton className="h-64 w-full" />;
  }
  if (error !== null || parameters === null) {
    const problem = toProblem(error);
    return (
      <ErrorState message={problem.detail} correlationId={problem.correlationId} onRetry={retry} />
    );
  }

  const columns: DataTableColumn<CurveParametersResponse>[] = [
    {
      key: "currency",
      header: "Devise",
      render: (curve) => (
        <span className="flex flex-col">
          <span className="font-numeric">{curve.currency}</span>
          {isAdjusted(curve.parameters, curve.defaults) && (
            <span className="text-xs text-accent-text">réglée</span>
          )}
        </span>
      ),
    },
    {
      key: "parameters",
      header: "Paramètres",
      render: (curve) => <ParameterList parameters={curve.parameters} currency={curve.currency} />,
    },
    {
      key: "action",
      header: "Action",
      render: (curve) => <CurveParametersModal curve={curve} limits={parameters.limits} />,
    },
  ];

  return (
    <Card title="Courbes des taux des obligations">
      <p className="mb-4 text-sm text-text-muted">
        Le prix de chaque obligation se déduit de la courbe des taux de sa devise.
      </p>
      <DataTable
        caption="Dynamique des courbes des taux"
        columns={columns}
        rows={parameters.curves}
        getRowId={(curve) => curve.currency}
        emptyState={
          <EmptyState
            title="Aucune courbe des taux"
            description="Aucune obligation n'est simulée : ajoutez-en une dans « Données de marché et actualités », sa courbe apparaîtra ici."
          />
        }
      />
    </Card>
  );
}
