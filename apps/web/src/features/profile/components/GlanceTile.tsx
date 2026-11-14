import { Link } from "react-router";

import { NAV_ART, navArtUrl } from "@/app/layout/nav-art";
import { classNames } from "@/shared/lib/class-names";
import { Skeleton } from "@/shared/ui/Skeleton";

interface GlanceTileProps {
  /** L'écran du module : son image de la barre latérale, et la destination du clic. */
  module: "/portfolios" | "/academy" | "/game-room" | "/arena";
  to: string;
  label: string;
  /** Le chiffre, déjà formaté ; `null` pendant le chargement. */
  value: string | null;
  detail: string;
  /** Un gain ou une perte : la couleur suit le signe, et le signe est toujours écrit. */
  tone?: "gain" | "loss" | "neutral";
}

const TONE_CLASSES = {
  gain: "text-gain-text",
  loss: "text-loss-text",
  neutral: "text-text",
} as const;

/**
 * Une tuile « en un coup d'œil » du profil (EXT-102) : le module (image et nom), un chiffre, une
 * ligne qui le situe. Toute la tuile mène à l'écran du module.
 */
export function GlanceTile({
  module,
  to,
  label,
  value,
  detail,
  tone = "neutral",
}: GlanceTileProps) {
  const art = NAV_ART[module];
  return (
    <Link
      to={to}
      className="group flex min-h-32 flex-col gap-3 rounded-card border border-border bg-surface-1 p-4 hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <span className="flex items-center gap-2 text-sm text-text-muted group-hover:text-text">
        {art !== undefined && <img src={navArtUrl(art)} alt="" width={22} height={22} />}
        {label}
      </span>
      {value === null ? (
        <Skeleton className="h-8 w-24" />
      ) : (
        <span className={classNames("font-numeric text-2xl", TONE_CLASSES[tone])}>{value}</span>
      )}
      <span className="mt-auto text-sm text-text-muted">{detail}</span>
    </Link>
  );
}
