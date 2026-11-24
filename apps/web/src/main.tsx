// Avant tout schéma zod : aucun essai de `new Function` signalé par la CSP (AUD-35)
import "./shared/lib/zod-config";
import "./styles/fonts.css";
import "./styles/global.css";
import "./styles/didone.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter } from "react-router";
import { RouterProvider } from "react-router/dom";

import { Providers } from "./app/Providers";
import { ROUTES } from "./app/routes";

// L'espace et son thème fixe sont posés avant le premier affichage (public/space-init.js), puis
// confirmés par le cadre de chaque page (EXT-88).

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
