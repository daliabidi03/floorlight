import type { ReactNode } from "react";
import { Link } from "react-router";

import { NavIcon } from "@/app/layout/NavIcon";
import { classNames } from "@/shared/lib/class-names";
import { Skeleton } from "@/shared/ui/Skeleton";

interface GlanceTileProps {
  /** L'écran du module : son icône de la barre latérale (profil EXT-102, tableaux de bord EXT-125). */
  module: string;
  to: string;
  label: string;
  /** Le chiffre, déjà formaté ; `null` pendant le chargement. */
  value: string | null;
  detail: string;
  /** Un gain ou une perte : la couleur suit le signe, et le signe est toujours écrit. */
  tone?: "gain" | "loss" | "neutral";
  /** Un petit graphique à côté du chiffre (la courbe du P&L, EXT-202), décoratif. */
  visual?: ReactNode;
}

const TONE_CLASSES = {
  gain: "text-gain-text",
  loss: "text-loss-text",
  neutral: "text-text",
} as const;

/**
 * Une tuile « en un coup d'œil » du profil (EXT-102) : le module (icône et nom), un chiffre, une
 * ligne qui le situe. Toute la tuile mène à l'écran du module.
 */
export function GlanceTile({
  module,
  to,
  label,
  value,
  detail,
  tone = "neutral",
  visual,
}: GlanceTileProps) {
  return (
    <Link
      to={to}
      className="group flex min-h-32 flex-col gap-3 rounded-card border border-border bg-surface-1 p-4 hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <span className="flex items-center gap-2 text-sm text-text-muted group-hover:text-text">
        <NavIcon path={module} />
        {label}
      </span>
      {value === null ? (
        <Skeleton className="h-8 w-24" />
      ) : (
        <span className="flex items-end justify-between gap-3">
          <span className={classNames("font-numeric text-2xl", TONE_CLASSES[tone])}>{value}</span>
          {visual}
        </span>
      )}
      <span className="mt-auto text-sm text-text-muted">{detail}</span>
    </Link>
  );
}
