import { formatCount } from "../utils/format-count";

import { usePublicFigures } from "../hooks/usePublicFacts";
import { REVEAL_TITLE } from "../utils/home-content";
import { RevealVideo } from "./RevealVideo";
import { StartLink } from "./StartLink";

/**
 * La fin de l'accueil (ADR-063 D1, ADR-116) : le port de Hong Kong la nuit, révélé du bas vers le haut
 * au défilement. Le grand titre est en encre sur le fond clair ; sa copie blanche, posée sur la vidéo et
 * découpée avec elle, prend le relais à mesure que l'image monte. La légende et l'action arrivent quand l'image est presque entière.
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
          <p aria-hidden="true" className="d-reveal__title d-reveal__title--night">
            {REVEAL_TITLE}
          </p>
        </div>
        <h2 id="home-reveal-title" className="d-reveal__title">
          {REVEAL_TITLE}
        </h2>
        <div className="d-reveal__action">
          <StartLink />
        </div>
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
