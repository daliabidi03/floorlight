import { CircleCheck, OctagonX, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import { LIGHT_LABELS, thresholdsText } from "@/features/portfolios/utils/limit-labels";
import { type ReferenceCurrency, formatAmount } from "@/shared/i18n/currencies";
import { formatRate } from "@/shared/i18n/format";
import type {
  PreTradeCheckResponse,
  PreTradeCheckResponseLight,
} from "@/shared/lib/api/generated/core-api";
import type { ProblemDetails } from "@/shared/lib/api/problem";
import { classNames } from "@/shared/lib/class-names";
import { Notice } from "@/shared/ui/Notice";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TermLabel } from "@/shared/ui/TermLabel";

import { RiskUsagesModal } from "./RiskUsagesModal";

/** Couleur et icône de chaque feu : la couleur n'est jamais le seul signal (NFR-02). */
const LIGHT_STYLES: Record<
  PreTradeCheckResponseLight,
  { bar: string; text: string; Icon: typeof CircleCheck }
> = {
  GREEN: { bar: "bg-gain", text: "text-gain-text", Icon: CircleCheck },
  ORANGE: { bar: "bg-warning", text: "text-warning-text", Icon: TriangleAlert },
  RED: { bar: "bg-loss", text: "text-loss-text", Icon: OctagonX },
};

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
        Choisissez l'instrument et la quantité : le feu de risque dira comment l'ordre change votre
        portefeuille, et s'il dépasse une de vos limites.
      </p>
    );
  }
  const currency = check.referenceCurrency as ReferenceCurrency;
  const { bar, text, Icon } = LIGHT_STYLES[check.light];
  const position = check.usages.find((usage) => usage.kind === "MAX_POSITION_WEIGHT");
  const var95 =
    check.varBeforeAmount === null || check.varAfterAmount === null
      ? "non calculée : historique trop court ou calcul indisponible"
      : `${formatAmount(check.varBeforeAmount, currency)} → ${formatAmount(check.varAfterAmount, currency)}`;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <p className={classNames("flex items-center gap-2 font-semibold", text)}>
          <Icon size={18} aria-hidden="true" />
          {LIGHT_LABELS[check.light]} · score {String(check.score)} sur 100
        </p>
        <div
          className="relative h-2 w-full overflow-hidden rounded-full bg-surface-1"
          aria-hidden="true"
        >
          <div
            className={classNames("h-full rounded-full", bar)}
            style={{ width: `${String(Math.max(check.score, 2))}%` }}
          />
          <span className="absolute inset-y-0 left-[60%] w-0.5 bg-text-muted" />
        </div>
        <p className="text-xs text-text-muted">
          Repère à 60 : seuil d'avertissement, l'ordre passe ; 100 : seuil de blocage, l'ordre qui
          alourdit la part est refusé.
        </p>
      </div>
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
            label={`Part de ${symbol}`}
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
