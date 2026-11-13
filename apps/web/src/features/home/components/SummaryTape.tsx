import type { OverviewItemResponse } from "@/shared/lib/api/generated/market-engine";
import { dataKindLabel } from "@/shared/ui/data-kinds";

import { dataKindsOf } from "../utils/overview";
import { SummaryFigure } from "./SummaryFigure";

/**
 * Assez de copies pour que le ruban couvre l'écran pendant tout son glissement : il recule d'une
 * copie (un quart) pendant son passage, la suite reste remplie.
 */
const TAPE_COPIES = 4;

/**
 * Le ruban du « Résumé des marchés » (EXT-93) : les chiffres du jour à la file, comme le ruban d'une
 * corbeille, qui glisse vers la gauche quand on descend (`--v`, gestionnaire unique de l'accueil).
 * Jamais de défilement automatique : il ne bouge qu'avec la page, et reste immobile avec moins
 * d'animations. Chaque chiffre dit sa nature (ADR-034). Décoratif pour un lecteur d'écran : les
 * mêmes chiffres sont lus juste en dessous, dans les cartes et les listes. Sa hauteur est réservée
 * pendant la lecture : rien ne bouge à l'arrivée des chiffres.
 */
export function SummaryTape({ items }: { items: OverviewItemResponse[] }) {
  const shown = items.filter((item) => !item.isRestricted);
  return (
    <div className="d-tape" data-view="" aria-hidden="true">
      {shown.length > 0 && (
        <ul className="d-tape__track">
          {Array.from({ length: TAPE_COPIES }, (_, copy) =>
            shown.map((item) => (
              <li key={`${String(copy)}-${item.symbol}`} className="d-tape__item">
                <span className="d-tape__name">{item.name}</span>
                <SummaryFigure item={item} />
                <span className="d-tape__nature">
                  {dataKindsOf(item).map(dataKindLabel).join(", ")}
                </span>
              </li>
            )),
          )}
        </ul>
      )}
    </div>
  );
}
