import { Banknote, BarChart3, Landmark, Wheat } from "lucide-react";
import { Link } from "react-router";

import { ASSET_CLASS_LABELS } from "@/features/markets/utils/labels";
import type {
  LessonOutlineResponse,
  LessonOutlineResponseAssetClass,
} from "@/shared/lib/api/generated/core-api";
import { lessonPath } from "@/shared/lib/academy-links";

import { durationText } from "../utils/academy-text";

type SheetClass = NonNullable<LessonOutlineResponseAssetClass>;

const ICONS: Record<SheetClass, typeof BarChart3> = {
  EQUITY: BarChart3,
  BOND: Landmark,
  COMMODITY: Wheat,
  FOREX: Banknote,
};

/**
 * Accès direct aux fiches des classes d'actifs (FOR-02, ADR-023 D3) : une par classe, avec sa
 * définition, son fonctionnement, ses risques et un exemple chiffré.
 */
export function AssetClassSheets({ sheets }: { sheets: LessonOutlineResponse[] }) {
  return (
    <section aria-labelledby="fiches-classes" className="flex flex-col gap-3">
      <h2 id="fiches-classes" className="text-lg font-semibold text-text">
        Fiches des classes d'actifs
      </h2>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {sheets.map((sheet) => {
          if (sheet.assetClass === null) {
            return null;
          }
          const Icon = ICONS[sheet.assetClass];
          return (
            <li
              key={sheet.slug}
              className="relative flex h-full flex-col gap-2 rounded-card border border-border bg-surface-1 p-4 focus-within:outline-2 focus-within:outline-accent hover:border-text-muted"
            >
              <Icon size={20} aria-hidden="true" className="text-accent-text" />
              <Link
                to={lessonPath(sheet.slug)}
                className="font-semibold text-text outline-none after:absolute after:inset-0"
              >
                {ASSET_CLASS_LABELS[sheet.assetClass].plural}
              </Link>
              <span className="text-sm text-text-muted">{sheet.summary}</span>
              <span className="mt-auto text-xs text-text-muted">
                Définition, fonctionnement, risques, exemple chiffré ·{" "}
                {durationText(sheet.durationMinutes)}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
