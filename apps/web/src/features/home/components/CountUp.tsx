import { useLayoutEffect, useRef, useState } from "react";

import { COUNT_DURATION_MS, countEasing } from "../utils/choreography";

/** Posé sur <html> par l'observateur d'apparition : l'accueil s'anime (pas de « moins d'animations »). */
const CHOREOGRAPHY_MARK = "data-choreography";
const REVEALED_ATTRIBUTE = "data-in";

/** Déjà à l'écran : rien ne bouge sous les yeux, au chargement comme à l'arrivée des données. */
function isOnScreen(element: Element): boolean {
  const box = element.getBoundingClientRect();
  return box.top <= window.innerHeight && box.bottom >= 0;
}

/**
 * Un chiffre qui compte de 0 jusqu'à sa valeur quand son bloc apparaît (EXT-93), une fois ; avant,
 * il montre sa valeur exacte (EXT-241, V-08). Il ne
 * compte pas s'il est déjà à l'écran quand sa valeur arrive (ADR-013 D9 : rien ne bouge sous les
 * yeux), ni avec moins d'animations, ni hors de l'accueil : il s'affiche alors directement. Le
 * compte part du signal de l'observateur d'apparition (`data-in` sur le bloc) : aucun observateur
 * ni gestionnaire de défilement de plus. La valeur exacte est toujours la dernière affichée, et sa
 * largeur est gardée pendant le compte : aucun décalage.
 */
export function CountUp({ value, format }: { value: number; format: (value: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null);
  // `null` : la valeur exacte ; sinon, la part déjà comptée, de 0 à 1
  const [fraction, setFraction] = useState<number | null>(null);
  const hasCounted = useRef(false);

  useLayoutEffect(() => {
    const element = ref.current;
    const block = element?.closest("[data-rev]") ?? null;
    if (
      element === null ||
      block === null ||
      hasCounted.current ||
      !document.documentElement.hasAttribute(CHOREOGRAPHY_MARK) ||
      isOnScreen(element)
    ) {
      return undefined;
    }
    let isDone = false;
    // Jusqu'à l'apparition du bloc, la valeur exacte : une capture ou une page jamais défilée la lit
    // telle quelle, jamais « 0 » (EXT-241, V-08) ; le compte part de 0 à l'apparition seulement
    let frame = 0;
    let start: number | null = null;
    const step = (time: number) => {
      start ??= time;
      const progress = Math.min((time - start) / COUNT_DURATION_MS, 1);
      isDone = progress >= 1;
      setFraction(isDone ? null : countEasing(progress));
      if (!isDone) {
        frame = window.requestAnimationFrame(step);
      }
    };
    const begin = () => {
      hasCounted.current = true;
      setFraction(0);
      frame = window.requestAnimationFrame(step);
    };
    const watcher = new MutationObserver(() => {
      if (block.hasAttribute(REVEALED_ATTRIBUTE)) {
        watcher.disconnect();
        begin();
      }
    });
    if (block.hasAttribute(REVEALED_ATTRIBUTE)) {
      begin();
    } else {
      watcher.observe(block, { attributes: true, attributeFilter: [REVEALED_ATTRIBUTE] });
    }
    return () => {
      watcher.disconnect();
      window.cancelAnimationFrame(frame);
      if (!isDone) {
        // Interrompu (nouvelle valeur, page quittée) : la valeur exacte, et le compte pourra reprendre
        hasCounted.current = false;
        setFraction(null);
      }
    };
  }, [value]);

  const exact = format(value);
  if (fraction === null) {
    return <span ref={ref}>{exact}</span>;
  }
  // Pendant le compte, la valeur exacte, invisible, garde la largeur : rien ne bouge autour (CLS 0)
  return (
    <span ref={ref} className="d-count">
      <span className="d-count__room" aria-hidden="true">
        {exact}
      </span>
      <span className="d-count__live">{format(Math.round(value * fraction))}</span>
    </span>
  );
}
