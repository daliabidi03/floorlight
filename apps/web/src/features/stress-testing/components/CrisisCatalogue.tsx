import { useState } from "react";

import type { CrisisSummaryResponse } from "@/shared/lib/api/generated/risk-lab";
import { Card } from "@/shared/ui/Card";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Modal } from "@/shared/ui/Modal";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useCrises } from "../hooks/useCrises";
import { CrisisSheet } from "./CrisisSheet";

/** Une crise : sa carte, et sa fiche au clic (EXT-164). */
function CrisisCard({
  crisis,
  onReplay,
}: {
  crisis: CrisisSummaryResponse;
  onReplay?: (code: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <li className="flex">
      <Modal
        open={isOpen}
        onOpenChange={setIsOpen}
        isWide
        title={crisis.name}
        description={`${crisis.country} · ${crisis.period}`}
        trigger={
          <button
            type="button"
            className="flex w-full flex-col gap-1.5 rounded-card border border-border bg-surface-1 p-4 text-left transition-colors hover:border-accent focus-visible:outline-2 focus-visible:outline-accent"
          >
            <span className="font-numeric text-xs text-text-muted">
              {crisis.country} · {String(crisis.firstYear)}
            </span>
            <span className="font-medium text-text">{crisis.name}</span>
            <span className="line-clamp-2 text-sm text-text-muted">{crisis.summary}</span>
          </button>
        }
      >
        {isOpen && (
          <CrisisSheet
            code={crisis.code}
            onReplay={
              onReplay === undefined
                ? undefined
                : () => {
                    setIsOpen(false);
                    onReplay(crisis.code);
                  }
            }
          />
        )}
      </Modal>
    </li>
  );
}

/**
 * Les crises rejouées (EXT-163) : chacune sur les vrais chiffres du pays où elle a frappé, et sa
 * fiche au clic (EXT-164). « Rejouer sur une banque » ouvre « Lancer un test » avec la crise
 * choisie (EXT-188).
 */
export function CrisisCatalogue({ onReplay }: { onReplay?: (code: string) => void }) {
  const { crises, problem, retry } = useCrises();
  return (
    <Card title="Crises rejouées">
      {problem !== null ? (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      ) : crises === null ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <ul
          aria-label="Les crises rejouées, de la plus ancienne à la plus récente"
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3"
        >
          {crises.map((crisis) => (
            <CrisisCard key={crisis.code} crisis={crisis} onReplay={onReplay} />
          ))}
        </ul>
      )}
    </Card>
  );
}
