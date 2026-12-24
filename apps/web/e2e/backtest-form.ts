import { expect, type Page } from "@playwright/test";

/** Une section du formulaire de backtest, repliée à l'ouverture (EXT-245), s'ouvre d'un clic. */
export async function openBacktestSection(page: Page, name: RegExp): Promise<void> {
  const section = page.getByRole("button", { name });
  await expect(section).toBeVisible();
  if ((await section.getAttribute("aria-expanded")) === "false") {
    await section.click();
  }
}

/** La période et le capital : section 3 du formulaire. */
export const BACKTEST_PARAMETERS = /^3 Paramètres du backtest/;
/** Le stop-loss et le take-profit communs : section 4. */
export const BACKTEST_RISK = /^4 Gestion du risque/;
