import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { type ReactNode, useId, useState } from "react";

import { classNames } from "@/shared/lib/class-names";

import { buttonClassNames } from "./button-styles";

/**
 * Des filtres repliés sur un téléphone seulement (lot 2 du 14/11/2026) : sous 768 px, un bouton
 * « Filtres » (avec le nombre de filtres choisis) les ouvre, et le premier écran montre les données
 * d'abord ; au-delà, ils restent toujours ouverts, comme avant.
 */
export function PhoneFolded({
  activeCount,
  children,
}: {
  activeCount: number;
  children: ReactNode;
}) {
  const [isOpen, setOpen] = useState(false);
  const panel = useId();
  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={panel}
        onClick={() => {
          setOpen((current) => !current);
        }}
        className={buttonClassNames("secondary", "sm", "self-start md:hidden")}
      >
        <SlidersHorizontal size={16} aria-hidden="true" />
        Filtres{activeCount > 0 ? ` (${String(activeCount)})` : ""}
        <ChevronDown
          size={16}
          aria-hidden="true"
          className={classNames(
            "transition-transform motion-reduce:transition-none",
            isOpen && "rotate-180",
          )}
        />
      </button>
      <div id={panel} className={classNames(!isOpen && "max-md:hidden")}>
        {children}
      </div>
    </div>
  );
}
