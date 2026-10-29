import { ArrowDown, ArrowUp, Minus } from "lucide-react";
import type { ReactNode } from "react";

import { formatPercent } from "@/shared/i18n/format";
import { classNames } from "@/shared/lib/class-names";
import type { GlossaryCode } from "@/shared/lib/glossary";

import { InfoBubble } from "./InfoBubble";

interface KpiCardProps {
  label: string;
  /** Valeur déjà formatée (montant avec devise, pourcentage…). */
  value: string;
  /** Variation en ratio (0,024 = +2,4 %) ; absente si non pertinente. */
  change?: number;
  /** Période de la variation, ex. « sur 1 mois ». */
  period?: string;
  /** Décimales de la variation : 2 pour un portefeuille, où 0,01 % compte (−10 USD sur 100 000). */
  changeDecimals?: number;
  /** Terme du glossaire expliqué par la bulle « C'est quoi ? » à côté du libellé. */
  glossaryCode?: GlossaryCode;
  /** Badge de données (« Simulé »…) si la valeur n'est pas réelle. */
  badge?: ReactNode;
}

function ChangeLine({
  change,
  period,
  decimals,
}: {
  change: number;
  period?: string;
  decimals: number;
}) {
  const direction = change > 0 ? "up" : change < 0 ? "down" : "flat";
  const Icon = direction === "up" ? ArrowUp : direction === "down" ? ArrowDown : Minus;
  const spoken = direction === "up" ? "hausse de" : direction === "down" ? "baisse de" : "stable :";
  return (
    <p
      className={classNames(
        "mt-2 flex items-center gap-1 text-sm",
        direction === "up" && "text-gain-text",
        direction === "down" && "text-loss-text",
        direction === "flat" && "text-text-muted",
      )}
    >
      <Icon size={16} aria-hidden="true" />
      <span className="sr-only">{spoken}</span>
      <span className="font-numeric">{formatPercent(change, decimals)}</span>
      {period !== undefined && <span className="text-text-muted">{period}</span>}
    </p>
  );
}

/**
 * Carte d'indicateur (docs/02 §6) : libellé simple, valeur, variation signée avec flèche et couleur
 * (la couleur n'est jamais le seul signal), période et bulle d'explication.
 */
export function KpiCard({
  label,
  value,
  change,
  period,
  changeDecimals = 1,
  glossaryCode,
  badge,
}: KpiCardProps) {
  return (
    <div className="rounded-card border border-border bg-surface-1 p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1 text-sm text-text-muted">
          {label}
          {glossaryCode !== undefined && <InfoBubble code={glossaryCode} label={label} />}
        </p>
        {badge}
      </div>
      <p className="mt-2 font-numeric text-xl text-text">{value}</p>
      {change !== undefined && (
        <ChangeLine
          change={change}
          decimals={changeDecimals}
          {...(period === undefined ? {} : { period })}
        />
      )}
    </div>
  );
}
