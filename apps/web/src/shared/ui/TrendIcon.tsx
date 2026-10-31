import { Minus, Triangle } from "lucide-react";

import type { Trend } from "@/shared/lib/trend";

/**
 * Le sens d'une variation (refonte 2, docs/02 §7) : ▲ hausse, ▼ baisse, — stable ; le même partout,
 * pour un prix, un portefeuille ou un indicateur. Décoratif : le signe et le texte disent la même
 * chose (NFR-02).
 */
export function TrendIcon({ trend, size = 14 }: { trend: Trend; size?: number }) {
  if (trend === "flat") {
    return <Minus size={size} aria-hidden="true" className="shrink-0" />;
  }
  // Un triangle plein, un peu plus petit que le texte, comme ▲ ▼
  const triangle = Math.round(size * 0.72);
  return (
    <Triangle
      size={triangle}
      aria-hidden="true"
      fill="currentColor"
      strokeWidth={0}
      className={trend === "down" ? "shrink-0 rotate-180" : "shrink-0"}
    />
  );
}
