import { ChevronDown } from "lucide-react";
import { useLocation } from "react-router";

import { METHOD_ANCHORS, METHODS } from "../utils/methods";

/**
 * Méthodes des chiffres calculés par Floorlight : la destination des liens « source » (ADR-029 D5).
 * Chaque méthode se déplie (EXT-97, peu de texte) ; celle qu'un lien vise arrive ouverte.
 */
export function MethodList() {
  const { hash } = useLocation();
  return (
    <section aria-labelledby="methodes" className="flex flex-col gap-6">
      <div className="flex max-w-3xl flex-col gap-2">
        <h2 id="methodes" className="font-display text-2xl font-normal">
          Les chiffres calculés par Floorlight
        </h2>
        <p className="text-text-muted">
          Chaque formule est testée sur un exemple calculé à la main.
        </p>
      </div>
      <ul className="grid grid-cols-1 gap-x-10 md:grid-cols-2">
        {METHODS.map((method) => {
          const anchor = METHOD_ANCHORS[method.key];
          return (
            <li key={method.key} className="border-t border-border">
              <details id={anchor} open={hash === `#${anchor}`} className="group scroll-mt-24">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-2 font-medium text-text [&::-webkit-details-marker]:hidden">
                  {method.title}
                  <ChevronDown
                    aria-hidden="true"
                    className="size-4 shrink-0 text-text-muted transition-transform group-open:rotate-180 motion-reduce:transition-none"
                  />
                </summary>
                <p className="pb-4 text-sm text-text-muted">{method.text}</p>
              </details>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
