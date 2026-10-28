import "@fontsource-variable/bricolage-grotesque";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./styles/global.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter } from "react-router";
import { RouterProvider } from "react-router/dom";

import { Providers } from "./app/Providers";
import { ROUTES } from "./app/routes";
import {
  applyPreferencesToDocument,
  followSystemTheme,
  usePreferencesStore,
} from "./shared/lib/preferences-store";

// Thème appliqué avant le premier affichage (public/theme-init.js, puis ici), à chaque choix de
// l'utilisateur, et à chaque changement du thème du système tant que rien n'est choisi.
applyPreferencesToDocument(usePreferencesStore.getState());
usePreferencesStore.subscribe((preferences) => {
  applyPreferencesToDocument(preferences);
});
followSystemTheme(() => {
  applyPreferencesToDocument(usePreferencesStore.getState());
});

const rootElement = document.getElementById("root");
if (rootElement === null) {
  throw new Error("Élément #root introuvable dans index.html");
}

createRoot(rootElement).render(
  <StrictMode>
    <Providers>
      <RouterProvider router={createBrowserRouter(ROUTES)} />
    </Providers>
  </StrictMode>,
);
