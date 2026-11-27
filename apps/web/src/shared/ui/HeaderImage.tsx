import { useInRouterContext, useLocation } from "react-router";

import { ARCHIVE_IMAGES, archiveImageUrl, pageImageOf } from "@/shared/lib/archive-images";

/** L'image servie : celle du bandeau d'avant (720 × 405), recadrée dans un cadre de 192 × 64. */
const IMAGE_WIDTH = 720;
const IMAGE_HEIGHT = 405;

/**
 * L'image réelle de la page (EXT-108) dans l'en-tête de l'application, en bande de 64 px de haut au
 * plus (EXT-242, B.3 : une image décorative d'une page de travail est retirée, ou ramenée à 64 px
 * quand une demande passée la protège, ADR-109 D17). Grand écran seulement : ailleurs, la ligne
 * d'objectif et les chiffres ont toute la place.
 */
export function HeaderImage() {
  return useInRouterContext() ? <RouteHeaderImage /> : null;
}

function RouteHeaderImage() {
  const image = pageImageOf(useLocation().pathname);
  if (image === null) {
    return null;
  }
  return (
    <figure
      data-page-banner=""
      className="hidden h-16 w-48 shrink-0 self-center overflow-hidden rounded-card xl:block"
    >
      <img
        src={archiveImageUrl(image, IMAGE_WIDTH)}
        alt={ARCHIVE_IMAGES[image].alt}
        width={IMAGE_WIDTH}
        height={IMAGE_HEIGHT}
        decoding="async"
        className="archive-image size-full object-cover"
      />
    </figure>
  );
}
