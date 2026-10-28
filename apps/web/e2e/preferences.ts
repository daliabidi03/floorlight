import type { Page } from "@playwright/test";

export interface ThemeVariant {
  name: string;
  theme: "dark" | "light";
}

/** Les deux thèmes ; une seule palette gain / perte (étape A du 28/10/2026). */
export const THEME_VARIANTS: ThemeVariant[] = [
  { name: "sombre", theme: "dark" },
  { name: "clair", theme: "light" },
];

/** Enregistre le thème avant le chargement de la page, comme si l'utilisateur l'avait choisi. */
export async function usePreferences(page: Page, variant: ThemeVariant): Promise<void> {
  await page.addInitScript(
    ({ theme }) => {
      localStorage.setItem(
        "floorlight.preferences",
        JSON.stringify({ state: { theme, isSidebarCollapsed: false }, version: 2 }),
      );
    },
    { theme: variant.theme },
  );
}
