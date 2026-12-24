import { expect, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { collectConsoleProblems, isAgainstRunningStack, signInAsNewClient } from "./session";

const FIRST_LEVEL_SESSIONS = 20;
const FIVE_SESSIONS = 5;

/**
 * La Salle des jeux (EXT-37 à EXT-41) : un nouvel élève ouvre la salle (seul le premier niveau
 * est ouvert), joue « Le marché tranquille » sans rien vendre, consulte les outils du joueur, lit
 * le rapport de fin de niveau, voit le niveau suivant ouvert, puis se retrouve dans le classement
 * de l'Arène.
 */
test.describe("Salle des jeux sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("un élève réussit le premier niveau et entre au classement", async ({ page }, testInfo) => {
    test.setTimeout(120_000);
    const consoleProblems = collectConsoleProblems(page);
    await signInAsNewClient(page, "salle-des-jeux");
    await page.goto("/academy");
    await page
      .getByRole("navigation", { name: "Navigation principale" })
      .getByRole("link", { name: "Salle des jeux" })
      .click();

    await expect(page.getByRole("heading", { level: 1, name: "Salle des jeux" })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Jouer le niveau/ })).toHaveCount(1);
    const recent = page.getByRole("region", { name: "Chapitre 3 : Les crises récentes" });
    // Seul le chapitre en cours est déplié (EXT-243, A.2 n° 8)
    await recent.getByRole("button", { name: "Voir les niveaux du chapitre 3" }).click();
    await expect(recent.getByRole("link", { name: /^Francfort/ })).toHaveAttribute(
      "href",
      "/markets/places/XETR",
    );
    const roomAxe = await analyzeAccessibility(page);
    expect(roomAxe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);

    await page.getByRole("button", { name: "Jouer le niveau 1 : Le marché tranquille" }).click();
    // Le briefing avant la partie (EXT-152), puis la durée choisie (EXT-153) : 15 minutes est la
    // durée de référence, où le niveau garde ses 20 séances (F-GAM-08 ; 20 minutes en donnerait 27)
    const briefing = page.getByRole("dialog", { name: "Briefing : Le marché tranquille" });
    await expect(briefing.getByRole("heading", { name: "À surveiller" })).toBeVisible();
    await briefing.getByRole("radio", { name: "15 min" }).click();
    await briefing.getByRole("button", { name: "Commencer la partie" }).click();
    await expect(page).toHaveURL(/\/game-room\/runs\//);
    await expect(
      page.getByRole("heading", { level: 1, name: "Le marché tranquille" }),
    ).toBeVisible();
    await expect(page.getByRole("meter", { name: "Perte depuis le plus haut" })).toBeVisible();
    const tools = page.getByRole("region", { name: "Outils du joueur" });
    await expect(
      tools.getByText("L'agent attend quelques séances de plus pour s'entraîner."),
    ).toBeVisible();

    for (let played = FIVE_SESSIONS; played <= FIRST_LEVEL_SESSIONS; played += FIVE_SESSIONS) {
      await page.getByRole("button", { name: "Jouer 5 séances" }).click();
      if (played === 2 * FIVE_SESSIONS) {
        // Après dix séances, les modèles sont calibrés et l'agent a choisi
        await expect(
          tools.getByRole("table", { name: "Le cours dans cinq séances, selon chaque modèle" }),
        ).toBeVisible();
        await expect(tools.getByText(/^(Être investi|Rester en liquidités)$/)).toBeVisible();
      }
      if (played < FIRST_LEVEL_SESSIONS) {
        await expect(
          page.getByText(`Séance ${String(played)} sur ${String(FIRST_LEVEL_SESSIONS)}`),
        ).toBeVisible();
      }
    }

    // Gardée telle quelle, la répartition de départ finit à +3 % environ, très loin de la perte
    // autorisée de 15 % : le niveau est réussi
    const report = page.getByRole("region", { name: "Niveau réussi" });
    await expect(report).toBeVisible();
    await expect(
      report.getByRole("region", { name: "Ce qui s'est passé et pourquoi" }).getByRole("listitem"),
    ).toHaveCount(3);
    await expect(
      report.getByText("Simulation éducative — pas un conseil en investissement."),
    ).toBeVisible();
    const reportAxe = await analyzeAccessibility(page);
    expect(reportAxe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath("salle-des-jeux.png"), fullPage: true });

    await page
      .getByRole("navigation", { name: "Navigation principale" })
      .getByRole("link", { name: "Salle des jeux" })
      .click();
    await expect(page.getByRole("button", { name: "Jouer le niveau 2 : La rumeur" })).toBeVisible();
    // Exact : « Rang 1 sur 205 » du résumé du classement contient aussi « 1 sur 20 » (EXT-239)
    await expect(page.getByText("1 sur 20", { exact: true })).toBeVisible();
    // Le bouton principal du bandeau propose la suite, d'après l'état des niveaux (EXT-239 § 5.3)
    await expect(
      page.getByRole("button", { name: "Continuer au niveau 2 : La rumeur" }),
    ).toBeVisible();

    // Exact : « Classement complet » est aussi un lien de la page (EXT-239)
    await page.getByRole("main").getByRole("link", { name: "Classement", exact: true }).click();
    await expect(page).toHaveURL(/onglet=salle-des-jeux/);
    await expect(
      page.getByRole("table", { name: "Classement de la Salle des jeux" }),
    ).toContainText(", vous");
    expect(consoleProblems).toEqual([]);
  });
});
