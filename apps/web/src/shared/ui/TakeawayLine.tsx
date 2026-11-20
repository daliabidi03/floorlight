import { Lightbulb } from "lucide-react";
import { type ReactNode, useContext } from "react";

import { HintedExplanationsContext } from "@/shared/lib/surface";
import { splitTakeaway } from "@/shared/lib/takeaway";

import { CardHint } from "./CardHint";

/**
 * Ligne « À retenir » sous chaque graphique : une phrase calculée à partir des données. Trop
 * longue, elle montre sa première proposition et ouvre la phrase entière derrière ⓘ (EXT-87). Au
 * Poste de commande, la phrase entière est derrière ⓘ : seul « À retenir » reste visible (EXT-211).
 */
export function TakeawayLine({ children }: { children: ReactNode }) {
  const isHinted = useContext(HintedExplanationsContext);
  if (isHinted && typeof children === "string") {
    return (
      <p className="mt-3 flex items-center gap-1 text-sm text-text">
        <Lightbulb size={16} aria-hidden="true" className="shrink-0 text-accent" />
        <strong className="font-semibold">À retenir</strong>
        {/* Seule dans sa bulle, la phrase commence par une majuscule */}
        <CardHint title="À retenir" text={children.charAt(0).toUpperCase() + children.slice(1)} />
      </p>
    );
  }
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
