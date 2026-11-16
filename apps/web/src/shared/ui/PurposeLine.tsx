import { ARCHIVE_IMAGES, archiveImageUrl, type ArchiveSlug } from "@/shared/lib/archive-images";
import { classNames } from "@/shared/lib/class-names";

/** Côté de la vignette, en pixels (fichier de 192 px : net sur un écran à haute densité). */
const THUMBNAIL_SIZE = 48;

/**
 * La ligne « À quoi sert cette page » (EXT-62), précédée, s'il y en a une, de la petite image réelle
 * de la page (EXT-64). La vignette a sa taille réservée : rien ne bouge à son arrivée.
 */
export function PurposeLine({
  purpose,
  image,
  className,
}: {
  purpose: string;
  image: ArchiveSlug | null;
  className?: string | undefined;
}) {
  return (
    <div className={classNames("flex max-w-3xl items-center gap-3", className)}>
      {image !== null && (
        <img
          src={archiveImageUrl(image, 192)}
          alt={ARCHIVE_IMAGES[image].alt}
          width={THUMBNAIL_SIZE}
          height={THUMBNAIL_SIZE}
          loading="lazy"
          decoding="async"
          // Avec le bandeau de l'en-tête (EXT-108), la même image ne se montre pas deux fois
          className="archive-image size-12 shrink-0 rounded-field object-cover group-has-[[data-page-banner]]/header:hidden"
        />
      )}
      {/* Une seule ligne, sans étiquette visible (EXT-87) : le lecteur d'écran l'annonce */}
      <p className="text-text-muted">
        <span className="sr-only">À quoi sert cette page : </span>
        <span data-page-purpose="">{purpose}</span>
      </p>
    </div>
  );
}
