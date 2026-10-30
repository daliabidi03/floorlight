import { expect, type Page } from "@playwright/test";

/** Un clic de fermeture, puis toutes les notifications fermées en 10 s au plus. */
const CLOSE_CLICK_TIMEOUT_MS = 1_000;
const CLOSE_ALL_TIMEOUT_MS = 10_000;

/**
 * Ferme les notifications une à une, avant une capture qui montre une carte seule. Une
 * notification peut aussi se fermer seule (sa durée de vie) pendant la boucle : compter celles
 * qui restent après chaque clic, ou cliquer sur une notification déjà partie, échouait sous charge
 * (CI du 30/10/2026). Le bloc recommence donc jusqu'à ce qu'il n'en reste aucune.
 */
export async function closeNotifications(page: Page) {
  const closeButtons = page.getByRole("button", { name: "Fermer la notification" });
  await expect(async () => {
    if ((await closeButtons.count()) > 0) {
      await closeButtons.first().click({ timeout: CLOSE_CLICK_TIMEOUT_MS });
    }
    await expect(closeButtons).toHaveCount(0, { timeout: CLOSE_CLICK_TIMEOUT_MS });
  }).toPass({ timeout: CLOSE_ALL_TIMEOUT_MS });
}
