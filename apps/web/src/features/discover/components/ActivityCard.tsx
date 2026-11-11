import { ChevronRight } from "lucide-react";
import { Link } from "react-router";

import { ARCHIVE_IMAGES, archiveImageUrl } from "@/shared/lib/archive-images";

import type { Activity } from "../utils/discover-content";

/** Largeur et hauteur réservées de l'image : rien ne bouge à son arrivée. */
const IMAGE_WIDTH = 720;
const IMAGE_HEIGHT = 540;

/**
 * Une activité de la salle (EXT-21, EXT-68) : une image d'archive, le titre en gras avec son
 * chevron, une ligne, et une information discrète. Toute la carte mène à l'écran où on la fait.
 * Sur téléphone, l'image passe à gauche, en vignette : huit cartes restent lisibles d'un pouce.
 */
export function ActivityCard({ activity }: { activity: Activity }) {
  return (
    <Link
      to={activity.to}
      className="group grid h-full grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3 gap-y-1 rounded-card border border-border bg-surface-1 p-3 transition-colors sm:flex sm:flex-col sm:gap-3 duration-[var(--duration-fast)] hover:border-text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none"
    >
      <img
        src={archiveImageUrl(activity.image, 720)}
        alt={ARCHIVE_IMAGES[activity.image].alt}
        width={IMAGE_WIDTH}
        height={IMAGE_HEIGHT}
        loading="lazy"
        decoding="async"
        className="archive-image row-span-3 aspect-square w-full rounded-field object-cover sm:aspect-[4/3]"
      />
      <span className="flex items-center justify-between gap-2 sm:px-1">
        <span className="text-base font-semibold text-text">{activity.name}</span>
        <ChevronRight
          aria-hidden="true"
          className="size-4 shrink-0 text-text-muted transition-transform duration-[var(--duration-fast)] group-hover:translate-x-0.5 motion-reduce:transition-none"
        />
      </span>
      <span className="text-sm text-text-muted sm:px-1">{activity.description}</span>
      <span className="text-xs text-text-muted sm:mt-auto sm:px-1 sm:pb-1">{activity.note}</span>
    </Link>
  );
}
