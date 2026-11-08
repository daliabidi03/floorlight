import { Minus, Triangle } from "lucide-react";

import type { Trend } from "@/shared/lib/trend";

/**
 * Le sens d'une variation (refonte 2, docs/02 §7) : ▲ hausse, ▼ baisse, — stable ; le même partout,
 * pour un prix, un portefeuille ou un indicateur. Décoratif : le signe et le texte disent la même
 * chose (NFR-02). L'icône vit dans une boîte carrée de taille fixe : quand un cours passe par zéro,
 * le tiret devient triangle sans faire bouger le chiffre voisin d'un pixel.
 */
export function TrendIcon({ trend, size = 14 }: { trend: Trend; size?: number }) {
  // Un triangle plein, un peu plus petit que le texte, comme ▲ ▼
  const triangle = Math.round(size * 0.72);
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      {trend === "flat" ? (
        <Minus size={size} />
      ) : (
        <Triangle
          size={triangle}
          fill="currentColor"
          strokeWidth={0}
          className={trend === "down" ? "rotate-180" : undefined}
        />
      )}
    </span>
  );
}
