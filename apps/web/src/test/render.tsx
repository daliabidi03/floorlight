import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";

import { ROUTES } from "@/app/routes";

function createTestQueryClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

/** Rend un composant avec le cache de requêtes (sans nouvelle tentative, pour des tests rapides). */
export function renderWithQueryClient(ui: ReactNode) {
  return render(<QueryClientProvider client={createTestQueryClient()}>{ui}</QueryClientProvider>);
}

/** Rend l'application complète à l'adresse demandée, comme dans le navigateur. */
export function renderAppAt(path: string) {
  const router = createMemoryRouter(ROUTES, { initialEntries: [path] });
  return render(
    <QueryClientProvider client={createTestQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

/** Réponse HTTP JSON pour simuler fetch. */
export function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "X-Correlation-Id": `test-${status}` },
  });
}
