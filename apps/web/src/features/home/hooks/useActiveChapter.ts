import { useEffect, useState } from "react";

import { CHAPTERS, type ChapterId } from "../utils/chapters";

/** Le chapitre lu est celui qui traverse la ligne du milieu de l'écran. */
const READING_LINE = "-50% 0px -50% 0px";

/** Le chapitre en cours de lecture, pour la colonne des chapitres (ADR-015 D1). */
export function useActiveChapter(): ChapterId {
  const [active, setActive] = useState<ChapterId>(CHAPTERS[0].id);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") {
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const chapter = CHAPTERS.find((candidate) => candidate.id === entry.target.id);
          if (entry.isIntersecting && chapter !== undefined) {
            setActive(chapter.id);
          }
        }
      },
      { rootMargin: READING_LINE },
    );
    for (const { id } of CHAPTERS) {
      const section = document.getElementById(id);
      if (section !== null) {
        observer.observe(section);
      }
    }
    return () => {
      observer.disconnect();
    };
  }, []);
  return active;
}
