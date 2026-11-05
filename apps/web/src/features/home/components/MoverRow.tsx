import { Link } from "react-router";

import type {
  OverviewItemResponse,
  PublicPlaceResponse,
} from "@/shared/lib/api/generated/market-engine";
import { trendOf } from "@/shared/lib/trend";
import { ChangeValue } from "@/shared/ui/ChangeValue";
import { Sparkline } from "@/shared/ui/charts/Sparkline";
import { Monogram } from "@/shared/ui/Monogram";
import { SourceHint } from "@/shared/ui/SourceHint";

import { formatOverviewValue, unitOf } from "../utils/overview";
import { itemProvenance } from "../utils/provenance";
import { OverviewBadge } from "./OverviewBadge";

/**
 * Une ligne d'un classement de la page d'accueil (passe de design 3) : son rang, la pastille, le
 * nom et le symbole, la courbe de la période, le dernier cours et la variation. Le nom mène à la
 * fiche de l'instrument ; le chiffre montre sa source (ADR-033 D4).
 */
export function MoverRow({
  item,
  rank,
  places,
  hasOwnBadge = true,
}: {
  item: OverviewItemResponse;
  rank: number;
  places: PublicPlaceResponse[];
  /** Faux quand toute la liste partage la même nature, dite une seule fois sous les classements. */
  hasOwnBadge?: boolean;
}) {
  return (
    <li className="grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-3 px-2 py-2.5">
      <span className="font-numeric text-sm text-text-muted">{rank}</span>
      <Link
        to={`/markets/${encodeURIComponent(item.symbol)}`}
        className="flex min-w-0 items-center gap-3 rounded-field hover:text-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <Monogram symbol={item.symbol} size="sm" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{item.name}</span>
          <span className="flex items-center gap-2 whitespace-nowrap">
            <span className="font-numeric text-sm text-text-muted">{item.symbol}</span>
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
      </Link>
      <SourceHint
        provenance={itemProvenance(item, places)}
        label={`${item.name} : ${formatOverviewValue(item)} ${unitOf(item)}`}
        className="flex flex-col items-end gap-0.5"
      >
        <span className="font-numeric text-sm tabular-nums">
          {formatOverviewValue(item)}
          <span className="ml-1 text-xs text-text-muted">{unitOf(item)}</span>
        </span>
        <ChangeValue ratio={item.changeRatio} className="text-xs" />
      </SourceHint>
    </li>
  );
}
