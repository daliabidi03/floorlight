import { DataBadge } from "@/shared/ui/DataBadge";

import { HomeChapter } from "./HomeChapter";
import { OfficesDiagram } from "./OfficesDiagram";

/** Chapitre 01, les trois bureaux d'une salle de marché (EXT-97), en schéma. */
export function OfficesChapter() {
  return (
    <HomeChapter
      id="trois-bureaux"
      isWide
      lead={
        <>
          <p>
            Une salle de marché, c'est trois bureaux. Le front traite, le middle contrôle, le back
            règle.
          </p>
          <span className="w-fit">
            <DataBadge kind="editorial" />
          </span>
        </>
      }
      takeaway="aucune opération ne compte tant que les trois bureaux ne l'ont pas vue."
    >
      <OfficesDiagram />
    </HomeChapter>
  );
}
