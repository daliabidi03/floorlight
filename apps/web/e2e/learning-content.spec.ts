import { readFile } from "node:fs/promises";

import { expect, type Page, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import {
  collectConsoleProblems,
  isAgainstRunningStack,
  signIn,
  signInAsNewClient,
} from "./session";

const QUIZ_LENGTH = 5;

/** Déconnexion par le menu du compte, avant de changer de compte. */
async function signOut(page: Page): Promise<void> {
  await page.getByRole("button", { name: /Mon compte/ }).click();
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Se connecter" })).toBeVisible();
}

async function addQuestion(page: Page, number: number): Promise<void> {
  await page.getByRole("button", { name: "Ajouter une question" }).click();
  const dialog = page.getByRole("dialog", { name: "Ajouter une question" });
  await dialog.getByLabel("Énoncé").fill(`Question ${String(number)} : qui paie la fourchette ?`);
  await dialog.getByLabel("Réponse 1", { exact: true }).fill("Celui qui attend");
  await dialog.getByLabel("Réponse 2", { exact: true }).fill("Celui qui est pressé");
  await dialog.getByLabel("Réponse 3", { exact: true }).fill("Personne");
  await dialog.getByLabel("La réponse 2 est la bonne").check();
  await dialog
    .getByLabel("Explication de la bonne réponse")
    .fill("L'ordre au marché achète au prix demandé : il paie la fourchette.");
  await dialog.getByRole("button", { name: "Ajouter la question" }).click();
  await expect(dialog).toBeHidden();
}

/**
 * Contenus pédagogiques (ADM-03, ADR-027) de bout en bout : le formateur écrit une leçon en
 * brouillon, lui donne son quiz, la publie ; un nouvel élève la trouve dans l'Académie ; le
 * formateur le retrouve dans le suivi des apprenants, puis archive la leçon, qui quitte les élèves.
 */
test.describe("contenus pédagogiques sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("une leçon écrite, publiée, suivie, puis archivée", async ({ page }, testInfo) => {
    test.setTimeout(180_000);
    const consoleProblems = collectConsoleProblems(page);
    const title = `La fourchette, en séance ${String(Date.now()).slice(-6)}`;

    await signIn(page, "instructeur@floorlight.test");
    await page.goto("/admin/learning-content");
    await expect(page.getByRole("table", { name: "Leçons de l'Académie" })).toContainText(
      "Ce qui se passe sur un marché",
    );
    await page.getByRole("link", { name: "Nouvelle leçon" }).click();
    const form = page.getByRole("form", { name: "Contenu de la leçon" });
    await form.getByLabel("Parcours", { exact: true }).selectOption("ADVANCED");
    await form.getByLabel("Titre", { exact: true }).fill(title);
    await form
      .getByLabel("Résumé", { exact: true })
      .fill("Lire la fourchette avant d'envoyer un ordre au marché.");
    await form
      .getByLabel("Compétences", { exact: true })
      .fill("Lire la fourchette d'achat et de vente");
    await form.getByRole("combobox", { name: "Mots du glossaire" }).fill("call");
    await page.keyboard.press("Enter");
    await form.getByLabel("Intertitre de la section 1").fill("Ce qu'il faut savoir");
    await form
      .getByLabel("Texte du bloc 1 de la section 1")
      .fill("Le prix d'achat est toujours au-dessus du prix de vente.");
    await form.getByLabel("Schéma", { exact: true }).selectOption("BID_ASK_SPREAD");
    await form.getByLabel("Légende", { exact: true }).fill("La fourchette d'un titre très échangé");
    await form.getByLabel("Valeur de départ : bid").fill("99,5");
    await form.getByLabel("Valeur de départ : ask").fill("100,5");
    await form.getByLabel("Valeur de départ : quantity").fill("10");
    await form.getByRole("button", { name: "Créer le brouillon" }).click();
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expect(page.getByText(/Avancé · rang \d+ · Brouillon · version 1/)).toBeVisible();

    // Le quiz : publier sans lui est refusé, avec 5 questions la leçon se publie
    await page.getByRole("button", { name: "Publier" }).click();
    await expect(page.getByText(/au moins 5 questions ; celle-ci en a 0/)).toBeVisible();
    await page.getByRole("tab", { name: /^Quiz/ }).click();
    for (let number = 1; number <= QUIZ_LENGTH; number++) {
      await addQuestion(page, number);
    }
    await expect(page.getByRole("tab", { name: `Quiz (${String(QUIZ_LENGTH)})` })).toBeVisible();
    await page.getByRole("button", { name: "Publier" }).click();
    await expect(page.getByRole("link", { name: "Voir comme un élève" })).toBeVisible();
    const slug = new URL(page.url()).pathname.split("/").at(-1) ?? "";
    const axe = await analyzeAccessibility(page);
    expect(axe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath("lecon-publiee.png"), fullPage: true });

    // Un nouvel élève la trouve dans l'Académie, avec son quiz de 5 questions
    await signOut(page);
    await signInAsNewClient(page, "contenus");
    await page.goto(`/academy/lessons/${slug}`);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    // La section a son titre ; le plan de la leçon (EXT-81) la cite aussi, en lien
    await expect(
      page.getByRole("heading", { level: 2, name: "Ce qu'il faut savoir" }),
    ).toBeVisible();

    // Le formateur le retrouve dans le suivi des apprenants, sous son pseudonyme
    await signOut(page);
    await signIn(page, "instructeur@floorlight.test");
    // Un compte de parcours est un compte d'essai : montré sur demande (EXT-242)
    await page.goto("/academy/learners?comptes=tous");
    // Libellé de la demande EXT-239 (§ 7.4) : « Rechercher un apprenant »
    await page.getByLabel("Rechercher un apprenant").fill("Parcours contenus");
    // Libellé changé (EXT-239 § 7.5) : « Apprenants et leur apprentissage »
    const learners = page.getByRole("table", { name: "Apprenants et leur apprentissage" });
    await expect(learners.getByRole("link", { name: "Parcours contenus" }).first()).toBeVisible();
    // Parcours « ouvrir un apprenant → export » (EXT-239 § 11) : l'export reprend les lignes
    // affichées, recherche comprise
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Exporter en CSV" }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/^suivi-des-apprenants.*\.csv$/);
    const exported = await readFile(await file.path(), "utf8");
    expect(exported).toContain("Parcours contenus");
    const learnersAxe = await analyzeAccessibility(page);
    expect(learnersAxe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual(
      [],
    );
    await learners.getByRole("link", { name: "Parcours contenus" }).first().click();
    await expect(page.getByRole("heading", { level: 1, name: /^Progression de/ })).toBeVisible();

    // Archivée : la leçon quitte les élèves, rien n'est effacé
    await page.goto(`/admin/learning-content/lessons/${slug}`);
    await page.getByRole("button", { name: "Archiver" }).click();
    await expect(page.getByText(/· Archivée ·/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Rétablir" })).toBeVisible();
    // La publication refusée (400) : le navigateur journalise lui-même la réponse ; c'est la seule
    // ligne admise, une seule fois (une erreur 4xx n'est jamais redemandée)
    expect(consoleProblems).toEqual([
      "error : Failed to load resource: the server responded with a status of 400 ()",
    ]);
  });
});
