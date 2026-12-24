import { ARCHIVE_IMAGES, archiveImageUrl } from "@/shared/lib/archive-images";

import { OFFICE_NAMES, TRADES } from "../utils/trading-floor-content";

/** Taille réservée de chaque image : rien ne bouge à son arrivée. */
const IMAGE_WIDTH = 720;
const IMAGE_HEIGHT = 540;

/**
 * Les métiers de la salle (EXT-97) : une photographie d'archive, le métier, son bureau, ce qu'il
 * fait en une ligne. Trois colonnes sur grand écran, deux sur tablette, une sur téléphone.
 */
export function TradesGrid() {
  return (
    <ul
      aria-label="Les métiers de la salle"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
    >
      {TRADES.map((trade) => (
        <li
          key={trade.name}
          className="flex flex-col gap-2 rounded-card border border-border bg-surface-1 p-3"
        >
          <img
            src={archiveImageUrl(trade.image, 720)}
            alt={ARCHIVE_IMAGES[trade.image].alt}
            width={IMAGE_WIDTH}
            height={IMAGE_HEIGHT}
            loading="lazy"
            decoding="async"
            className="archive-image aspect-[4/3] w-full rounded-field object-cover"
          />
          <span className="px-1 text-xs text-text-muted">{OFFICE_NAMES[trade.office]}</span>
          <span className="px-1 text-lg font-semibold">{trade.name}</span>
          <span className="px-1 pb-1 text-sm text-text-muted">{trade.task}</span>
        </li>
      ))}
    </ul>
  );
}
