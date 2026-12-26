import { m, useReducedMotion } from "motion/react";
import { useId } from "react";

import { classNames } from "@/shared/lib/class-names";

import { DURATION, EASE } from "./motion/motion-tokens";
import { FLOORS, FLOOR_HEIGHT, FLOOR_PITCH, TOWER_BASE, shareY, towerBand } from "./tower-geometry";

export type TowerLight = "GREEN" | "ORANGE" | "RED";

const LIGHT_COLORS: Record<TowerLight, string> = {
  GREEN: "var(--tower-green)",
  ORANGE: "var(--tower-orange)",
  RED: "var(--tower-red)",
};
const WINDOWS = [30, 46, 62, 78, 94];
const UNLIT = "var(--tower-unlit)";

/**
 * La tour du capital, signature de Floorlight : un étage vaut 10 % du portefeuille. En or ce qui
 * reste détenu, à la couleur du feu ce que l'ordre ajoute, en pointillés ce qu'il vend ; le trait
 * marque la limite, la lampe du toit reprend le feu. Dessin seul : le texte à côté dit les mêmes
 * chiffres.
 */
export function CapitalTower({
  before,
  after,
  limit,
  light,
  isDimmed = false,
  className,
}: {
  /** Parts du portefeuille, de 0 à 1, telles que le serveur les donne. */
  before: number;
  after: number;
  limit: number | null;
  light: TowerLight | null;
  isDimmed?: boolean;
  className?: string;
}) {
  const clip = useId();
  const isReduced = useReducedMotion() === true;
  const ease: [number, number, number, number] = [...EASE.standard];
  const transition = { duration: isReduced ? 0 : DURATION.ample, ease };
  const held = towerBand(0, Math.min(before, after));
  const added = towerBand(before, after);
  const sold = towerBand(after, before);
  const floors = Array.from({ length: FLOORS }, (_, floor) => floor);
  const floorTop = (floor: number) => TOWER_BASE - floor * FLOOR_PITCH - FLOOR_HEIGHT;
  const windows = floors.flatMap((floor) =>
    WINDOWS.map((x) => ({ key: `${String(floor)}-${String(x)}`, x, y: floorTop(floor) })),
  );
  const band = (part: { y: number; height: number }) => ({
    initial: { attrY: TOWER_BASE, height: 0 },
    animate: { attrY: part.y, height: part.height },
    transition,
    x: 24,
    width: 90,
  });
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 140 300"
      className={classNames("shrink-0", isDimmed && "opacity-50", className)}
    >
      <defs>
        <clipPath id={clip}>
          {windows.map((pane) => (
            <rect key={pane.key} x={pane.x} y={pane.y} width="12" height={FLOOR_HEIGHT} rx="1.5" />
          ))}
        </clipPath>
      </defs>
      <rect x="66" y="22" width="6" height="12" fill="var(--tower-wall)" />
      {light !== null && (
        <circle cx="69" cy="14" r="14" fill={LIGHT_COLORS[light]} opacity="0.25" />
      )}
      <rect
        x="55"
        y="6"
        width="28"
        height="17"
        rx="8.5"
        fill={light === null ? UNLIT : LIGHT_COLORS[light]}
      />
      <rect x="20" y="30" width="98" height="260" rx="6" fill="var(--tower-wall)" />
      {windows.map((pane) => (
        <rect
          key={pane.key}
          x={pane.x}
          y={pane.y}
          width="12"
          height={FLOOR_HEIGHT}
          rx="1.5"
          fill={UNLIT}
        />
      ))}
      <g clipPath={`url(#${clip})`}>
        <m.rect {...band(held)} fill="var(--tower-held)" />
        <m.rect {...band(added)} fill={LIGHT_COLORS[light ?? "GREEN"]} />
        <m.rect {...band(sold)} fill="var(--tower-held)" opacity="0.35" />
      </g>
      {sold.height > 0 && (
        <rect
          x="27"
          y={sold.y}
          width="84"
          height={sold.height}
          fill="none"
          stroke="var(--tower-held)"
          strokeWidth="1.5"
          strokeDasharray="4 3"
        />
      )}
      {limit !== null && limit <= 1 && (
        <line
          x1="6"
          x2="134"
          y1={shareY(limit) - 2.5}
          y2={shareY(limit) - 2.5}
          stroke="var(--text)"
          strokeWidth="2"
          strokeDasharray="6 4"
        />
      )}
    </svg>
  );
}
