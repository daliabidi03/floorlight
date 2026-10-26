import type { RouteObject } from "react-router";

import { HomePage } from "@/features/home/components/HomePage";

import { AppShell } from "./layout/AppShell";
import { PublicLayout } from "./layout/PublicLayout";
import { ALL_SCREENS, AUTHENTICATION_SCREENS } from "./navigation";
import { NotFoundPage } from "./NotFoundPage";
import { PlannedScreen } from "./PlannedScreen";
import { RouteErrorPage } from "./RouteErrorPage";

/**
 * Écrans déjà construits, chargés à la demande : chaque écran devient un fichier JavaScript
 * séparé, téléchargé seulement quand on l'ouvre. Tous les autres affichent <PlannedScreen>.
 */
const BUILT_SCREENS: Record<string, RouteObject["lazy"]> = {
  "/admin/supervision": async () => ({
    Component: (await import("@/features/admin/components/SupervisionPage")).SupervisionPage,
  }),
};

export const ROUTES: RouteObject[] = [
  {
    errorElement: <RouteErrorPage />,
    children: [
      {
        element: <PublicLayout />,
        children: [
          { index: true, element: <HomePage /> },
          {
            path: "/design",
            lazy: async () => ({
              Component: (await import("@/features/design-system/components/DesignSystemPage"))
                .DesignSystemPage,
            }),
          },
          {
            path: "/about",
            lazy: async () => ({
              Component: (await import("@/features/about/components/AboutPage")).AboutPage,
            }),
          },
          ...AUTHENTICATION_SCREENS.map((screen) => ({
            path: screen.path,
            element: (
              <div className="px-4 py-10">
                <PlannedScreen screen={screen} />
              </div>
            ),
          })),
          { path: "*", element: <NotFoundPage /> },
        ],
      },
      {
        element: <AppShell />,
        children: ALL_SCREENS.map((screen) => {
          const lazy = BUILT_SCREENS[screen.path];
          return lazy === undefined
            ? { path: screen.path, element: <PlannedScreen screen={screen} /> }
            : { path: screen.path, lazy };
        }),
      },
    ],
  },
];
