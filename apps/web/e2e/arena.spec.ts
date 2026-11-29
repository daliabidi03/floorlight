import { expect, type Page, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { marketOrder } from "./orders";
import {
  collectConsoleProblems,
  isAgainstRunningStack,
  signIn,
  signInAsNewClient,
} from "./session";

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/** « 05/11/2026 09:00 » dans le fuseau du navigateur : la saisie d'un champ date et heure. */
function localInput(instant: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  // Le champ s'écrit jj/mm/aaaa hh:mm, quelle que soit la langue du navigateur (EXT-243, A.2 n° 10)
  return (
    `${pad(instant.getDate())}/${pad(instant.getMonth() + 1)}/${String(instant.getFullYear())}` +
    ` ${pad(instant.getHours())}:${pad(instant.getMinutes())}`
  );
}

/** Déconnexion par le menu du compte, avant de changer de compte. */
async function signOut(page: Page): Promise<void> {
  await page.getByRole("button", { name: /Mon compte/ }).click();
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Se connecter" })).toBeVisible();
}

/**
 * L'Arène (FOR-06) de bout en bout : le formateur ouvre un concours déjà commencé, un nouvel élève
 * s'y inscrit, trade son portefeuille dédié, voit son défi « Dans l'arène » réussi et se voit au
 * classement ajusté au risque ; le portefeuille ne se réinitialise pas. Le formateur archive enfin
 * le concours.
 */
test.describe("Arène sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("un concours écrit, rejoint, tradé, classé puis archivé", async ({ page }, testInfo) => {
    test.setTimeout(150_000);
    const consoleProblems = collectConsoleProblems(page);
    const title = `Concours ${String(Date.now())}`;
    const now = Date.now();

    await signIn(page, "instructeur@floorlight.test");
    await page.goto("/arena");
    await page.getByRole("button", { name: "Nouveau concours" }).click();
    const editor = page.getByRole("dialog", { name: "Nouveau concours" });
    await editor.getByRole("textbox", { name: "Titre" }).fill(title);
    await editor.getByRole("textbox", { name: /Description/ }).fill("Un parcours de test.");
    await editor.getByRole("textbox", { name: /Règles/ }).fill("Toutes les classes d'actifs.");
    await editor.getByLabel("Début").fill(localInput(new Date(now - 5 * MINUTE_MS)));
    await editor.getByLabel("Fin").fill(localInput(new Date(now + DAY_MS)));
    await editor.getByRole("button", { name: "Enregistrer le concours" }).click();
    await expect(editor).toBeHidden();
    const instructorCard = page.getByRole("region", { name: title });
    // Brouillon d'abord (EXT-156) : le formateur le publie, puis écrit une annonce
    await instructorCard.getByRole("button", { name: `Publier ${title}` }).click();
    await expect(instructorCard.getByText("En cours")).toBeVisible();
    // Le formateur ne passe pas d'ordres : il suit sans concourir
    await expect(instructorCard.getByRole("button", { name: /^S'inscrire/ })).toHaveCount(0);

    await signOut(page);
    await signInAsNewClient(page, "arene");
    await page.goto("/arena");
    const card = page.getByRole("region", { name: title });
    await card.getByRole("button", { name: `S'inscrire à ${title}` }).click();
    await expect(card.getByText(/^Inscrit le /)).toBeVisible();
    const arenaAxe = await analyzeAccessibility(page);
    expect(arenaAxe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath("arene-concours.png"), fullPage: true });

    // Le seul portefeuille du nouvel élève est celui du concours : l'ordre y part
    expect(await marketOrder(page, "Acheter", "KO", "5")).toMatch(/Ordre (exécuté|en attente)/);

    // Défis : l'inscription est un défi réussi, vérifié sur le compte (ADR-026 D5)
    await page.goto("/arena?onglet=defis");
    const challenges = page.getByRole("list", { name: "Défis" });
    await expect(
      challenges.getByRole("listitem").filter({ hasText: "Dans l'arène" }),
    ).toContainText(/Gagné le /);
    await expect(
      challenges.getByRole("listitem").filter({ hasText: "Les quatre marchés" }),
    ).toContainText(/sur 4/);
    const challengesAxe = await analyzeAccessibility(page);
    expect(challengesAxe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual(
      [],
    );
    await page.screenshot({ path: testInfo.outputPath("arene-defis.png"), fullPage: true });

    await page.goto("/arena");
    await page
      .getByRole("region", { name: title })
      .getByRole("link", { name: /Voir le classement/ })
      .click();
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Classement en direct" })).toBeVisible();
    const myRow = page
      .getByRole("table", { name: "Classement" })
      .getByRole("row", { name: /Parcours arene, vous/ });
    await expect(myRow).toContainText(/1er/);
    await expect(myRow).toContainText(/pts/);
    const boardAxe = await analyzeAccessibility(page);
    expect(boardAxe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath("arene-classement.png"), fullPage: true });

    await page.getByRole("link", { name: "Mon portefeuille de concours" }).click();
    await expect(page.getByText(/^Portefeuille de concours : il se trade du /)).toBeVisible();
    await expect(page.getByRole("button", { name: "Réinitialiser" })).toHaveCount(0);

    await signOut(page);
    await signIn(page, "instructeur@floorlight.test");
    await page.goto("/arena");
    await page
      .getByRole("region", { name: title })
      .getByRole("link", { name: /Voir le classement/ })
      .click();
    await page.getByRole("button", { name: "Archiver" }).click();
    await page
      .getByRole("dialog", { name: `Archiver « ${title} » ?` })
      .getByRole("button", { name: "Oui, archiver" })
      .click();
    await expect(page.getByText("Archivé", { exact: true })).toBeVisible();
    expect(consoleProblems).toEqual([]);
  });
});
