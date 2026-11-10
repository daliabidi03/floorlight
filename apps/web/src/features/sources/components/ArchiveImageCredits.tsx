import { ARCHIVE_IMAGES, archiveImageUrl, type ArchiveSlug } from "@/shared/lib/archive-images";

/**
 * Le crédit de chaque image réelle du site (EXT-64) : ce qu'elle montre, son auteur, sa date, sa
 * licence et sa page sur Wikimedia Commons. Domaine public ou CC0 : le crédit n'est pas exigé,
 * il est donné quand même.
 */
export function ArchiveImageCredits() {
  return (
    <div className="flex flex-col gap-3 border-t border-border pt-4 sm:col-span-2">
      <h3 className="font-sans text-base font-medium">Images d'archives (Wikimedia Commons)</h3>
      <ul className="grid grid-cols-1 gap-x-6 gap-y-3 md:grid-cols-2">
        {(
          Object.entries(ARCHIVE_IMAGES) as [ArchiveSlug, (typeof ARCHIVE_IMAGES)[ArchiveSlug]][]
        ).map(([slug, image]) => (
          <li key={slug} className="flex items-start gap-3 text-sm">
            <img
              src={archiveImageUrl(slug, 192)}
              alt=""
              width={40}
              height={40}
              loading="lazy"
              decoding="async"
              className="archive-image size-10 shrink-0 rounded-field object-cover"
            />
            <span className="text-text-muted">
              {image.alt} {image.creator}, {image.date}, {image.licence}.{" "}
              <a
                href={image.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent-text underline underline-offset-4"
              >
                Sa page
                <span className="sr-only"> (nouvel onglet)</span>
              </a>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
