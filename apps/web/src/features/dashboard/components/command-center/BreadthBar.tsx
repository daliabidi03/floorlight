import type { BreadthResponse } from "@/shared/lib/api/generated/core-api";
import { formatNumber } from "@/shared/i18n/format";
import { TrendIcon } from "@/shared/ui/TrendIcon";

/**
 * La largeur du marché (F-MKT-23) : hausses et baisses du jour du catalogue, en nombres et en barre.
 * Les nombres et les flèches portent l'information ; la couleur la redit.
 */
export function BreadthBar({ breadth }: { breadth: BreadthResponse }) {
  const moved = breadth.advancing + breadth.declining;
  const share = moved === 0 ? 0.5 : breadth.advancing / moved;
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex flex-wrap justify-between gap-x-3 text-xs text-text-muted">
        <span>Titres en hausse et en baisse</span>
        <span className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 whitespace-nowrap text-gain-text">
            <TrendIcon trend="up" size={10} />
            {formatNumber(breadth.advancing, 0)} hausses
          </span>
          <span className="inline-flex items-center gap-1 whitespace-nowrap text-loss-text">
            <TrendIcon trend="down" size={10} />
            {formatNumber(breadth.declining, 0)} baisses
          </span>
        </span>
      </div>
      <div
        aria-hidden="true"
        className="flex h-2 gap-0.5 overflow-hidden rounded-field bg-surface-2"
      >
        {moved > 0 && (
          <>
            <span className="bg-gain" style={{ width: `${String(share * 100)}%` }} />
            <span className="flex-1 bg-loss" />
          </>
        )}
      </div>
    </div>
  );
}
