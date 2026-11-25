import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { createMemoryRouter } from "react-router";
// Même fournisseur que l'application (src/main.tsx) : celui de react-router/dom applique
// l'option flushSync des navigations ; celui de react-router l'ignorerait.
import { RouterProvider } from "react-router/dom";

import { ROUTES } from "@/app/routes";
import { PreferencesSync } from "@/features/profile/components/PreferencesSync";

/** Un client de requêtes de test, à passer à `renderAppAt` pour préparer ou lire son cache. */
export function createTestQueryClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

/** Rend un composant avec le cache de requêtes (sans nouvelle tentative, pour des tests rapides). */
export function renderWithQueryClient(ui: ReactNode) {
  return render(<QueryClientProvider client={createTestQueryClient()}>{ui}</QueryClientProvider>);
}

type MemoryRouter = ReturnType<typeof createMemoryRouter>;

/** Résolu quand le routeur a chargé les modules de l'écran demandé (routes « lazy »). */
function screenModulesLoaded(router: MemoryRouter): Promise<void> {
  if (router.state.initialized) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const unsubscribe = router.subscribe((state) => {
      if (state.initialized) {
        unsubscribe();
        resolve();
      }
    });
  });
}

/**
 * Rend l'application complète à l'adresse demandée, comme dans le navigateur. Le routeur est
 * renvoyé pour vérifier l'adresse finale (ex. aucune redirection inattendue). Un test qui compte les
 * requêtes donne le cache de l'application (createAppQueryClient) : sa fraîcheur en décide.
 *
 * Les écrans sont chargés à la demande : la fonction attend que le module de l'écran soit arrivé
 * avant de rendre la main. Les attentes du test (findBy…, waitFor, une seconde au plus) mesurent
 * alors l'écran lui-même, pas l'import de ses modules, plus lent quand la machine est chargée.
 */
export async function renderAppAt(
  path: string,
  queryClient: QueryClient = createTestQueryClient(),
) {
  const router = createMemoryRouter(ROUTES, { initialEntries: [path] });
  const result = render(
    <QueryClientProvider client={queryClient}>
      {/* Comme Providers dans l'application : la synchronisation des préférences est globale */}
      <PreferencesSync />
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  await act(() => screenModulesLoaded(router));
  return { ...result, router };
}

/** Réponse HTTP JSON pour simuler fetch. */
export function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "X-Correlation-Id": `test-${status}` },
  });
}
