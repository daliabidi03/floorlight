import { expect, type Locator, type Page } from "@playwright/test";

const STORY_SCENARIO = "Hausse des taux";
const STORY_BANK = "Banque conventionnelle C";
const RUN_TIMEOUT_MS = 5_000;

/** Après un résultat, ouvre la configuration. Au premier passage, elle est déjà affichée. */
export async function openStressConfiguration(page: Page) {
  const configuration = page.getByText("Configurer un nouveau stress test", { exact: true });
  const launch = page.getByRole("button", { name: "Lancer le test", exact: true });
  await expect(configuration.or(launch).first()).toBeVisible();
  if (await configuration.isVisible()) await configuration.click();
  await expect(launch).toBeVisible();
}

/**
 * Ouvre, dans « Mes analyses », le stress test de l'histoire de démonstration (task seed) : la
 * hausse des taux qui fragilise la « Banque conventionnelle C ». D'autres « Hausse des taux » de
 * l'analyste (une démo guidée, par exemple) peuvent s'y trouver ; chacune est essayée à son tour.
 * Rend la carte de cette banque : dans l'onglet « Résultats complets » des données détaillées, lues
 * à l'approche (EXT-223).
 */
export async function openStoryRateRun(page: Page): Promise<Locator> {
  await page.goto("/my-analyses");
  await page.getByRole("tab", { name: "Stress tests" }).click();
  const runs = page
    .getByRole("table", { name: "Mes stress tests" })
    .getByRole("link", { name: STORY_SCENARIO, exact: true });
  await expect(runs.first()).toBeVisible();
  const count = await runs.count();
  for (let index = 0; index < count; index += 1) {
    if (index > 0) {
      await page.goto("/my-analyses");
      await page.getByRole("tab", { name: "Stress tests" }).click();
    }
    await runs.nth(index).click();
    await page.waitForURL(/\/stress-testing\/results\//);
    await page.getByText("Explorer les données du stress test", { exact: true }).click();
    await page.getByRole("tab", { name: "Résultats complets" }).click();
    const bank = page.getByRole("region", { name: STORY_BANK });
    const isStoryRun = await bank.waitFor({ timeout: RUN_TIMEOUT_MS }).then(
      () => true,
      () => false,
    );
    if (isStoryRun) {
      return bank;
    }
  }
  throw new Error(`Aucun stress test « ${STORY_SCENARIO} » ne montre la ${STORY_BANK}.`);
}
