import { formatAmount, type ReferenceCurrency } from "@/shared/i18n/currencies";
import { formatRate } from "@/shared/i18n/format";
import type { AllocationSliceResponse } from "@/shared/lib/api/generated/core-api";
import { classNames } from "@/shared/lib/class-names";

interface AllocationBarsProps {
  title: string;
  slices: AllocationSliceResponse[];
  currency: ReferenceCurrency;
  labelOf: (key: string) => string;
  /** Les liquidités se distinguent en gris : ce n'est pas un placement. */
  isCash: (key: string) => boolean;
  /** Couleur propre à chaque part (le rayon d'une classe d'actifs) ; sinon, la série principale. */
  colorOf?: (key: string) => string;
}

/**
 * Part de chaque classe ou devise dans la valeur totale (UI-03) : une barre horizontale par part,
 * la valeur et le pourcentage écrits à côté (aucune information portée par la couleur seule).
 */
export function AllocationBars({
  title,
  slices,
  currency,
  labelOf,
  isCash,
  colorOf,
}: AllocationBarsProps) {
  return (
    <figure className="flex min-w-0 flex-col gap-3">
      <figcaption className="text-sm font-medium text-text">{title}</figcaption>
      <ul aria-label={title} className="flex flex-col gap-3">
        {slices.map((slice) => (
          <li key={slice.key} className="flex flex-col gap-1">
            {/* Libellé puis montant, toujours l'un sous l'autre : une seule disposition par ligne */}
            <span className="flex flex-col text-sm">
              <span className="text-text">{labelOf(slice.key)}</span>
              <span className="font-numeric text-text-muted">
                {formatAmount(slice.value, currency)} · {formatRate(slice.share, 1)}
              </span>
            </span>
            <span aria-hidden="true" className="block h-2 w-full rounded-full bg-surface-2">
              <span
                className={classNames(
                  "block h-2 rounded-full",
                  // Première couleur de série : l'accent reste réservé aux actions (docs/02 §11)
                  isCash(slice.key) ? "bg-text-muted" : "bg-[var(--chart-1)]",
                )}
                style={{
                  width: `${String(Math.min(100, Number(slice.share) * 100))}%`,
                  ...(colorOf === undefined ? {} : { background: colorOf(slice.key) }),
                }}
              />
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
