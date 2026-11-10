import { Calculator, Clock, FlaskConical, Landmark } from "lucide-react";

import type { PriceNature } from "@/shared/lib/api/generated/market-engine";

const ICONS: Record<PriceNature, typeof Clock> = {
  OFFICIAL: Landmark,
  DELAYED: Clock,
  COMPUTED: Calculator,
  SIMULATED: FlaskConical,
};

/** L'icône d'une nature de valeur : la même que celle de son badge de données (DataBadge). */
export function PriceNatureIcon({ nature }: { nature: PriceNature }) {
  const Icon = ICONS[nature];
  return <Icon size={14} aria-hidden="true" />;
}
