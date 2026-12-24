import { Link } from "react-router";

import { HERO_LEDE, HERO_NOTES, HERO_TITLE } from "../utils/home-content";
import { AmbientVideo, type VideoFile } from "./AmbientVideo";
import { StartLink } from "./StartLink";
import { Words } from "./Words";

const POSTER = {
  small: "/media/accueil/tours-810.webp",
  large: "/media/accueil/tours-1920.webp",
  width: 1920,
  height: 1080,
};

const FILES: VideoFile[] = [
  { src: "/media/accueil/tours-810.mp4", type: "video/mp4", isSmall: true },
  { src: "/media/accueil/tours-1920.mp4", type: "video/mp4" },
];

/**
 * L'ouverture de l'accueil (ADR-116) : la promesse devant des tours de verre et des nuages qui
 * passent (vidéo de Sergey Meshkov, docs/medias-accueil.md). Au défilement, le texte s'efface vers le
 * haut et l'image avance un peu ; l'application monte par-dessus (ProductStage).
 */
export function HeroStage() {
  return (
    <section aria-labelledby="home-title" className="d-hero" data-view="">
      <AmbientVideo
        className="d-hero__video"
        filmClassName="d-hero__film"
        poster={POSTER}
        files={FILES}
        isFirstScreen
      />
      <div className="d-hero__type">
        <Words as="h1" id="home-title" className="d-hero__title" parts={HERO_TITLE} isImmediate />
        {/* La phrase d'ouverture dit à quoi sert la page (EXT-62) ; son rôle est annoncé au lecteur d'écran */}
        <p className="sr-only">À quoi sert cette page :</p>
        <Words className="d-lede" parts={[{ text: HERO_LEDE }]} isImmediate />
        <div className="d-hero__actions">
          <StartLink />
          <Link to="/markets" className="d-link">
            Voir les marchés
          </Link>
        </div>
        <ul className="d-hero__notes">
          {HERO_NOTES.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
