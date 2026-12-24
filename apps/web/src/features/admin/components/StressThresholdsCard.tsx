import { Pencil } from "lucide-react";
import { useState } from "react";

import { formatDateTime, formatRate } from "@/shared/i18n/format";
import type { ThresholdResponse } from "@/shared/lib/api/generated/risk-lab";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { DataTable, type DataTableColumn } from "@/shared/ui/DataTable";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useStressThresholds } from "../hooks/useStressAdmin";
import { StressThresholdModal } from "./StressThresholdModal";

const RATE_DIGITS = 1;

/** La valeur de départ d'un groupe de banques, ou un tiret si la BCT ne la publie pas. */
function startingValue(value: number | null): string {
  return value === null ? "—" : formatRate(value, RATE_DIGITS);
}

/**
 * Le texte des repères de lecture, le même pour chacun : dit une fois sous le tableau, pas à chaque
 * ligne (EXT-250) ; null si le serveur en distingue plusieurs.
 */
function sharedReadingNote(thresholds: ThresholdResponse[]): string | null {
  const texts = new Set(
    thresholds.filter((item) => item.basis !== "REGULATORY").map((item) => item.basisText),
  );
  return texts.size === 1 ? ([...texts][0] ?? null) : null;
}

/** Règle de la BCT (avec son lien) ou repère de lecture, puis la raison en une phrase (EXT-71). */
function ThresholdBasisNote({
  threshold,
  sharedNote,
}: {
  threshold: ThresholdResponse;
  sharedNote: string | null;
}) {
  const isRule = threshold.basis === "REGULATORY";
  return (
    <span className="flex max-w-sm flex-col gap-0.5">
      <span className="font-medium text-text">
        {isRule ? "Règle de la BCT" : "Repère de lecture"}
      </span>
      <span className="text-xs text-text-muted">
        {threshold.basisText !== sharedNote && threshold.basisText}
        {threshold.sourceUrl !== null && (
          <>
            {" "}
            <a
              href={threshold.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent-text underline underline-offset-2"
            >
              La source
              <span className="sr-only"> : {threshold.sourceName} (nouvel onglet)</span>
            </a>
          </>
        )}
      </span>
    </span>
  );
}

/**
 * Les seuils des zones verte, orange et rouge (ST-MDL-04), réglables par l'administrateur ; lus
 * sans bouton « Régler » par l'analyste (EXT-123).
 */
export function StressThresholdsCard({ canChange }: { canChange: boolean }) {
  const { thresholds, problem, retry } = useStressThresholds();
  const sharedNote = thresholds === null ? null : sharedReadingNote(thresholds);
  const [edited, setEdited] = useState<ThresholdResponse | null>(null);
  const actions: DataTableColumn<ThresholdResponse> = {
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
  };
  return (
    <Card
      title="Seuils des zones"
      description="Au-delà de l'orange, la vigilance ; au-delà du rouge, l'alerte. Le rouge de la solvabilité est aussi le minimum du capital à lever."
    >
      {thresholds !== null && (
        <DataTable<ThresholdResponse>
          caption="Seuils des zones"
          rows={thresholds}
          getRowId={(threshold) => threshold.code}
          emptyState={null}
          hasCardsOnPhone
          isDense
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
              key: "conventional",
              header: `Conventionnelles fin ${String(thresholds[0]?.baseYear ?? "")}`,
              isNumeric: true,
              render: (threshold) => startingValue(threshold.conventionalValue),
            },
            {
              key: "islamic",
              header: `Islamiques fin ${String(thresholds[0]?.baseYear ?? "")}`,
              isNumeric: true,
              render: (threshold) => startingValue(threshold.islamicValue),
            },
            {
              key: "basis",
              header: "D'où vient ce seuil",
              render: (threshold) => (
                <ThresholdBasisNote threshold={threshold} sharedNote={sharedNote} />
              ),
              csvValue: (threshold) => threshold.basisText,
            },
            {
              key: "changed",
              header: "Réglé le",
              render: (threshold) =>
                threshold.changedAt === null
                  ? "Valeur par défaut"
                  : formatDateTime(threshold.changedAt),
            },
            ...(canChange ? [actions] : []),
          ]}
        />
      )}
      {sharedNote !== null && (
        <p className="mt-3 text-sm text-text-muted">
          <span className="font-medium text-text">Repère de lecture</span> : {sharedNote}
        </p>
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
