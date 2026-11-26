import { Banknote, BarChart3, Clock, Landmark, Wheat } from "lucide-react";
import { Link } from "react-router";

import { ASSET_CLASS_LABELS } from "@/features/markets/utils/labels";
import type {
  LessonOutlineResponse,
  LessonOutlineResponseAssetClass,
} from "@/shared/lib/api/generated/core-api";
import { lessonPath } from "@/shared/lib/academy-links";

import { durationText } from "../utils/academy-text";
import type { LessonState } from "../utils/lesson-state";
import { LessonStatusBadge } from "./LessonStatusBadge";

type SheetClass = NonNullable<LessonOutlineResponseAssetClass>;

const ICONS: Record<SheetClass, typeof BarChart3> = {
  EQUITY: BarChart3,
  BOND: Landmark,
  COMMODITY: Wheat,
  FOREX: Banknote,
};

/**
 * Accès direct aux fiches des classes d'actifs (FOR-02, ADR-023 D3) : une par classe, avec sa
 * définition, son fonctionnement, ses risques et un exemple chiffré. Chaque carte dit le nom, une
 * courte définition, la durée et mon état sur la fiche quand il est connu (EXT-239 § 4.4).
 */
export function AssetClassSheets({
  sheets,
  stateOf,
}: {
  sheets: LessonOutlineResponse[];
  /** Mon état sur la fiche, ou `null` sans progression connue. */
  stateOf: (slug: string) => LessonState | null;
}) {
  return (
    <section data-audit-content="" aria-labelledby="fiches-classes" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id="fiches-classes" className="text-lg font-semibold text-text">
          Fiches des classes d'actifs
        </h2>
        <p className="text-sm text-text-muted">
          Une fiche par famille de produits : définition, fonctionnement, risques, exemple chiffré.
        </p>
      </div>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-4">
        {sheets.map((sheet) => {
          if (sheet.assetClass === null) {
            return null;
          }
          const Icon = ICONS[sheet.assetClass];
          const state = stateOf(sheet.slug);
          return (
            <li
              key={sheet.slug}
              className="relative flex h-full flex-col gap-2 rounded-card border border-border bg-surface-2/60 p-4 focus-within:outline-2 focus-within:outline-accent hover:border-text-muted"
            >
              <span className="flex items-center gap-2">
                <Icon size={20} aria-hidden="true" className="shrink-0 text-accent-text" />
                <Link
                  to={lessonPath(sheet.slug)}
                  className="font-semibold text-text outline-none after:absolute after:inset-0"
                >
                  {ASSET_CLASS_LABELS[sheet.assetClass].plural}
                </Link>
              </span>
              <p data-audit-content="" className="text-sm text-text-muted">
                {sheet.summary}
              </p>
              <span className="mt-auto flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-xs text-text-muted">
                  <Clock size={14} aria-hidden="true" />
                  {durationText(sheet.durationMinutes)}
                </span>
                {state !== null && <LessonStatusBadge state={state} />}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
