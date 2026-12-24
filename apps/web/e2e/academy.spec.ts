import { readFileSync } from "node:fs";

import { expect, type Page, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { marketOrder } from "./orders";
import {
  collectConsoleProblems,
  isAgainstRunningStack,
  openAdminSession,
  signIn,
  signInAsNewClient,
} from "./session";

/** Pas du curseur du taux de marché dans la fiche des obligations : 0,1 point. */
const RATE_STEPS_TO_SIX_PERCENT = 10;
const QUIZ_LESSON = "passer-son-premier-ordre";

interface AuthoredLesson {
  slug: string;
  quiz: { choices: string[]; answerIndex: number }[];
}

/** Les bonnes réponses telles qu'écrites dans le contenu de l'Académie (core-api, ADR-023 D1). */
function authoredAnswers(slug: string): string[] {
  const file = new URL(
    "../../../services/core-api/src/main/resources/academy/debutant.json",
    import.meta.url,
  );
  const course = JSON.parse(readFileSync(file, "utf8")) as { lessons: AuthoredLesson[] };
  const lesson = course.lessons.find((item) => item.slug === slug);
  if (lesson === undefined) {
    throw new Error(`Leçon absente du contenu : ${slug}`);
  }
  return lesson.quiz.map((question) => question.choices[question.answerIndex] ?? "");
}

/** Coche une réponse par question, par son libellé. */
async function answerQuiz(page: Page, region: string, answers: string[]): Promise<void> {
  const groups = page.getByRole("region", { name: region }).getByRole("group");
  await expect(groups).toHaveCount(answers.length);
  for (const [index, answer] of answers.entries()) {
    await groups.nth(index).getByRole("radio", { name: answer, exact: true }).check();
  }
}

/**
 * Tranche 6a (FOR-01, FOR-02, CTX-03, ADR-023), sur la plateforme démarrée ou sur l'interface seule
 * (API simulée avec le contenu relevé) : un élève ouvre une fiche, fait varier son schéma au
 * clavier, part l'essayer dans le simulateur ; et depuis le simulateur, une bulle « C'est quoi ? »
 * le ramène à la leçon qui explique le terme.
 */
test.describe("Académie", () => {
  test.beforeEach(async ({ page }) => {
    if (isAgainstRunningStack) {
      await signIn(page, "trader@floorlight.test");
    } else {
      await openAdminSession(page);
    }
  });

  test("un élève ouvre la fiche des obligations, fait varier son schéma, puis va pratiquer", async ({
    page,
  }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await page.goto("/academy");
    await page.getByText("Fiches par type d'actif", { exact: true }).click();
    const sheets = page.getByRole("region", { name: "Fiches des classes d'actifs" });
    await expect(sheets.getByRole("link")).toHaveCount(4);
    // Un onglet par parcours (EXT-239 § 4.4) : les leçons de l'Avancé s'ouvrent dans le leur
    await page.getByRole("tab", { name: "Avancé" }).click();
    await expect(page).toHaveURL(/parcours=avance/);
    await expect(
      page.getByRole("list", { name: "Leçons du parcours Avancé" }).getByRole("listitem"),
    ).toHaveCount(7);
    await sheets.getByRole("link", { name: "Obligations" }).click();

    await expect(
      page.getByRole("heading", { level: 1, name: "Fiche : les obligations" }),
    ).toBeVisible();
    for (const part of ["Définition", "Fonctionnement", "Risques", "Exemple chiffré"]) {
      await expect(
        page.getByRole("main").getByRole("heading", { level: 2, name: part, exact: true }),
      ).toBeVisible();
    }
    const diagram = page.getByRole("region", { name: "Schéma interactif" });
    await expect(diagram).toContainText("Au pair");
    const rate = diagram.getByRole("slider", { name: "Taux demandé par le marché" });
    await rate.focus();
    for (let step = 0; step < RATE_STEPS_TO_SIX_PERCENT; step += 1) {
      await page.keyboard.press("ArrowRight");
    }
    // Le prix calculé dans la leçon, à la main : 973,27 quand le marché demande 6 %
    await expect(rate).toHaveAttribute("aria-valuetext", "6,0 %");
    await expect(diagram).toContainText("973,27");
    await expect(diagram).toContainText("Sous le pair");
    const axe = await analyzeAccessibility(page);
    expect(axe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath("fiche-obligations.png"), fullPage: true });

    await page.getByRole("link", { name: "Ouvrir une obligation du Trésor américain" }).click();
    await expect(page).toHaveURL(/\/markets\/UST-2028$/);
    if (isAgainstRunningStack) {
      await expect(page.getByRole("heading", { level: 1 })).toContainText("Trésor US");
      expect(consoleProblems).toEqual([]);
    }
  });

  test("depuis le simulateur, la bulle « C'est quoi ? » mène à la leçon du terme", async ({
    page,
  }) => {
    // La fiche d'un actif ne dépend d'aucun portefeuille : le parcours ne suppose rien du compte
    await page.goto("/markets/KO");
    await page.getByRole("button", { name: "C'est quoi : Action ?" }).click();
    await page.getByRole("link", { name: "Apprendre dans l'Académie" }).click();

    await expect(page).toHaveURL(/\/academy\/lessons\/fiche-actions$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Fiche : les actions" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", {
        name: "Ouvrir la fiche de la SFBT, une action de la Bourse de Tunis",
      }),
    ).toHaveAttribute("href", "/markets/SFBT");
  });

  test("une leçon inconnue le dit et ramène aux parcours", async ({ page }) => {
    await page.goto("/academy/lessons/lecon-inconnue");

    await expect(page.getByText("Leçon introuvable")).toBeVisible();
    await page.getByRole("link", { name: "Voir les parcours" }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Académie Floorlight" }),
    ).toBeVisible();
  });
});

/**
 * Tranches 6b et 6c (FOR-03, FOR-07, FOR-08, ADR-023 D8-D11) : un nouvel élève répond au quiz d'une
 * leçon, corrigé par le serveur ; sa progression le montre ; il fait un exercice dans le simulateur,
 * corrigé sur son compte ; puis il passe l'évaluation finale du parcours.
 */
test.describe("Académie : quiz, progression et évaluation", () => {
  test("un nouvel élève valide une leçon par son quiz, puis passe l'évaluation finale", async ({
    page,
  }, testInfo) => {
    test.setTimeout(test.info().timeout * 2);
    const consoleProblems = collectConsoleProblems(page);
    if (isAgainstRunningStack) {
      await signInAsNewClient(page, "academie");
    } else {
      await openAdminSession(page);
    }
    await page.goto(`/academy/lessons/${QUIZ_LESSON}`);
    const quiz = page.getByRole("region", { name: "Quiz de la leçon" });
    await quiz.getByRole("button", { name: "Vérifier mes réponses" }).click();
    await expect(quiz.getByRole("alert")).toContainText("5 restent sans réponse");
    await answerQuiz(page, "Quiz de la leçon", authoredAnswers(QUIZ_LESSON));
    await quiz.getByRole("button", { name: "Vérifier mes réponses" }).click();
    await expect(quiz.getByRole("status")).toHaveText(
      "5 bonnes réponses sur 5 : réussi, la leçon est validée.",
    );
    const axe = await analyzeAccessibility(page);
    expect(axe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
    await quiz.screenshot({ path: testInfo.outputPath("quiz-corrige.png") });

    if (isAgainstRunningStack) {
      await page.goto("/academy");
      await page.getByText("Comparer mes niveaux", { exact: true }).click();
      await expect(
        page.getByRole("progressbar", { name: "Progression du parcours Débutant" }),
      ).toHaveAttribute("aria-valuetext", "1 leçon validée sur 8");
      // Parcours « lire une leçon → la valider » (EXT-239 § 11) : l'état vient du serveur
      await expect(
        page
          .getByRole("list", { name: "Leçons du parcours Débutant" })
          .getByRole("listitem")
          .filter({ hasText: "Passer son premier ordre" }),
      ).toContainText("Validée");
      await page.getByRole("link", { name: "Ma progression" }).click();
      await expect(page.getByRole("heading", { level: 1, name: "Ma progression" })).toBeVisible();
      await expect(
        page.getByText("Choisir entre un ordre au marché et un ordre à cours limité"),
      ).toBeVisible();
      await expect(
        page.getByRole("list", { name: "Mes dernières actions" }).getByRole("listitem").first(),
      ).toContainText("Quiz « Passer son premier ordre » : 5 sur 5, réussi");
    }

    if (isAgainstRunningStack) {
      // Exercice pratique (FOR-03) : un achat au marché fait dans le simulateur, corrigé sur le compte
      await page.goto("/portfolios");
      await page.getByRole("button", { name: "Ouvrir mon premier portefeuille" }).click();
      const opening = page.getByRole("dialog", { name: "Ouvrir un portefeuille" });
      await opening.getByLabel("Nom").fill("Exercices");
      await opening.getByLabel("Devise de référence", { exact: true }).selectOption("USD");
      await opening.getByRole("button", { name: "Ouvrir" }).click();
      await expect(page.getByRole("heading", { level: 1, name: "Exercices" })).toBeVisible();
      await marketOrder(page, "Acheter", "KO", "1");
      await page.goto(`/academy/lessons/${QUIZ_LESSON}`);
      const exercise = page
        .getByRole("region", { name: "Exercices pratiques" })
        .getByRole("listitem")
        .filter({ hasText: "Votre premier achat au marché" });
      await exercise.getByRole("button", { name: "Vérifier mon exercice" }).click();
      await expect(exercise.getByRole("status")).toContainText(
        "Réussi : votre achat au marché de 1 KO",
      );
      await expect(exercise).toContainText("Réussi");
    }

    await page.goto("/academy/evaluations/debutant");
    await page.getByRole("button", { name: "Commencer l'évaluation" }).click();
    const questions = page
      .getByRole("region", { name: "Questions de l'évaluation" })
      .getByRole("group");
    await expect(questions).toHaveCount(10);
    for (let index = 0; index < 10; index += 1) {
      await questions.nth(index).getByRole("radio").first().check();
    }
    await page.getByRole("button", { name: "Rendre ma copie" }).click();
    const correction = page.getByRole("region", { name: "Correction de l'évaluation" });
    await expect(correction.getByRole("status")).toContainText("bonnes réponses sur 10");
    await expect(correction.getByRole("button", { name: "Nouvelle évaluation" })).toBeVisible();
    if (isAgainstRunningStack) {
      expect(consoleProblems).toEqual([]);
    }
  });
});
