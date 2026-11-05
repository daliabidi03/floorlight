import { useState } from "react";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import { SIDE_LABELS, STATUS_LABELS } from "@/features/trading/utils/labels";
import { formatNumber } from "@/shared/i18n/format";
import type { ProposalResponse } from "@/shared/lib/api/generated/ai-service";
import type {
  PlannedOrderResponse,
  RebalanceResultResponse,
} from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useApplyRebalanceAction, useRebalancePreview } from "../hooks/useRebalance";

const WEIGHT_DECIMALS = 6;
const QUANTITY_DIGITS = 4;

function orderText(order: PlannedOrderResponse): string {
  return `${SIDE_LABELS[order.side]} de ${formatNumber(order.quantity, 0, QUANTITY_DIGITS)} ${order.symbol}`;
}

function resultText(result: RebalanceResultResponse): string {
  if (result.problem !== null) {
    return `Refusé : ${result.problem}`;
  }
  return result.status === null ? "Refusé" : STATUS_LABELS[result.status];
}

/**
 * Appliquer une proposition en un clic, après confirmation (IA-PRD-02) : la fenêtre montre les
 * ordres aux cours du moment, puis le résultat de chacun. Rien ne part sans le second clic.
 */
export function ApplyRecommendationModal({
  portfolioId,
  proposal,
}: {
  portfolioId: string;
  proposal: ProposalResponse;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const preview = useRebalancePreview();
  const apply = useApplyRebalanceAction();
  const request = {
    targets: proposal.lines.map((line) => ({
      symbol: line.symbol,
      weight: Number(line.targetWeight.toFixed(WEIGHT_DECIMALS)),
    })),
  };
  const orders = preview.data?.status === 200 ? preview.data.data.orders : null;
  const results = apply.data?.status === 201 ? apply.data.data.results : null;
  const previewProblem = preview.error === null ? null : toProblem(preview.error);
  const applyProblem = apply.error === null ? null : toProblem(apply.error);
  const canConfirm = orders !== null && orders.length > 0 && results === null;

  function changeOpen(next: boolean) {
    setIsOpen(next);
    if (next) {
      setIdempotencyKey(crypto.randomUUID());
      apply.reset();
      preview.mutate({ portfolioId, data: request });
    }
  }

  return (
    <Modal
      open={isOpen}
      onOpenChange={changeOpen}
      title={`Appliquer : ${proposal.allocation.label}`}
      description="Des ordres au marché, aux cours du moment. Les ventes passent d'abord."
      trigger={<Button variant="secondary">Appliquer cette proposition</Button>}
      footer={
        <>
          <Button
            variant="secondary"
            onClick={() => {
              setIsOpen(false);
            }}
          >
            {results === null ? "Annuler" : "Fermer"}
          </Button>
          {canConfirm && (
            <Button
              disabled={apply.isPending}
              onClick={() => {
                apply.mutate({
                  portfolioId,
                  data: request,
                  headers: { "Idempotency-Key": idempotencyKey },
                });
              }}
            >
              {orders.length > 1
                ? `Confirmer les ${String(orders.length)} ordres`
                : "Confirmer l'ordre"}
            </Button>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-3">
        {preview.isPending && <Skeleton className="h-20 w-full" />}
        {previewProblem !== null && <ProblemNotice problem={previewProblem} />}
        {applyProblem !== null && <ProblemNotice problem={applyProblem} />}
        {orders?.length === 0 && (
          <p className="text-sm text-text-muted">
            Le portefeuille est déjà proche de cette répartition : aucun ordre à passer.
          </p>
        )}
        {results === null && orders !== null && orders.length > 0 && (
          <ul aria-label="Ordres à passer" className="flex flex-col gap-1 text-sm text-text">
            {orders.map((order) => (
              <li key={order.symbol}>{orderText(order)}</li>
            ))}
          </ul>
        )}
        {results !== null && (
          <ul aria-label="Résultat des ordres" className="flex flex-col gap-1 text-sm text-text">
            {results.map((result) => (
              <li key={result.symbol}>
                {orderText(result)} : {resultText(result)}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}
