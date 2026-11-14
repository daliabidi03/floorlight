import { Link } from "react-router";

import { ASSET_CLASS_LABELS } from "@/features/markets/utils/labels";
import type { AssetClass, PublicFiguresResponse } from "@/shared/lib/api/generated/market-engine";
import { ExplainedFigure } from "@/shared/ui/ExplainedFigure";

import { formatCount } from "../utils/format-count";
import { classProvenance } from "../utils/provenance";
import { revealProps } from "../utils/reveal";
import { CountUp } from "./CountUp";

const NOT_KNOWN = "—";
const ROW_STEP_MS = 60;

function countOf(figures: PublicFiguresResponse | null, assetClass: AssetClass): number | null {
  return (
    figures?.byAssetClass.find((share) => share.assetClass === assetClass)?.instruments ?? null
  );
}

function Count({ count }: { count: number | null }) {
  return (
    <span className="d-numeral">
      {count === null ? NOT_KNOWN : <CountUp value={count} format={formatCount} />}
      <span className="sr-only"> instruments</span>
    </span>
  );
}

/**
 * Une ligne de l'étage « Quatre marchés » : son numéro dans l'accent, le nom de la classe vers ses
 * instruments, et, à droite, son vrai nombre d'instruments, qui s'explique quand on le clique
 * (EXT-20, EXT-92). Elle s'allume à son tour au défilement (`data-lit` sur l'étage).
 */
export function MarketRow({
  assetClass,
  index,
  figures,
}: {
  assetClass: AssetClass;
  index: number;
  figures: PublicFiguresResponse | null;
}) {
  const count = countOf(figures, assetClass);
  const label = ASSET_CLASS_LABELS[assetClass].plural;
  const text = count === null ? NOT_KNOWN : formatCount(count);
  return (
    <li className="d-market-row" {...revealProps(index, ROW_STEP_MS)}>
      <span className="d-index" aria-hidden="true">
        {String(index + 1).padStart(2, "0")}
      </span>
      <Link to={`/markets?classe=${assetClass}`} className="d-market-row__name">
        {label}
      </Link>
      <span className="d-market-row__count">
        {figures === null ? (
          <Count count={count} />
        ) : (
          <ExplainedFigure
            provenance={classProvenance(figures, assetClass)}
            label={`${text} ${label}`}
          >
            <Count count={count} />
          </ExplainedFigure>
        )}
      </span>
    </li>
  );
}
