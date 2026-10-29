import { m, useReducedMotion } from "motion/react";

import type { RiskPreviewResponseLight } from "@/shared/lib/api/generated/core-api";
import { classNames } from "@/shared/lib/class-names";
import { DURATION, EASE } from "@/shared/ui/motion/motion-tokens";

const LAMPS: { light: RiskPreviewResponseLight; lit: string; glow: string }[] = [
  { light: "RED", lit: "bg-loss", glow: "shadow-[0_0_28px_2px_var(--loss)]" },
  { light: "ORANGE", lit: "bg-warning", glow: "shadow-[0_0_28px_2px_var(--warning)]" },
  { light: "GREEN", lit: "bg-gain", glow: "shadow-[0_0_28px_2px_var(--gain)]" },
];

/**
 * Le feu de risque dessiné comme un feu tricolore (élément signature 3) : la lampe allumée grandit
 * et rayonne. Décoratif : la jauge à côté écrit le mot du feu et son score (la couleur n'est jamais
 * le seul signal).
 */
export function RiskLamp({ light }: { light: RiskPreviewResponseLight }) {
  const isReduced = useReducedMotion() === true;
  return (
    <div
      aria-hidden="true"
      className="flex w-fit flex-col gap-2 rounded-card border border-border bg-bg p-2.5"
    >
      {LAMPS.map((lamp) => {
        const isLit = lamp.light === light;
        return (
          <m.span
            key={lamp.light}
            className={classNames(
              "block size-7 rounded-full border border-border",
              isLit ? `${lamp.lit} ${lamp.glow}` : "bg-surface-2",
            )}
            animate={{ scale: isLit && !isReduced ? 1.08 : 1 }}
            transition={{ duration: DURATION.standard, ease: [...EASE.standard] }}
          />
        );
      })}
    </div>
  );
}
