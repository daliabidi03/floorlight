import { Lightbulb } from "lucide-react";
import type { ReactNode } from "react";

/** Ligne « À retenir » sous chaque graphique : une phrase calculée à partir des données. */
export function TakeawayLine({ children }: { children: ReactNode }) {
  return (
    <p className="mt-3 flex items-start gap-2 text-sm text-text">
      <Lightbulb size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
      <span>
        <strong className="font-semibold">À retenir :</strong> {children}
      </span>
    </p>
  );
}
