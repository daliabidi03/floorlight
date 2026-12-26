import { CircleCheck, OctagonX, TriangleAlert } from "lucide-react";
import { useState } from "react";

import { LIGHT_LABELS } from "@/features/portfolios/utils/limit-labels";
import { formatPlainNumber, formatRate } from "@/shared/i18n/format";
import type { PreTradeCheckResponse } from "@/shared/lib/api/generated/core-api";
import { classNames } from "@/shared/lib/class-names";
import { CapitalTower } from "@/shared/ui/CapitalTower";

const LIGHT_STYLES = {
  GREEN: { text: "text-gain-text", Icon: CircleCheck },
  ORANGE: { text: "text-warning-text", Icon: TriangleAlert },
  RED: { text: "text-loss-text", Icon: OctagonX },
};

interface TradeTowerProps {
  check: PreTradeCheckResponse | null;
  isLoading: boolean;
  hasProblem: boolean;
  symbol: string;
  /** Quantité détenue et, à la vente, quantité demandée. */
  held: string;
  soldQuantity: number | null;
  closedReason: string | null;
}

/** La tour et ses chiffres, ceux du feu de risque : part de l'instrument avant et après l'ordre. */
export function TradeTower(props: TradeTowerProps) {
  const { check, isLoading, hasProblem, symbol, held, soldQuantity, closedReason } = props;
  // Pendant un calcul, les derniers étages restent, pâlis et sans chiffres : rien ne clignote
  const [last, setLast] = useState<PreTradeCheckResponse | null>(null);
  if (check !== null && check !== last) {
    setLast(check);
  }
  const shown = closedReason !== null || hasProblem ? null : (check ?? (isLoading ? last : null));
  const usage = shown?.usages.find((item) => item.kind === "MAX_POSITION_WEIGHT");
  const before = Number(usage?.before ?? 0);
  const after = Number(usage?.after ?? 0);
  const limit = usage?.blockingThreshold == null ? null : Number(usage.blockingThreshold);
  const status =
    closedReason ??
    (hasProblem
      ? "Étages éteints : le risque n'a pas pu être calculé."
      : isLoading
        ? "Calcul en cours…"
        : usage === undefined
          ? "Saisissez une quantité : les étages s'allument."
          : null);
  const style = check === null ? null : LIGHT_STYLES[check.light];
  return (
    <div className="flex items-center gap-4 sm:gap-6">
      <CapitalTower
        before={before}
        after={after}
        limit={limit}
        light={check === null || usage === undefined ? null : check.light}
        isDimmed={isLoading && check === null}
        className="w-28 sm:w-36"
      />
      <div className="flex min-w-0 flex-col gap-2 text-sm">
        {status !== null || usage === undefined ? (
          <p role="status" className="text-text-muted">
            {status}
          </p>
        ) : (
          <>
            <p>
              <span className="font-numeric block text-3xl font-medium text-text">
                {formatRate(usage.after, 1)}
              </span>
              du portefeuille sur {symbol} après cet ordre
            </p>
            <p className="text-text-muted">Avant : {formatRate(usage.before, 1)}</p>
            {limit !== null && (
              <p className="flex items-center gap-2 text-text-muted">
                <span aria-hidden="true" className="w-4 border-t-2 border-dashed border-text" />
                Limite : {formatRate(limit, 1)}
              </p>
            )}
            {check !== null && style !== null && (
              <p className={classNames("flex items-center gap-2 font-semibold", style.text)}>
                <style.Icon size={16} aria-hidden="true" />
                {LIGHT_LABELS[check.light]}
              </p>
            )}
            {check?.isBlocked === true && <p className="text-loss-text">{check.reasons[0]}</p>}
            {soldQuantity !== null && soldQuantity > Number(held) && (
              <p className="text-warning-text">
                Vous ne détenez que {formatPlainNumber(held, 8)} {symbol}.
              </p>
            )}
          </>
        )}
        <p className="text-xs text-text-muted">Un étage = 10 % du portefeuille.</p>
      </div>
    </div>
  );
}
