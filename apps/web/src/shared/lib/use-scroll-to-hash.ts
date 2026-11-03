import { useEffect } from "react";
import { useLocation } from "react-router";

/**
 * Une adresse avec ancre (« /markets#actualites ») mène à sa section : le routeur change d'écran
 * sans le faire. La section porte `scroll-mt-*` pour ne pas finir sous un bandeau collant.
 * `isReady` : faux tant que le contenu au-dessus de l'ancre n'est pas arrivé (il la déplacerait).
 */
export function useScrollToHash(isReady = true): void {
  const { hash } = useLocation();
  useEffect(() => {
    const id = decodeURIComponent(hash.slice(1));
    if (id !== "" && isReady) {
      document.getElementById(id)?.scrollIntoView({ block: "start" });
    }
  }, [hash, isReady]);
}
