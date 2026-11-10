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
 */
export function ActivityCard({ activity }: { activity: Activity }) {
  return (
    <Link
      to={activity.to}
      className="group flex h-full flex-col gap-3 rounded-card border border-border bg-surface-1 p-3 transition-colors duration-[var(--duration-fast)] hover:border-text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none"
    >
      <img
        src={archiveImageUrl(activity.image, 720)}
        alt={ARCHIVE_IMAGES[activity.image].alt}
        width={IMAGE_WIDTH}
        height={IMAGE_HEIGHT}
        loading="lazy"
        decoding="async"
        className="archive-image aspect-[4/3] w-full rounded-field object-cover"
      />
      <span className="flex items-center justify-between gap-2 px-1">
        <span className="text-base font-semibold text-text">{activity.name}</span>
        <ChevronRight
          aria-hidden="true"
          className="size-4 shrink-0 text-text-muted transition-transform duration-[var(--duration-fast)] group-hover:translate-x-0.5 motion-reduce:transition-none"
        />
      </span>
      <span className="px-1 text-sm text-text-muted">{activity.description}</span>
      <span className="mt-auto px-1 pb-1 text-xs text-text-muted">{activity.note}</span>
    </Link>
  );
}
