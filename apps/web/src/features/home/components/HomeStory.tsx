import { useEffect } from "react";

import { OfficesChapter } from "./OfficesChapter";
import { OrderChapter } from "./OrderChapter";
import { RiskChapter } from "./RiskChapter";
import { TradesChapter } from "./TradesChapter";

/**
 * Les chapitres 01 à 04 du récit de la salle de marché (ADR-015 D8, EXT-97) : un fichier JavaScript
 * à part, chargé juste après l'ouverture. Une adresse qui vise un chapitre y mène dès son arrivée.
 */
export function HomeStory() {
  // Une adresse partagée « #l-ordre » visait une section qui n'existait pas encore : on y va dès
  // qu'elle existe
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    const chapter = id === "" ? null : document.getElementById(id);
    if (chapter !== null) {
      chapter.scrollIntoView();
      chapter.focus({ preventScroll: true });
    }
  }, []);
  return (
    <>
      <OfficesChapter />
      <TradesChapter />
      <OrderChapter />
      <RiskChapter />
    </>
  );
}
