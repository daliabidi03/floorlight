import { ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";

import type { Trend } from "@/shared/lib/trend";

const ICONS: Record<Trend, typeof ArrowRight> = {
  up: ArrowUpRight,
  down: ArrowDownRight,
  flat: ArrowRight,
};

/**
 * La flèche d'une variation (étape C, homogénéité) : la même partout, pour un prix, un portefeuille
 * ou un indicateur ; décorative, le signe et le texte disent la même chose (NFR-02).
 */
export function TrendIcon({ trend, size = 14 }: { trend: Trend; size?: number }) {
  const Icon = ICONS[trend];
  return <Icon size={size} aria-hidden="true" className="shrink-0" />;
}
