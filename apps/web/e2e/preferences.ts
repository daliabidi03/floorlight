import type { Page } from "@playwright/test";

export interface ThemeVariant {
  name: string;
  theme: "dark" | "light";
  palette: "standard" | "colorblind";
}

export const THEME_VARIANTS: ThemeVariant[] = [
  { name: "sombre", theme: "dark", palette: "standard" },
  { name: "clair", theme: "light", palette: "standard" },
  { name: "sombre-daltonien", theme: "dark", palette: "colorblind" },
  { name: "clair-daltonien", theme: "light", palette: "colorblind" },
];

/** Enregistre les préférences avant le chargement de la page, comme si l'utilisateur les avait choisies. */
export async function usePreferences(page: Page, variant: ThemeVariant): Promise<void> {
  await page.addInitScript(
    ({ theme, palette }) => {
      localStorage.setItem(
        "floorlight.preferences",
        JSON.stringify({
          state: { theme, palette, interfaceMode: "discovery", isSidebarCollapsed: false },
          version: 1,
        }),
      );
    },
    { theme: variant.theme, palette: variant.palette },
  );
}
