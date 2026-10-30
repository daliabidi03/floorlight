import { formatPercent } from "@/shared/i18n/format";
import { classNames } from "@/shared/lib/class-names";
import { trendOf } from "@/shared/lib/trend";
import { TrendIcon } from "@/shared/ui/TrendIcon";

/**
 * Rendement signé, à deux décimales : flèche, signe et couleur (la couleur n'est jamais le seul
 * signal, docs/02 §6). Sans portefeuille, un tiret.
 */
export function SignedReturn({ ratio }: { ratio: string | null }) {
  if (ratio === null) {
    return (
      <span className="text-text-muted">
        <span aria-hidden="true">—</span>
        <span className="sr-only">aucun portefeuille</span>
      </span>
    );
  }
  const direction = trendOf(Number(ratio));
  return (
    <span
      className={classNames(
        "inline-flex items-center gap-1 whitespace-nowrap font-numeric",
        direction === "up" && "text-gain-text",
        direction === "down" && "text-loss-text",
      )}
    >
      <TrendIcon trend={direction} />
      {formatPercent(ratio, 2)}
    </span>
  );
}
