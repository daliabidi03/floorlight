import { ARCHIVE_IMAGES, archiveImageUrl, type ArchiveSlug } from "@/shared/lib/archive-images";

/**
 * Une image réelle du site (EXT-64), carrée, en noir et blanc comme toutes les autres ; sa taille
 * est réservée, rien ne bouge à son arrivée. Décorative à côté d'un texte qui dit déjà tout : le
 * texte alternatif reste celui de l'image, lu une fois.
 */
export function ArchivePicture({ slug, size }: { slug: ArchiveSlug; size: number }) {
  return (
    <img
      src={archiveImageUrl(slug, 192)}
      alt={ARCHIVE_IMAGES[slug].alt}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      style={{ width: size, height: size }}
      className="archive-image shrink-0 rounded-field object-cover"
    />
  );
}

/** La même image en bandeau, sur toute la largeur d'une carte : elle dit le niveau d'un coup d'œil. */
export function ArchiveBanner({ slug }: { slug: ArchiveSlug }) {
  return (
    <img
      src={archiveImageUrl(slug, 720)}
      alt={ARCHIVE_IMAGES[slug].alt}
      width={720}
      height={160}
      loading="lazy"
      decoding="async"
      className="archive-image h-24 w-full rounded-field object-cover sm:h-28"
    />
  );
}
