import { useSyncExternalStore } from "react";

export const SHORT_DESKTOP_QUERY = "(min-width: 80rem) and (max-height: 740px)";

/** Vrai si la requête média correspond (ex. « (min-width: 1024px) »), mis à jour en direct. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mediaList = window.matchMedia(query);
      mediaList.addEventListener("change", onChange);
      return () => {
        mediaList.removeEventListener("change", onChange);
      };
    },
    () => window.matchMedia(query).matches,
  );
}
