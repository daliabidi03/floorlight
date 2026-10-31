import { Link } from "react-router";

import type {
  OverviewItemResponse,
  OverviewPeriod,
} from "@/shared/lib/api/generated/market-engine";
import { trendOf } from "@/shared/lib/trend";
import { ChangeValue } from "@/shared/ui/ChangeValue";
import { Sparkline } from "@/shared/ui/charts/Sparkline";
import { Monogram } from "@/shared/ui/Monogram";

import { formatOverviewValue, rankingMeasure, unitOf } from "../utils/overview";
import { OverviewBadge } from "./OverviewBadge";

/**
 * Une carte d'un classement : pastille, symbole et nom, dernier cours, variation de la période,
 * courbe miniature ; pour les plus actifs et les plus volatils, la mesure qui les classe. Toute la
 * carte mène à la fiche de l'instrument.
 */
export function MoverCard({
  item,
  period,
  ranking,
}: {
  item: OverviewItemResponse;
  period: OverviewPeriod;
  ranking: "GAINERS" | "LOSERS" | "MOST_ACTIVE" | "MOST_VOLATILE";
}) {
  const measure =
    ranking === "MOST_ACTIVE" || ranking === "MOST_VOLATILE"
      ? rankingMeasure(item, ranking, period)
      : null;
  return (
    <li className="w-60 shrink-0 snap-start">
      <Link
        to={`/markets/${encodeURIComponent(item.symbol)}`}
        className="flex h-full flex-col gap-3 rounded-card border border-border bg-surface-1 p-4 transition-colors duration-[var(--duration-fast)] hover:border-text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none"
      >
        <span className="flex items-center gap-3">
          <Monogram symbol={item.symbol} />
          <span className="min-w-0">
            <span className="block font-numeric text-sm font-medium">{item.symbol}</span>
            <span className="block truncate text-xs text-text-muted">{item.name}</span>
          </span>
        </span>
        <span className="flex items-end justify-between gap-2">
          <span className="flex flex-col gap-1">
            <span className="font-numeric text-base tabular-nums">
              {formatOverviewValue(item)}
              <span className="ml-1 text-[11px] text-text-muted">{unitOf(item)}</span>
            </span>
            <ChangeValue ratio={item.changeRatio} className="text-sm" />
          </span>
          <Sparkline
            values={item.points.map((point) => point.value)}
            trend={trendOf(item.changeRatio ?? 0)}
            width={80}
            height={32}
          />
        </span>
        <span className="mt-auto flex items-center justify-between gap-2">
          <span className="text-xs text-text-muted">{measure ?? ""}</span>
          {item.provider !== "YAHOO_FINANCE" && item.provider !== "BCT" && (
            <OverviewBadge item={item} />
          )}
        </span>
      </Link>
    </li>
  );
}
