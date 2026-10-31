import { useEffect } from "react";
import { useLocation } from "react-router";

/**
 * Une adresse avec ancre (« /markets#actualites ») mène à sa section : le routeur change d'écran
 * sans le faire. La section porte `scroll-mt-*` pour ne pas finir sous un bandeau collant.
 */
export function useScrollToHash(): void {
  const { hash } = useLocation();
  useEffect(() => {
    const id = decodeURIComponent(hash.slice(1));
    if (id !== "") {
      document.getElementById(id)?.scrollIntoView({ block: "start" });
    }
  }, [hash]);
}
