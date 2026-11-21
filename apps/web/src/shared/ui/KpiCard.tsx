import type { ReactNode } from "react";

import { formatPercent } from "@/shared/i18n/format";
import { classNames } from "@/shared/lib/class-names";
import { useSurfaceClasses } from "@/shared/lib/surface";
import type { GlossaryCode } from "@/shared/lib/glossary";

import { type CardIconTone, ICON_TONES } from "./icon-tones";
import { InfoBubble } from "./InfoBubble";
import { trendOf } from "@/shared/lib/trend";

import { TrendIcon } from "./TrendIcon";

/**
 * L'espace fine insécable (U+202F) de fr-FR n'a presque pas de largeur dans la police d'affichage
 * des grands chiffres : « 101 860,00 » s'y lisait « 101860,00 » (relecture à 768 px, EXT-43). Les
 * grands chiffres prennent l'espace insécable ordinaire, visible dans toutes les polices.
 */
function displayed(value: string): string {
  return value.replaceAll("\u202f", "\u00a0");
}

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
  /**
   * Sens de la valeur elle-même quand c'est un gain ou une perte (P&L) : flèche et couleur, jamais
   * la couleur seule, ni une perte en gris neutre (critique de design, passe 3).
   */
  valueTrend?: ReturnType<typeof trendOf>;
  /** Une icône Lucide dans une pastille teintée, avant le libellé (grammaire des cases, EXT-226). */
  icon?: ReactNode;
  iconTone?: CardIconTone;
  /** Une ligne de contexte sous la valeur (« sur 71 places »), jamais une phrase d'explication. */
  context?: ReactNode;
  /** Une bulle ⓘ à côté du libellé, avec sa propre explication (à la place du glossaire). */
  info?: ReactNode;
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
  const direction = trendOf(change);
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
      <TrendIcon trend={direction} size={16} />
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
  valueTrend,
  icon,
  iconTone = "info",
  context,
  info,
}: KpiCardProps) {
  const surface = useSurfaceClasses();
  return (
    <div className={classNames("rounded-card p-5", surface)}>
      {/* Le badge passe sous le libellé s'il manque de place : le libellé reste sur une ligne */}
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <p className="flex items-center gap-1 text-sm text-text-muted">
          {icon !== undefined && (
            <span
              aria-hidden="true"
              className={classNames(
                "mr-2 flex size-9 shrink-0 items-center justify-center rounded-field",
                ICON_TONES[iconTone],
              )}
            >
              {icon}
            </span>
          )}
          {label}
          {glossaryCode !== undefined && <InfoBubble code={glossaryCode} label={label} />}
          {info}
        </p>
        {badge}
      </div>
      <p
        className={classNames(
          // Chiffres en Atkinson Hyperlegible Mono à chasse fixe (docs/02 §3, EXT-107) : un montant se
          // lit mieux que dans la Didone des titres, et il ne tremble pas quand il change
          "mt-2 flex items-center gap-1.5 font-numeric text-[1.75rem] leading-tight font-normal tracking-[-0.02em]",
          valueTrend === undefined && "text-text",
          valueTrend === "up" && "text-gain-text",
          valueTrend === "down" && "text-loss-text",
          valueTrend === "flat" && "text-text",
        )}
      >
        {valueTrend !== undefined && valueTrend !== "flat" && (
          <TrendIcon trend={valueTrend} size={18} />
        )}
        {displayed(value)}
      </p>
      {change !== undefined && (
        <ChangeLine
          change={change}
          decimals={changeDecimals}
          {...(period === undefined ? {} : { period })}
        />
      )}
      {context !== undefined && <p className="mt-2 text-sm text-text-muted">{context}</p>}
    </div>
  );
}
