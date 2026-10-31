import { useState } from "react";
import { Link } from "react-router";

import { RiskScoreGauge } from "@/features/portfolios/components/RiskScoreGauge";
import { formatMoney, formatRate } from "@/shared/i18n/format";
import { DataBadge } from "@/shared/ui/DataBadge";
import { ErrorState } from "@/shared/ui/ErrorState";
import { RangeField } from "@/shared/ui/RangeField";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TermLabel } from "@/shared/ui/TermLabel";

import { useChapterVisibility } from "../hooks/useChapterVisibility";
import { useRiskPreview } from "../hooks/useRiskPreview";
import { DEFAULT_ANNUAL_VOLATILITY, DEMO_CURRENCY, DEMO_PRICE } from "../utils/demo-order";
import { RiskLamp } from "./RiskLamp";

const DEFAULT_QUANTITY = 300;

/**
 * Le feu de risque de la page d'accueil, en version compacte (ADR-015 D3) : le visiteur bouge la
 * quantité, core-api recalcule le feu et la VaR avec les limites de la plateforme. Le détail et la
 * formule sont sur la page « Découvrir ».
 */
export function RiskLightCard() {
  const { ref, isNear } = useChapterVisibility();
  const [quantity, setQuantity] = useState(DEFAULT_QUANTITY);
  const { preview, isLoading, isUpdating, hasError, correlationId, retry } = useRiskPreview(
    quantity,
    DEFAULT_ANNUAL_VOLATILITY,
    isNear,
  );
  const usd = (amount: string) => formatMoney(amount, DEMO_CURRENCY);
  return (
    <article
      ref={ref}
      aria-labelledby="risk-light-title"
      className="flex flex-col gap-4 rounded-card border border-border bg-surface-1 p-5"
    >
      <header className="flex items-start justify-between gap-3">
        <div>
          <h3 id="risk-light-title" className="text-lg">
            Le feu de risque
          </h3>
          <p className="mt-1 text-sm text-text-muted">
            Avant chaque ordre, la plateforme compare la position aux limites du portefeuille.
          </p>
        </div>
        <DataBadge kind="simulated" isCompact />
      </header>
      <RangeField
        label="Quantité achetée"
        value={quantity}
        min={0}
        max={1000}
        step={10}
        onChange={setQuantity}
        valueText={`${String(quantity)} actions`}
        description={`À ${usd(String(DEMO_PRICE))} l'action, dans un portefeuille de démonstration.`}
      />
      {(isLoading || (preview === null && !hasError)) && <Skeleton className="h-28 w-full" />}
      {hasError && (
        <ErrorState
          message="Le feu de risque n'a pas pu être calculé."
          correlationId={correlationId}
          onRetry={retry}
        />
      )}
      {preview !== null && (
        <div aria-busy={isUpdating} className="flex flex-col gap-3">
          <div className="grid grid-cols-[auto_1fr] items-center gap-4">
            <RiskLamp light={preview.light} />
            <RiskScoreGauge
              light={preview.light}
              score={preview.score}
              note="Repère à 60 : seuil d'avertissement."
            />
          </div>
          <p className="text-sm">
            <TermLabel label="VaR 95 % à 1 jour" code="parametric-var" /> :{" "}
            <span className="font-numeric">{usd(preview.valueAtRisk)}</span> · part du portefeuille{" "}
            <span className="font-numeric">{formatRate(preview.positionWeight, 1)}</span>
          </p>
          <p className="text-sm text-text-muted">{preview.reasons[0] ?? ""}</p>
        </div>
      )}
      <Link
        to="/discover#le-risque"
        className="mt-auto text-sm text-accent-text underline-offset-2 hover:underline"
      >
        La formule et le détail, sur la page Découvrir
      </Link>
    </article>
  );
}
