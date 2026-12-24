import { expect, type Page } from "@playwright/test";

/** Une section du formulaire de backtest, repliée à l'ouverture (EXT-245), s'ouvre d'un clic. */
export async function openBacktestSection(page: Page, name: RegExp): Promise<void> {
  const section = page.getByRole("button", { name });
  await expect(section).toBeVisible();
  if ((await section.getAttribute("aria-expanded")) === "false") {
    await section.click();
  }
}

/** Les stratégies choisies, la bibliothèque et le constructeur : section 2 (repliée, EXT-246). */
export const BACKTEST_STRATEGIES = /^2 Stratégies/;
/** La période et le capital : section 3 du formulaire. */
export const BACKTEST_PARAMETERS = /^3 Paramètres du backtest/;
/** Le stop-loss et le take-profit communs : section 4. */
export const BACKTEST_RISK = /^4 Gestion du risque/;
