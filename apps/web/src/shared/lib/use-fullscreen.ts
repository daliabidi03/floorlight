import { type RefObject, useSyncExternalStore } from "react";

function subscribe(onChange: () => void): () => void {
  document.addEventListener("fullscreenchange", onChange);
  return () => {
    document.removeEventListener("fullscreenchange", onChange);
  };
}

/**
 * Plein écran d'un élément (API Fullscreen du navigateur), pour une carte à montrer en grand : la
 * touche Échap en sort, comme le bouton. Sans prise en charge (certains navigateurs mobiles), le
 * bouton n'est pas proposé.
 */
export function useFullscreen(element: RefObject<HTMLElement | null>) {
  const isFullscreen = useSyncExternalStore(
    subscribe,
    () => element.current !== null && document.fullscreenElement === element.current,
    () => false,
  );
  return {
    isSupported: document.fullscreenEnabled,
    isFullscreen,
    toggle: () => {
      if (isFullscreen) {
        void document.exitFullscreen();
      } else {
        void element.current?.requestFullscreen();
      }
    },
  };
}
