import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { collectConsoleProblems, isAgainstRunningStack, signIn } from "./session";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/**
 * Tranche 1 de la Phase 3 sur la plateforme réelle (task up, task seed) : catalogue des
 * instruments, places de cotation, recherche Ctrl+K et fiche actif (TRD-01, OBJ-02, UI-06).
 */
test.describe("marchés sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("un trader parcourt le catalogue, cherche un actif et ouvre sa fiche", async ({
    page,
  }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, "trader@floorlight.test");

    await page
      .getByRole("navigation", { name: "Navigation principale" })
      .getByRole("link", { name: "Marchés" })
      .click();
    await expect(page.getByRole("heading", { level: 1, name: "Marchés" })).toBeVisible();
    // Au moins 5 instruments par classe d'actif (TRD-01)
    await expect(page.getByRole("tab", { name: "Tous (21)" })).toBeVisible();
    for (const tab of ["Actions (6)", "Obligations (5)", "Matières premières (5)", "Devises (5)"]) {
      await expect(page.getByRole("tab", { name: tab })).toBeVisible();
    }
    const table = page.getByRole("table", { name: "Tous les instruments" });
    await expect(table.getByRole("link", { name: /Coca-Cola/ })).toBeVisible();
    await expect(table.getByText("Euronext Paris").first()).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("marches.png"), fullPage: true });

    // Recherche dans la liste : sans accents ni majuscules
    await page.getByLabel("Rechercher un instrument").fill("PETROLE");
    await expect(page.getByRole("tab", { name: "Tous (1)" })).toBeVisible();
    await expect(table.getByRole("link", { name: /Pétrole brut WTI/ })).toBeVisible();
    // Cas vide : une recherche sans résultat est expliquée
    await page.getByLabel("Rechercher un instrument").fill("zzzz");
    await expect(page.getByText("Aucun instrument ne correspond")).toBeVisible();
    await page.getByLabel("Rechercher un instrument").fill("");

    // Ctrl+K depuis n'importe quel écran, puis Entrée
    await page.keyboard.press("Control+k");
    await page.getByRole("combobox", { name: "Rechercher un actif" }).fill("airbus");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/markets\/AIR$/);
    await expect(page.getByRole("heading", { level: 1, name: /Airbus/ })).toBeVisible();
    await expect(page.getByText("Aéronautique et défense")).toBeVisible();
    await expect(page.getByRole("list", { name: "Séances de la semaine" })).toContainText(
      "lundi 09:00 → lundi 17:30",
    );
    await page.screenshot({ path: testInfo.outputPath("fiche-actif.png"), fullPage: true });

    // Les places de cotation dans la barre du haut
    await page.getByRole("button", { name: /^Marchés : \d\/6 ouverts$/ }).click();
    await expect(page.getByText("CME Globex (NYMEX, COMEX)")).toBeVisible();
    await page.keyboard.press("Escape");

    expect(consoleProblems).toEqual([]);

    // Cas d'erreur : un symbole inconnu. Le navigateur journalise lui-même la réponse 404 ; c'est
    // la seule ligne admise, une seule fois (une erreur 4xx n'est jamais redemandée).
    await page.goto("/markets/ZZZ");
    await expect(page.getByText("Instrument introuvable")).toBeVisible();
    expect(consoleProblems).toEqual([
      "error : Failed to load resource: the server responded with a status of 404 ()",
    ]);
  });

  test("les écrans des marchés respectent WCAG 2.2 AA selon axe-core", async ({ page }) => {
    await signIn(page, "analyste@floorlight.test");

    const screens = [
      { path: "/markets", content: page.getByRole("table", { name: "Tous les instruments" }) },
      {
        path: "/markets/UST-2035",
        content: page.getByRole("heading", { level: 2, name: "Caractéristiques" }),
      },
    ];
    for (const { path, content } of screens) {
      await page.goto(path);
      await expect(content).toBeVisible();
      const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
      expect(
        results.violations.map(({ id, help, nodes }) => ({ id, help, nodes: nodes.length })),
        path,
      ).toEqual([]);
    }

    // Bandeau des cotations (WCAG 2.5.8) : les cotations qui défilent passent sous le bouton
    // pause ; il doit rester entier quelle que soit leur position. Le défilement est figé à
    // plusieurs positions, dont celle (30 px) où un lien le recouvrait avant la correction.
    const track = page.getByRole("region", { name: "Bandeau des cotations" }).locator(".w-max");
    for (const offset of [0, 30, 60, 100]) {
      await track.evaluate((element, shift) => {
        element.style.animation = "none";
        element.style.transform = `translateX(-${String(shift)}px)`;
      }, offset);
      const results = await new AxeBuilder({ page }).withRules(["target-size"]).analyze();
      expect(results.violations, `décalage de ${String(offset)} px`).toEqual([]);
    }
  });
});
