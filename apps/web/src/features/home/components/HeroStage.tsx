import { Link } from "react-router";

import { useSession } from "@/features/auth/hooks/useSession";

import { wordmarkFontSize } from "../utils/choreography";
import { HERO_LEDE, HERO_STRAPS, SCRIPT_MOMENTS, WORDMARK } from "../utils/home-content";
import { revealProps } from "../utils/reveal";
import { Words } from "./Words";

const PHOTO = "/media/accueil/papiers-de-cotation";
const PHOTO_WIDTHS = [960, 1600, 2400];
/** La photo couvre tout l'étage, à toutes les largeurs. */
const PHOTO_SIZES = "100vw";
const STRAP_STEP_MS = 90;

function sourceSet(format: "avif" | "webp"): string {
  return PHOTO_WIDTHS.map((width) => `${PHOTO}-${String(width)}.${format} ${String(width)}w`).join(
    ", ",
  );
}

/**
 * Le premier étage de l'accueil (ADR-063 D1) : des papiers de cotation photographiés à la lumière
 * du jour, fondus dans la page (`multiply`, `screen` en thème sombre), qui grandissent et montent au
 * défilement. Le mot-logo est posé dessus, à taille d'affiche ; le bloc de texte monte de 46 px et
 * s'efface. En bas, trois bandeaux : à quoi sert la page, l'argent virtuel, la gratuité.
 */
export function HeroStage() {
  const isSignedIn = useSession() === "authenticated";
  return (
    <section data-stage="hero" aria-labelledby="home-title" className="d-stage d-stage--hero">
      <div className="d-stage__pin d-hero">
        <picture className="d-hero__photo">
          <source type="image/avif" srcSet={sourceSet("avif")} sizes={PHOTO_SIZES} />
          <source type="image/webp" srcSet={sourceSet("webp")} sizes={PHOTO_SIZES} />
          <img
            src={`${PHOTO}-1600.webp`}
            alt="Des papiers de cotation sur un bureau : un graphique en chandeliers sous une loupe, des lunettes et des crayons."
            width={2400}
            height={1600}
            fetchPriority="high"
            decoding="async"
          />
        </picture>
        <div className="d-hero__type">
          <p className="d-script d-hero__overline">{SCRIPT_MOMENTS.overline}</p>
          <Words
            as="h1"
            id="home-title"
            className="d-wordmark"
            style={{ fontSize: wordmarkFontSize(WORDMARK) }}
            isImmediate
            parts={[{ text: WORDMARK }]}
          />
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
        <ul className="d-straps">
          {HERO_STRAPS.map((strap, index) => (
            <li key={strap} className="d-strap" {...revealProps(index, STRAP_STEP_MS)}>
              {strap}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
