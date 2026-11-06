import { Pencil } from "lucide-react";
import { useState } from "react";

import { formatDateTime, formatRate } from "@/shared/i18n/format";
import type { ThresholdResponse } from "@/shared/lib/api/generated/risk-lab";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { DataTable } from "@/shared/ui/DataTable";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useStressThresholds } from "../hooks/useStressAdmin";
import { StressThresholdModal } from "./StressThresholdModal";

const RATE_DIGITS = 1;

/** Les seuils des zones verte, orange et rouge (ST-MDL-04), réglables par l'administrateur. */
export function StressThresholdsCard() {
  const { thresholds, problem, retry } = useStressThresholds();
  const [edited, setEdited] = useState<ThresholdResponse | null>(null);
  return (
    <Card
      title="Seuils des zones"
      description="Au-delà du seuil orange, la vigilance ; au-delà du rouge, l'alerte. Le seuil rouge de solvabilité sert aussi de minimum au besoin en capital."
    >
      {thresholds !== null && (
        <DataTable<ThresholdResponse>
          caption="Seuils des zones"
          rows={thresholds}
          getRowId={(threshold) => threshold.code}
          emptyState={null}
          hasCardsOnPhone
          columns={[
            { key: "label", header: "Indicateur", render: (threshold) => threshold.label },
            {
              key: "orange",
              header: "Orange",
              isNumeric: true,
              render: (threshold) => formatRate(threshold.orange, RATE_DIGITS),
            },
            {
              key: "red",
              header: "Rouge",
              isNumeric: true,
              render: (threshold) => formatRate(threshold.red, RATE_DIGITS),
            },
            {
              key: "changed",
              header: "Réglé le",
              render: (threshold) =>
                threshold.changedAt === null
                  ? "Valeur par défaut"
                  : formatDateTime(threshold.changedAt),
            },
            {
              key: "actions",
              header: "Actions",
              render: (threshold) => (
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<Pencil size={16} aria-hidden="true" />}
                  aria-label={`Régler ${threshold.label}`}
                  onClick={() => {
                    setEdited(threshold);
                  }}
                >
                  Régler
                </Button>
              ),
            },
          ]}
        />
      )}
      {problem !== null && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      )}
      {thresholds === null && problem === null && <Skeleton className="h-48 w-full" />}
      {edited !== null && (
        <StressThresholdModal
          key={edited.code}
          threshold={edited}
          onClose={() => {
            setEdited(null);
          }}
        />
      )}
    </Card>
  );
}
