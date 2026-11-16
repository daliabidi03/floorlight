import { m, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useInRouterContext, useLocation } from "react-router";

import {
  ARCHIVE_IMAGES,
  archiveImageUrl,
  type ArchiveSlug,
  pageImageOf,
} from "@/shared/lib/archive-images";
import { useSpaceTheme } from "@/shared/lib/space";

/** L'image du bandeau : la largeur de 720 px, montrée à 320 (assez pour un écran de densité 2). */
const BANNER_WIDTH = 720;
const BANNER_HEIGHT = 405;
/**
 * Parallaxe légère (EXT-109) : pendant les 320 premiers pixels de défilement, l'image descend de
 * 24 px, moins vite que la page. À l'ouverture, le défilement vaut 0 : rien ne bouge au chargement.
 */
const PARALLAX_SCROLL_PX = 320;
const PARALLAX_DISTANCE_PX = 24;

/**
 * La largeur d'en-tête à partir de laquelle l'image a sa place à côté du titre : 880 px laissent
 * au titre et à ses actions 520 px. Plus étroit (Trader à côté de son panneau, une tablette, un
 * téléphone), la vignette de la ligne d'objectif suffit et l'image large n'est pas téléchargée.
 */
export const BANNER_MIN_HEADER_WIDTH = 880;

/**
 * L'image réelle de la page, en bandeau à droite d'un en-tête assez large (EXT-108) :
 * une photographie d'archive libre de droits (domaine public ou CC0), créditée dans les sources.
 * En dessous, la vignette de la ligne « À quoi sert cette page » suffit, et le téléphone ne
 * télécharge pas l'image large.
 */
export function PageBanner() {
  return useInRouterContext() ? <RouteBanner /> : null;
}

/** Le bandeau de l'adresse ouverte : seulement dans l'application (l'en-tête juge de la place). */
function RouteBanner() {
  const { pathname } = useLocation();
  // La partie publique (thème clair) a sa propre mise en page : pas de bandeau
  const isApp = useSpaceTheme() === "dark";
  const image = pageImageOf(pathname);
  return isApp && image !== null ? <BannerImage image={image} /> : null;
}

export function BannerImage({ image }: { image: ArchiveSlug }) {
  const isReduced = useReducedMotion() === true;
  const { scrollY } = useScroll();
  const y = useTransform(scrollY, [0, PARALLAX_SCROLL_PX], [0, PARALLAX_DISTANCE_PX], {
    clamp: true,
  });
  return (
    <figure
      data-page-banner=""
      // Colonne de droite de l'en-tête, sur les deux rangées (titre, puis actions)
      // La hauteur suit celle du titre et de ses actions (entre 128 et 240 px) : l'image ne
      // repousse pas les chiffres de la page, elle est recadrée
      className="relative col-start-2 row-span-2 row-start-1 min-h-32 max-h-60 w-80 shrink-0 self-stretch overflow-hidden rounded-card"
    >
      <m.img
        src={archiveImageUrl(image, BANNER_WIDTH)}
        alt={ARCHIVE_IMAGES[image].alt}
        width={BANNER_WIDTH}
        height={BANNER_HEIGHT}
        decoding="async"
        style={isReduced ? undefined : { y }}
        // Un peu plus haute que son cadre : la parallaxe ne découvre jamais le fond
        className="archive-image absolute inset-x-0 -top-6 h-[calc(100%+3rem)] w-full object-cover"
      />
    </figure>
  );
}
