import { Link } from "react-router";

import { useSession } from "@/features/auth/hooks/useSession";

import { HERO_LEDE, HERO_STRAPS, HERO_TITLE } from "../utils/home-content";
import { revealProps } from "../utils/reveal";
import { Words } from "./Words";

/**
 * Une capture du vrai ticket d'ordre, sur une valeur de Tunis simulée : aucun cours de fournisseur
 * n'est montré à un visiteur (docs/medias-accueil.md).
 */
const CAPTURE = "/media/accueil/ordre-feu-de-risque";
const CAPTURE_WIDTHS = [800, 1440, 2288];
const CAPTURE_SIZES = "(min-width: 1024px) 60rem, 42rem";
const STRAP_STEP_MS = 90;

/**
 * L'ouverture de l'accueil (ADR-115) : ce que fait Floorlight, en une phrase, et l'application
 * elle-même à côté, le feu de risque allumé. En bas, l'argent virtuel et la gratuité.
 */
export function HeroStage() {
  const isSignedIn = useSession() === "authenticated";
  return (
    <section aria-labelledby="home-title" className="d-hero">
      <div className="d-hero__body">
        <div className="d-hero__type">
          <Words as="h1" id="home-title" className="d-hero__title" parts={HERO_TITLE} isImmediate />
          {/* La phrase d'ouverture dit à quoi sert la page (EXT-62) ; son rôle est annoncé au lecteur d'écran */}
          <p className="sr-only">À quoi sert cette page :</p>
          <Words className="d-lede" parts={[{ text: HERO_LEDE }]} isImmediate />
          <div className="d-hero__actions">
            {isSignedIn ? (
              <Link to="/dashboard" className="d-button" {...revealProps(1)}>
                Ouvrir le simulateur
              </Link>
            ) : (
              <Link to="/register" className="d-button" {...revealProps(1)}>
                Commencer gratuitement
              </Link>
            )}
            <Link to="/markets" className="d-link" {...revealProps(2)}>
              Voir les marchés
            </Link>
          </div>
        </div>
        <div className="d-hero__capture">
          <img
            src={`${CAPTURE}-1440.webp`}
            srcSet={CAPTURE_WIDTHS.map(
              (width) => `${CAPTURE}-${String(width)}.webp ${String(width)}w`,
            ).join(", ")}
            sizes={CAPTURE_SIZES}
            alt="Un ordre d'achat simulé dans Floorlight : le feu de risque passe à l'orange avant l'envoi, à côté du graphique du cours."
            width={2288}
            height={1656}
            fetchPriority="high"
            decoding="async"
          />
        </div>
      </div>
      <ul className="d-straps">
        {HERO_STRAPS.map((strap, index) => (
          <li key={strap} className="d-strap" {...revealProps(index, STRAP_STEP_MS)}>
            {strap}
          </li>
        ))}
      </ul>
    </section>
  );
}
