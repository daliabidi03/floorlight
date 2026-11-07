import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { formatRate } from "@/shared/i18n/format";
import {
  getGetScreeningThresholdsQueryKey,
  useChangeScreeningThresholds,
  useGetScreeningThresholds,
} from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { AssumptionMention } from "@/shared/ui/AssumptionMention";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Notice } from "@/shared/ui/Notice";
import { RangeField } from "@/shared/ui/RangeField";
import { Skeleton } from "@/shared/ui/Skeleton";

const MIN_SHARE = 0.05;
const MAX_SHARE = 0.5;
const MIN_REVENUE_SHARE = 0.01;
const MAX_REVENUE_SHARE = 0.2;
const STEP = 0.01;
const ASSUMPTION = "Hypothèse à valider par l'encadrant";

/** Les seuils du filtre de conformité islamique (EXT-05) : réglés ici, inscrits au journal. */
function ThresholdsForm({ debt, cash, revenue }: { debt: number; cash: number; revenue: number }) {
  const queryClient = useQueryClient();
  const [maxDebtShare, setMaxDebtShare] = useState(debt);
  const [maxCashShare, setMaxCashShare] = useState(cash);
  const [maxRevenueShare, setMaxRevenueShare] = useState(revenue);
  const change = useChangeScreeningThresholds({
    mutation: {
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: getGetScreeningThresholdsQueryKey() });
      },
    },
  });
  return (
    <div className="flex max-w-xl flex-col gap-3">
      <RangeField
        label="Dette portant intérêt, en part de la capitalisation"
        min={MIN_SHARE}
        max={MAX_SHARE}
        step={STEP}
        value={maxDebtShare}
        valueText={formatRate(maxDebtShare, 0)}
        onChange={setMaxDebtShare}
      />
      <RangeField
        label="Liquidités et placements à intérêt, en part de la capitalisation"
        min={MIN_SHARE}
        max={MAX_SHARE}
        step={STEP}
        value={maxCashShare}
        valueText={formatRate(maxCashShare, 0)}
        onChange={setMaxCashShare}
      />
      <RangeField
        label="Revenus non conformes, en part du chiffre d'affaires"
        min={MIN_REVENUE_SHARE}
        max={MAX_REVENUE_SHARE}
        step={STEP}
        value={maxRevenueShare}
        valueText={formatRate(maxRevenueShare, 0)}
        onChange={setMaxRevenueShare}
      />
      <div>
        <Button
          variant="secondary"
          disabled={change.isPending}
          onClick={() => {
            change.mutate({
              data: {
                maxDebtShare: maxDebtShare.toFixed(2),
                maxCashShare: maxCashShare.toFixed(2),
                maxNonCompliantRevenueShare: maxRevenueShare.toFixed(2),
              },
            });
          }}
        >
          Enregistrer les seuils
        </Button>
      </div>
      {change.isSuccess && (
        <Notice tone="success" title="Seuils enregistrés">
          Le filtre les applique dès maintenant, et le journal d'audit garde la trace du changement.
        </Notice>
      )}
      {change.error !== null && (
        <Notice tone="error" title="Seuils refusés">
          {toProblem(change.error).detail}
        </Notice>
      )}
    </div>
  );
}

export function IslamicScreeningSettingsCard() {
  const query = useGetScreeningThresholds();
  const thresholds = query.data?.status === 200 ? query.data.data : null;
  return (
    <Card
      title="Filtre de conformité islamique"
      description="Par défaut, les seuils de la norme 21 de l'AAOIFI : un chiffre doit rester strictement dessous."
    >
      {thresholds === null && query.error === null && <Skeleton className="h-40 w-full" />}
      {query.error !== null && (
        <ErrorState message={toProblem(query.error).detail} onRetry={() => void query.refetch()} />
      )}
      {thresholds !== null && (
        <div className="flex flex-col gap-3">
          <AssumptionMention text={ASSUMPTION} />
          <ThresholdsForm
            debt={Number(thresholds.maxDebtShare)}
            cash={Number(thresholds.maxCashShare)}
            revenue={Number(thresholds.maxNonCompliantRevenueShare)}
          />
        </div>
      )}
    </Card>
  );
}
