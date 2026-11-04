import { Link } from "react-router";

import { ASSET_CLASS_LABELS } from "@/features/markets/utils/labels";
import { formatPlainNumber } from "@/shared/i18n/format";
import type { AssetClass, PublicFiguresResponse } from "@/shared/lib/api/generated/market-engine";

const RAYS: { assetClass: AssetClass; token: string }[] = [
  { assetClass: "EQUITY", token: "--ray-equity" },
  { assetClass: "BOND", token: "--ray-bond" },
  { assetClass: "COMMODITY", token: "--ray-commodity" },
  { assetClass: "FOREX", token: "--ray-forex" },
];

function instrumentsOf(figures: PublicFiguresResponse | null, assetClass: AssetClass): string {
  const count = figures?.byAssetClass.find((share) => share.assetClass === assetClass)?.instruments;
  return count === undefined ? "—" : formatPlainNumber(count);
}

/**
 * Le bout de chaque rayon : la classe d'actifs et le nombre d'instruments du catalogue, un lien
 * vers cette classe sur la page Marchés. Sur grand écran, chaque vitre est à hauteur de son rayon.
 */
export function SpectrumLegend({ figures }: { figures: PublicFiguresResponse | null }) {
  return (
    <ul className="grid grid-cols-2 gap-2 lg:absolute lg:inset-y-0 lg:right-6 lg:block lg:w-52 xl:right-10">
      {RAYS.map(({ assetClass, token }, index) => (
        <li
          key={assetClass}
          className="lg:absolute lg:right-0 lg:left-0 lg:-translate-y-1/2"
          style={{ top: `${String(31.4 + index * 19.66)}%` }}
        >
          <Link
            to={`/markets?classe=${assetClass}`}
            className="glass-pane flex items-center gap-3 px-4 py-3 transition-transform duration-[var(--duration-fast)] hover:-translate-x-1"
          >
            <span
              aria-hidden="true"
              className="size-3 shrink-0 rounded-full"
              style={{ background: `var(${token})`, boxShadow: `0 0 14px var(${token})` }}
            />
            <span className="min-w-0">
              <span className="block font-display text-xl leading-tight font-light">
                {instrumentsOf(figures, assetClass)}
              </span>
              <span className="block truncate text-sm text-text-muted">
                {ASSET_CLASS_LABELS[assetClass].plural}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
