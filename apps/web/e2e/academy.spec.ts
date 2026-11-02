import { expect, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { collectConsoleProblems, isAgainstRunningStack, openAdminSession, signIn } from "./session";

/** Pas du curseur du taux de marché dans la fiche des obligations : 0,1 point. */
const RATE_STEPS_TO_SIX_PERCENT = 10;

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
    const sheets = page.getByRole("region", { name: "Fiches des classes d'actifs" });
    await expect(sheets.getByRole("link")).toHaveCount(4);
    await expect(
      page.getByRole("list", { name: "Leçons du parcours Avancé" }).getByRole("listitem"),
    ).toHaveCount(7);
    await sheets.getByRole("link", { name: "Obligations" }).click();

    await expect(
      page.getByRole("heading", { level: 1, name: "Fiche : les obligations" }),
    ).toBeVisible();
    for (const part of ["Définition", "Fonctionnement", "Risques", "Exemple chiffré"]) {
      await expect(page.getByRole("heading", { level: 2, name: part, exact: true })).toBeVisible();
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
    await page.goto("/trade?symbol=KO");
    await page.getByRole("button", { name: "C'est quoi : Type d'ordre ?" }).click();
    await page.getByRole("link", { name: "Apprendre dans l'Académie" }).click();

    await expect(page).toHaveURL(/\/academy\/lessons\/passer-son-premier-ordre$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Passer son premier ordre" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Passer un ordre sur Coca-Cola" })).toHaveAttribute(
      "href",
      "/trade?symbol=KO",
    );
  });

  test("une leçon inconnue le dit et ramène aux parcours", async ({ page }) => {
    await page.goto("/academy/lessons/lecon-inconnue");

    await expect(page.getByText("Leçon introuvable")).toBeVisible();
    await page.getByRole("link", { name: "Voir les parcours" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Académie" })).toBeVisible();
  });
});
