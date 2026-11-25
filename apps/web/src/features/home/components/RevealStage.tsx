import { formatCount } from "../utils/format-count";

import { usePublicFigures } from "../hooks/usePublicFacts";
import { REVEAL_TITLE } from "../utils/home-content";
import { RevealVideo } from "./RevealVideo";
import { Words } from "./Words";

/**
 * Le deuxième étage (ADR-063 D1) : la vidéo du port de Hong Kong la nuit, révélée du bas vers le
 * haut au défilement. Le grand titre, en mélange « différence », s'inverse sur le fond clair puis
 * sur la vidéo, et s'efface à la fin. La légende n'apparaît qu'après 45 % de la révélation.
 */
export function RevealStage() {
  const { figures } = usePublicFigures();
  return (
    <section
      data-stage="reveal"
      aria-labelledby="home-reveal-title"
      className="d-stage d-stage--reveal"
    >
      <div className="d-stage__pin d-reveal">
        <div className="d-reveal__media">
          <RevealVideo />
        </div>
        <Words as="h2" id="home-reveal-title" className="d-reveal__title" parts={REVEAL_TITLE} />
        <p className="d-reveal__caption">
          Le port de Hong Kong, la nuit.
          {figures !== null && (
            <>
              {" "}
              Sa Bourse est l'une des {formatCount(figures.places)} places boursières dont
              Floorlight suit les horaires.
            </>
          )}
        </p>
      </div>
    </section>
  );
}
