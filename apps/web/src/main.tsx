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
import { applyPreferencesToDocument, usePreferencesStore } from "./shared/lib/preferences-store";

// Thème, palette et mode appliqués avant le premier affichage, puis à chaque changement.
applyPreferencesToDocument(usePreferencesStore.getState());
usePreferencesStore.subscribe((preferences) => {
  applyPreferencesToDocument(preferences);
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
