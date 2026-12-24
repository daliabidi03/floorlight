import { Link } from "react-router";

import { withFrenchSpacing } from "../utils/choreography";
import { TUNISIA_CARDS, TUNISIA_TITLE } from "../utils/home-content";
import { photoSources } from "../utils/photo-sources";
import { Words } from "./Words";

const PHOTO = "/media/accueil/golfe-de-tunis";
const PHOTO_WIDTHS = [960, 1600, 2400];

/**
 * La Tunisie dans la salle (ADR-116) : le golfe de Tunis, d'abord dans un cadre, s'ouvre au
 * défilement jusqu'aux bords de l'écran ; les deux entrées tunisiennes de Floorlight montent ensuite.
 * Photo de Mahmoud Yahyaoui (docs/medias-accueil.md).
 */
export function TunisiaStage() {
  return (
    <section
      data-stage="tunisia"
      aria-labelledby="home-tunisia"
      className="d-stage d-stage--tunisia"
    >
      <div className="d-stage__pin d-tunisia">
        <div className="d-tunisia__photo">
          <picture>
            <source
              type="image/avif"
              srcSet={photoSources(PHOTO, PHOTO_WIDTHS, "avif")}
              sizes="100vw"
            />
            <img
              src={`${PHOTO}-1600.webp`}
              srcSet={photoSources(PHOTO, PHOTO_WIDTHS, "webp")}
              sizes="100vw"
              alt="Le golfe de Tunis vu de Carthage : la mer turquoise, la côte boisée et la ville au loin."
              width={2400}
              height={1350}
              loading="lazy"
              decoding="async"
            />
          </picture>
        </div>
        <Words
          as="h2"
          id="home-tunisia"
          className="d-title d-tunisia__title"
          parts={TUNISIA_TITLE}
        />
        <ul className="d-tunisia__cards">
          {TUNISIA_CARDS.map((card) => (
            <li key={card.title} className="d-tunisia__card">
              <h3 className="d-column__title">{card.title}</h3>
              <p>{withFrenchSpacing(card.text)}</p>
              <Link to={card.to} className="d-link">
                {card.action}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
