import { Link } from "react-router";

import type { OverviewItemResponse } from "@/shared/lib/api/generated/market-engine";
import { trendOf } from "@/shared/lib/trend";
import { ChangeValue } from "@/shared/ui/ChangeValue";
import { Sparkline } from "@/shared/ui/charts/Sparkline";
import { Monogram } from "@/shared/ui/Monogram";

import { formatOverviewValue, unitOf } from "../utils/overview";
import { OverviewBadge } from "./OverviewBadge";

/**
 * Une ligne d'un classement de la page d'accueil (passe de design 3) : son rang, la pastille, le
 * nom et le symbole, la courbe de la période, le dernier cours et la variation. Toute la ligne
 * mène à la fiche de l'instrument.
 */
export function MoverRow({
  item,
  rank,
  hasOwnBadge = true,
}: {
  item: OverviewItemResponse;
  rank: number;
  /** Faux quand toute la liste partage la même nature, dite une seule fois sous les classements. */
  hasOwnBadge?: boolean;
}) {
  return (
    <li>
      <Link
        to={`/markets/${encodeURIComponent(item.symbol)}`}
        className="grid grid-cols-[1.5rem_auto_minmax(0,1fr)_auto] items-center gap-3 rounded-field px-2 py-2.5 transition-colors duration-[var(--duration-fast)] hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent motion-reduce:transition-none sm:grid-cols-[1.5rem_auto_minmax(0,1fr)_auto_auto] md:grid-cols-[1.5rem_auto_minmax(0,1fr)_auto] lg:grid-cols-[1.5rem_auto_minmax(0,1fr)_auto_auto]"
      >
        <span className="font-numeric text-sm text-text-muted">{rank}</span>
        <Monogram symbol={item.symbol} size="sm" />
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium text-text">{item.name}</span>
          <span className="flex items-center gap-2 whitespace-nowrap">
            <span className="font-numeric text-xs text-text-muted">{item.symbol}</span>
            {hasOwnBadge && item.provider !== "YAHOO_FINANCE" && item.provider !== "BCT" && (
              <OverviewBadge item={item} />
            )}
          </span>
        </span>
        {/* La courbe s'efface quand les deux classements se partagent une largeur moyenne : le nom
            garde sa place */}
        <span aria-hidden="true" className="hidden sm:block md:hidden lg:block">
          <Sparkline
            values={item.points.map((point) => point.value)}
            trend={trendOf(item.changeRatio ?? 0)}
            width={72}
            height={24}
          />
        </span>
        <span className="flex flex-col items-end gap-0.5">
          <span className="font-numeric text-sm tabular-nums">
            {formatOverviewValue(item)}
            <span className="ml-1 text-xs text-text-muted">{unitOf(item)}</span>
          </span>
          <ChangeValue ratio={item.changeRatio} className="text-xs" />
        </span>
      </Link>
    </li>
  );
}
