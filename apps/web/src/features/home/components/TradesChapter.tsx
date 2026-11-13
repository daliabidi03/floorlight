import { HomeChapter } from "./HomeChapter";
import { TradesGrid } from "./TradesGrid";

/** Chapitre 02, les métiers de la salle (EXT-97), en photographies d'archive. */
export function TradesChapter() {
  return (
    <HomeChapter
      id="les-metiers"
      isWide
      lead={
        <p>
          Six métiers suffisent à suivre une journée : trois devant le marché, deux qui contrôlent,
          un qui règle.
        </p>
      }
      takeaway="le trader n'est pas seul : chaque geste est contrôlé, puis réglé, par d'autres."
    >
      <TradesGrid />
    </HomeChapter>
  );
}
