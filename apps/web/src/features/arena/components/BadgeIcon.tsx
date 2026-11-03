import {
  BookOpen,
  CircleCheck,
  Footprints,
  Globe,
  GraduationCap,
  type LucideIcon,
  Medal,
  Repeat,
  Shield,
  Swords,
} from "lucide-react";

import type { BadgeResponseIcon } from "@/shared/lib/api/generated/core-api";
import { classNames } from "@/shared/lib/class-names";

const ICONS: Record<BadgeResponseIcon, LucideIcon> = {
  footprints: Footprints,
  globe: Globe,
  shield: Shield,
  repeat: Repeat,
  "book-open": BookOpen,
  "circle-check": CircleCheck,
  "graduation-cap": GraduationCap,
  swords: Swords,
  medal: Medal,
};

/** L'icône d'un badge, pleine une fois gagné, estompée tant qu'il reste à gagner. */
export function BadgeIcon({ icon, isEarned }: { icon: BadgeResponseIcon; isEarned: boolean }) {
  const Icon = ICONS[icon];
  return (
    <span
      className={classNames(
        "inline-flex size-12 shrink-0 items-center justify-center rounded-full border-2",
        isEarned ? "border-accent bg-accent/15 text-accent-text" : "border-border text-text-muted",
      )}
    >
      <Icon size={24} aria-hidden="true" />
    </span>
  );
}
