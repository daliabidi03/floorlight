import { expect, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { collectConsoleProblems, isAgainstRunningStack, signInAsNewClient } from "./session";

const KRACH_SESSIONS = 20;
const FIVE_SESSIONS = 5;
const RATES_SESSIONS = 40;
/** Le premier duel entraîne l'agent ; les suivants relisent sa partie. */
const DUEL_TIMEOUT_MS = 300_000;

/**
 * Scénarios de marché (FOR-05) : un nouvel élève joue le krach jusqu'au bout. Il vend une partie
 * de ses actions au départ, joue les vingt séances cinq par cinq, puis lit le débriefing, et
 * retrouve la partie terminée dans « Mes parties ».
 */
test.describe("scénarios de marché sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("un élève joue le krach jusqu'au débriefing", async ({ page }, testInfo) => {
    test.setTimeout(120_000);
    const consoleProblems = collectConsoleProblems(page);
    await signInAsNewClient(page, "scenarios");
    await page.goto("/academy");
    await page.getByRole("main").getByRole("link", { name: "Scénarios de marché" }).click();

    await expect(
      page.getByRole("heading", { level: 1, name: "Scénarios de marché" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Jouer Le krach", exact: true }).click();
    await expect(page).toHaveURL(/\/academy\/scenarios\/runs\//);
    await expect(
      page.getByText(`Départ, avant la séance 1 sur ${String(KRACH_SESSIONS)}`),
    ).toBeVisible();

    await page.getByRole("combobox", { name: "Actif" }).selectOption("ACTIONS");
    await page.getByRole("textbox", { name: "Quantité" }).fill("200");
    await page.getByRole("button", { name: "Ajouter l'ordre" }).click();
    await expect(page.getByRole("list", { name: "Ordres en attente" })).toContainText(
      "Vente de 200 Panier d'actions",
    );
    const axe = await analyzeAccessibility(page);
    expect(axe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);

    for (let played = FIVE_SESSIONS; played <= KRACH_SESSIONS; played += FIVE_SESSIONS) {
      await page.getByRole("button", { name: "Jouer 5 séances" }).click();
      if (played < KRACH_SESSIONS) {
        await expect(
          page.getByText(`Séance ${String(played)} sur ${String(KRACH_SESSIONS)}`),
        ).toBeVisible();
      }
    }

    await expect(page.getByRole("heading", { level: 2, name: "Débriefing" })).toBeVisible();
    await expect(page.getByText(/^Objectif (tenu|manqué)$/)).toBeVisible();
    await expect(page.getByText("La semaine noire").first()).toBeVisible();
    await expect(page.getByText(/Un krach arrive sans prévenir/)).toBeVisible();
    const debriefAxe = await analyzeAccessibility(page);
    expect(debriefAxe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath("scenario-krach.png"), fullPage: true });

    await page.getByRole("link", { name: "Tous les scénarios" }).click();
    await expect(page.getByRole("table", { name: "Mes parties" })).toContainText(
      `Terminée (${String(KRACH_SESSIONS)} séances)`,
    );
    expect(consoleProblems).toEqual([]);
  });

  test("une crise réelle se joue en accéléré, puis le duel contre l'agent classe les joueurs (EXT-01, EXT-02)", async ({
    page,
  }) => {
    test.setTimeout(DUEL_TIMEOUT_MS + 90_000);
    const consoleProblems = collectConsoleProblems(page);
    await signInAsNewClient(page, "crise");
    await page.goto("/academy/scenarios");
    const crises = page.getByRole("region", { name: "Remonter le temps : les crises réelles" });
    await expect(crises.getByText("Rejeu").first()).toBeVisible();
    await crises.getByRole("button", { name: "Jouer La hausse des taux de 2022" }).click();
    await expect(page.getByText(/Cours réels ramenés à 100 le 16\/08\/2022/)).toBeVisible();
    await expect(page.getByText(/16 août 2022/).first()).toBeVisible();

    for (let played = FIVE_SESSIONS; played <= RATES_SESSIONS; played += FIVE_SESSIONS) {
      await page.getByRole("button", { name: "Jouer 5 séances" }).click();
      if (played < RATES_SESSIONS) {
        await expect(
          page.getByText(`Séance ${String(played)} sur ${String(RATES_SESSIONS)}`),
        ).toBeVisible();
      }
    }
    await expect(page.getByRole("heading", { level: 2, name: "Débriefing" })).toBeVisible();

    // L'agent ne joue qu'une fois par crise : un joueur suivant lit directement le classement
    const challenge = page.getByRole("button", { name: "Défier l'agent" });
    const standings = page.getByRole("table", { name: "Classement du duel" });
    await expect(challenge.or(standings)).toBeVisible();
    if (await challenge.isVisible()) {
      await challenge.click();
    }
    await expect(standings).toBeVisible({ timeout: DUEL_TIMEOUT_MS });
    await expect(standings).toContainText("L'agent PPO");
    expect(consoleProblems).toEqual([]);
  });
});
