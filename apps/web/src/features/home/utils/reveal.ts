import type { CSSProperties } from "react";

import { atomDelay } from "./choreography";
import { cssVariables } from "./css-variables";

/** Les attributs d'un élément qui apparaît à son tour (ADR-063 D2) : `data-rev` et son délai `--d`. */
export function revealProps(
  index: number,
  stepMs?: number,
): { "data-rev": ""; style: CSSProperties } {
  return {
    "data-rev": "",
    style: cssVariables({ "--d": `${String(atomDelay(index, stepMs))}ms` }),
  };
}
