import { formatPercent } from "@/shared/i18n/format";
import { classNames } from "@/shared/lib/class-names";
import { trendOf } from "@/shared/lib/trend";

import { TrendIcon } from "./TrendIcon";

interface ChangeValueProps {
  /** Variation simple (0,024 pour +2,4 %) ; aucune : « — ». */
  ratio: number | null;
  /** Écart déjà écrit (« +0,50 pt ») à la place du pourcentage, pour un taux. */
  text?: string;
  /** Sens de l'écart quand `text` est donné. */
  direction?: number;
  fractionDigits?: number;
  className?: string;
}

/**
 * Une variation signée (docs/02 §7) : ▲ ou ▼, signe + ou −, couleur sémantique du texte, chiffres en
 * chasse fixe. Les lecteurs d'écran entendent « en hausse de 2,40 % ».
 */
export function ChangeValue({
  ratio,
  text,
  direction,
  fractionDigits = 2,
  className,
}: ChangeValueProps) {
  if (ratio === null && text === undefined) {
    return <span className={classNames("font-numeric text-text-muted", className)}>—</span>;
  }
  const trend = trendOf(direction ?? ratio ?? 0);
  const written = text ?? formatPercent(ratio ?? 0, fractionDigits);
  const spoken =
    trend === "up" ? "en hausse de" : trend === "down" ? "en baisse de" : "sans variation,";
  return (
    <span
      className={classNames(
        "inline-flex items-center gap-1 font-numeric whitespace-nowrap tabular-nums",
        trend === "up" && "text-gain-text",
        trend === "down" && "text-loss-text",
        trend === "flat" && "text-text-muted",
        className,
      )}
    >
      <TrendIcon trend={trend} />
      <span className="sr-only">{spoken} </span>
      <span>{written}</span>
    </span>
  );
}
