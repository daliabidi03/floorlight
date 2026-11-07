import { formatNumber } from "@/shared/i18n/format";

import { Skeleton } from "./Skeleton";

/**
 * Nombre de résultats d'une option de filtre, en chasse fixe. Sa place est réservée (cinq
 * chiffres, une ligne) : rien ne bouge quand il arrive ou change (NFR-01). Décoratif : le nom de l'option le
 * dit déjà (`countedName`). L'espace devant le nombre ne se voit pas (début de ligne) ; il sépare
 * le libellé du nombre dans le texte de l'option, que le nom doit contenir (WCAG 2.5.3).
 */
export function FilterCount({ count }: { count: number | null }) {
  return (
    <span
      aria-hidden="true"
      className="inline-flex min-h-[1lh] min-w-[5ch] items-center font-numeric text-xs tabular-nums"
    >
      {count === null ? (
        <Skeleton isInline className="h-3 w-full" />
      ) : (
        ` ${formatNumber(String(count), 0)}`
      )}
    </span>
  );
}
