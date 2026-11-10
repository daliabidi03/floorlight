import { useLocation } from "react-router";

import { ARCHIVE_IMAGES, archiveImageUrl, pageImageOf } from "@/shared/lib/archive-images";
import { classNames } from "@/shared/lib/class-names";
import { purposeOf } from "@/shared/lib/page-purposes";

/** Côté de la vignette, en pixels (fichier de 192 px : net sur un écran à haute densité). */
const THUMBNAIL_SIZE = 48;

/**
 * L'objectif de la page à l'adresse courante (EXT-62), précédé de sa petite image réelle (EXT-64) ;
 * rien pour une adresse inconnue. La vignette a sa taille réservée : rien ne bouge à son arrivée.
 */
export function RoutePurpose({ className }: { className: string | undefined }) {
  const { pathname } = useLocation();
  const purpose = purposeOf(pathname);
  if (purpose === null) {
    return null;
  }
  const slug = pageImageOf(pathname);
  return (
    <div className={classNames("flex max-w-3xl items-center gap-3", className)}>
      {slug !== null && (
        <img
          src={archiveImageUrl(slug, 192)}
          alt={ARCHIVE_IMAGES[slug].alt}
          width={THUMBNAIL_SIZE}
          height={THUMBNAIL_SIZE}
          loading="lazy"
          decoding="async"
          className="archive-image size-12 shrink-0 rounded-field object-cover"
        />
      )}
      <p className="text-text-muted">
        <span className="font-medium text-text">À quoi sert cette page : </span>
        {purpose}
      </p>
    </div>
  );
}
