import { formatDate } from "@/shared/i18n/format";
import type { ValuePointResponse } from "@/shared/lib/api/generated/core-api";
import { ChartReveal } from "@/shared/ui/motion/ChartReveal";

import { sparklineShape } from "../utils/sparkline";

const WIDTH = 240;
const HEIGHT = 56;
/** Un peu plus d'un mois de séances : la tendance récente, pas toute l'histoire. */
export const SPARKLINE_DAYS = 30;

/**
 * Mini-courbe de la valeur du portefeuille (en-tête du tableau de bord, UI-02) : les derniers jours
 * ouvrés de la courbe du serveur, sans axe ni chiffre. Elle se dessine de gauche à droite.
 */
export function ValueSparkline({ points }: { points: ValuePointResponse[] }) {
  const recent = points.slice(-SPARKLINE_DAYS);
  const shape = sparklineShape(
    recent.map((point) => Number(point.value)),
    WIDTH,
    HEIGHT,
  );
  const first = recent[0];
  const last = recent.at(-1);
  if (shape.last === null || first === undefined || last === undefined) {
    return (
      <p className="text-sm text-text-muted">
        Une seule journée pour l'instant : la courbe se dessine à partir du deuxième jour ouvré.
      </p>
    );
  }
  return (
    <ChartReveal className="w-full max-w-60">
      <svg
        viewBox={`-4 -1 ${String(WIDTH + 8)} ${String(HEIGHT + 2)}`}
        role="img"
        aria-label={`Valeur du portefeuille sur ${String(recent.length)} jours ouvrés, du ${formatDate(first.day)} au ${formatDate(last.day)}`}
        className="block h-auto w-full"
      >
        <polyline
          points={shape.points}
          fill="none"
          stroke="var(--chart-1)"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <circle cx={shape.last.x} cy={shape.last.y} r={3.5} fill="var(--chart-1)" />
      </svg>
    </ChartReveal>
  );
}
