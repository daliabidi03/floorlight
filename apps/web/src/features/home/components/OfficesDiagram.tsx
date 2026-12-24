import { ArrowDown, ArrowRight } from "lucide-react";
import { Fragment } from "react";

import { OFFICES } from "../utils/trading-floor-content";

/**
 * Le schéma des trois bureaux (EXT-97) : front, middle et back office, de gauche à droite, chacun
 * avec son rôle en une ligne et ses équipes ; une flèche dit que chaque opération passe de l'un à
 * l'autre. Une vraie liste ordonnée : un lecteur d'écran lit le schéma dans le même ordre.
 */
export function OfficesDiagram() {
  return (
    <figure className="flex flex-col gap-4">
      <ol className="grid grid-cols-1 items-stretch gap-3 md:grid-cols-[1fr_auto_1fr_auto_1fr]">
        {OFFICES.map((office, index) => (
          <Fragment key={office.id}>
            {index > 0 && (
              <li aria-hidden="true" className="flex items-center justify-center text-text-muted">
                <ArrowRight className="hidden size-6 md:block" />
                <ArrowDown className="size-6 md:hidden" />
              </li>
            )}
            <li className="flex flex-col gap-3 rounded-card border border-border bg-surface-1 p-5">
              <span className="text-sm text-text-muted">{String(index + 1).padStart(2, "0")}</span>
              <span className="font-display text-3xl leading-tight">{office.name}</span>
              <span className="text-base">{office.role}</span>
              <span className="mt-auto flex flex-wrap gap-x-3 gap-y-1 border-t border-border pt-3 text-sm text-text-muted">
                {office.teams.map((team) => (
                  <span key={team}>{team}</span>
                ))}
              </span>
            </li>
          </Fragment>
        ))}
      </ol>
      <figcaption className="text-sm text-text-muted">
        Chaque opération passe par les trois : traitée, contrôlée, réglée.
      </figcaption>
    </figure>
  );
}
