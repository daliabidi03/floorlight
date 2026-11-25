import type { ReactNode } from "react";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import { RiskScoreGauge } from "@/features/portfolios/components/RiskScoreGauge";
import { thresholdsText } from "@/features/portfolios/utils/limit-labels";
import { type ReferenceCurrency, formatAmount } from "@/shared/i18n/currencies";
import { formatRate } from "@/shared/i18n/format";
import type { PreTradeCheckResponse } from "@/shared/lib/api/generated/core-api";
import type { ProblemDetails } from "@/shared/lib/api/problem";
import { Notice } from "@/shared/ui/Notice";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TermLabel } from "@/shared/ui/TermLabel";

import { RiskUsagesModal } from "./RiskUsagesModal";

function BeforeAfter({ label, value, note }: { label: ReactNode; value: string; note?: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-text-muted">{label}</dt>
      <dd className="font-numeric text-sm text-text">{value}</dd>
      {note !== undefined && <dd className="text-xs text-text-muted">{note}</dd>}
    </div>
  );
}

/**
 * Feu de risque d'un ordre envisagé (RSK-01) : score de 0 à 100, couleur et mot, VaR et exposition
 * avant → après, trois raisons ; s'il bloque, ce qu'il faut faire. Tout vient du serveur.
 */
export function RiskLight({
  check,
  problem,
  isLoading,
  symbol,
}: {
  check: PreTradeCheckResponse | null;
  problem: ProblemDetails | null;
  isLoading: boolean;
  symbol: string;
}) {
  if (isLoading && check === null) {
    return <Skeleton className="h-28 w-full" />;
  }
  if (problem !== null) {
    return <ProblemNotice problem={problem} title="Feu de risque indisponible" />;
  }
  if (check === null) {
    return (
      <p className="text-sm text-text-muted">
        {/* L'instrument est souvent déjà choisi : seule la quantité manque (relecture n° 3, EXT-240) */}
        {symbol === ""
          ? "Choisissez l'instrument et la quantité. Le feu de risque dira l'effet de l'ordre."
          : "Saisissez la quantité : le feu de risque dira l'effet de l'ordre."}
      </p>
    );
  }
  const currency = check.referenceCurrency as ReferenceCurrency;
  const position = check.usages.find((usage) => usage.kind === "MAX_POSITION_WEIGHT");
  const var95 =
    check.varBeforeAmount === null || check.varAfterAmount === null
      ? "non calculée : historique trop court ou calcul indisponible"
      : `${formatAmount(check.varBeforeAmount, currency)} → ${formatAmount(check.varAfterAmount, currency)}`;
  return (
    <div className="flex flex-col gap-3">
      <RiskScoreGauge
        light={check.light}
        score={check.score}
        note="Repère à 60 : seuil d'avertissement, l'ordre passe ; 100 : seuil de blocage, l'ordre qui alourdit la part est refusé."
      />
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <BeforeAfter
          label={<TermLabel label="VaR 95 % à 1 jour" code="value-at-risk" />}
          value={var95}
        />
        <BeforeAfter
          label={<TermLabel label="Exposition" code="market-exposure" />}
          value={`${formatRate(check.exposureBefore, 1)} → ${formatRate(check.exposureAfter, 1)}`}
        />
        {position !== undefined && (
          <BeforeAfter
            label={<TermLabel label={`Part de ${symbol}`} code="position-weight" />}
            value={`${formatRate(position.before, 1)} → ${formatRate(position.after, 1)}`}
            note={thresholdsText(position.warningThreshold, position.blockingThreshold)}
          />
        )}
        {check.diversificationAfter !== null && (
          <BeforeAfter
            label={<TermLabel label="Diversification" code="diversification-score" />}
            value={`${check.diversificationBefore === null ? "aucune" : String(check.diversificationBefore)} → ${String(check.diversificationAfter)} sur 100`}
          />
        )}
      </dl>
      <ul
        aria-label="Raisons du feu de risque"
        className="flex list-disc flex-col gap-1 pl-5 text-sm"
      >
        {check.reasons.map((reason) => (
          <li key={reason}>{reason}</li>
        ))}
      </ul>
      {check.isBlocked && (
        <Notice tone="error" title="Ordre bloqué par une limite de risque">
          <p className="text-sm">
            Réduisez la quantité, ou relevez le seuil de blocage dans votre portefeuille (carte «
            Limites de risque »).
          </p>
        </Notice>
      )}
      <div>
        <RiskUsagesModal usages={check.usages} />
      </div>
    </div>
  );
}
