import { Lightbulb } from "lucide-react";
import type { ReactNode } from "react";

import { splitTakeaway } from "@/shared/lib/takeaway";

import { CardHint } from "./CardHint";

/**
 * Ligne « À retenir » sous chaque graphique : une phrase calculée à partir des données. Trop
 * longue, elle montre sa première proposition et ouvre la phrase entière derrière ⓘ (EXT-87).
 */
export function TakeawayLine({ children }: { children: ReactNode }) {
  const split = typeof children === "string" ? splitTakeaway(children) : null;
  return (
    <p className="mt-3 flex items-start gap-2 text-sm text-text">
      <Lightbulb size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
      <span>
        <strong className="font-semibold">À retenir :</strong>{" "}
        {split === null ? children : split.visible}
        {split !== null && !split.isComplete && typeof children === "string" && (
          <CardHint title="À retenir" text={children} />
        )}
      </span>
    </p>
  );
}
