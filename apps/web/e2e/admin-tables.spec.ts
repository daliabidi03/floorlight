import { readFile } from "node:fs/promises";

import { expect, type Page, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { ADMIN_ACCOUNT, collectConsoleProblems, isAgainstRunningStack, signIn } from "./session";

/** Le CSV s'ouvre dans Excel avec ses accents : il commence par la marque d'ordre des octets. */
const UTF8_BOM = "﻿";
// L'action d'audit de l'export est écrite après la réponse : quelques secondes au plus
const AUDIT_TIMEOUT_MS = 15_000;
const AUDIT_POLL_INTERVAL_MS = 2_000;

async function downloadedCsv(page: Page, fileName: string): Promise<string> {
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exporter en CSV" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe(fileName);
  return readFile(await file.path(), "utf-8");
}

/**
 * Tranche 2e de la refonte 2 sur la plateforme réelle (ADM-01, ADM-02, SEC-07, ADR-022 D11) :
 * tri par le serveur, colonnes choisies, détail dans un panneau latéral, vues enregistrées, et
 * export CSV de toute la liste filtrée, inscrit au journal d'audit.
 */
test.describe("tableaux d'administration sur la plateforme démarrée", ADMIN_ACCOUNT, () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");
  // Le second parcours cherche dans le journal l'export fait par le premier
  test.describe.configure({ mode: "serial" });

  test("comptes : tri, colonnes, panneau latéral, vue enregistrée et export", async ({
    page,
  }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, "admin@floorlight.test");
    await page.goto("/admin/users");
    const table = page.getByRole("table", { name: "Comptes utilisateurs" });
    await expect(table.getByRole("row").nth(1)).toBeVisible();

    // Tri par le serveur : la dernière connexion, la plus récente d'abord
    const sorted = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return (
        url.pathname === "/api/v1/admin/users" && url.searchParams.get("sort") === "LAST_LOGIN"
      );
    });
    await table.getByRole("button", { name: "Dernière connexion" }).click();
    expect(new URL((await sorted).url()).searchParams.get("direction")).toBe("DESC");
    await expect(table.getByRole("columnheader", { name: /Dernière connexion/ })).toHaveAttribute(
      "aria-sort",
      "descending",
    );

    // Colonnes choisies : la double authentification se masque, puis revient. L'e-mail est sous le pseudonyme
    await expect(table).toContainText("admin@floorlight.test");
    await page.getByRole("button", { name: /^Colonnes/ }).click();
    await page.getByRole("checkbox", { name: "2FA" }).uncheck();
    await expect(table.getByRole("columnheader", { name: "2FA" })).toHaveCount(0);
    await page.getByRole("checkbox", { name: "2FA" }).check();
    await page.keyboard.press("Escape");
    await expect(table.getByRole("columnheader", { name: "2FA" })).toBeVisible();

    // Le détail d'un compte dans un panneau latéral, sans quitter la liste
    await page.getByLabel("Rechercher un compte").fill("trader@floorlight.test");
    await table.getByRole("button", { name: /^Trader \(démo\)/ }).click();
    const panel = page.getByRole("dialog", { name: "Trader (démo)" });
    await expect(panel).toBeVisible();
    const axe = await analyzeAccessibility(page);
    expect(axe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath("compte-panneau.png") });
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();

    // Vue enregistrée : la recherche et le tri reviennent d'un clic ; la vue est ensuite effacée
    const viewName = `Parcours ${String(Date.now())}`;
    const views = page.getByRole("list", { name: "Mes vues" });
    await page.getByRole("button", { name: /^Vues \(/ }).click();
    await page.getByLabel("Enregistrer la vue actuelle sous le nom").fill(viewName);
    await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
    await expect(views.getByRole("button", { name: viewName, exact: true })).toBeVisible();
    // Échap ferme d'abord la notification « vue enregistrée », puis le menu des vues, modal (EXT-100)
    await expect(async () => {
      await page.keyboard.press("Escape");
      await expect(views).toBeHidden({ timeout: 1_000 });
    }).toPass({ timeout: 10_000 });
    await page.getByRole("button", { name: "Tout effacer" }).click();
    await expect(page.getByLabel("Rechercher un compte")).toHaveValue("");
    await page.getByRole("button", { name: /^Vues \(/ }).click();
    await views.getByRole("button", { name: viewName, exact: true }).click();
    await expect(page.getByLabel("Rechercher un compte")).toHaveValue("trader@floorlight.test");
    await page.getByRole("button", { name: /^Vues \(/ }).click();
    await page.getByRole("button", { name: `Effacer la vue « ${viewName} »` }).click();
    await expect(views.getByRole("button", { name: viewName, exact: true })).toHaveCount(0);
    await page.keyboard.press("Escape");

    // Export de toute la liste filtrée, rédigé par le serveur : l'en-tête, puis le compte cherché
    const csv = await downloadedCsv(page, "comptes-floorlight.csv");
    expect(csv.startsWith(`${UTF8_BOM}Pseudonyme;E-mail;Type;`)).toBe(true);
    expect(csv).toContain("trader@floorlight.test");
    expect(consoleProblems).toEqual([]);
  });

  test("journal : l'export des comptes y figure, détail en panneau et export du journal", async ({
    page,
  }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, "admin@floorlight.test");
    await page.goto("/admin/audit-log");
    const table = page.getByRole("table", { name: "Journal d'audit" });
    const search = page.getByLabel("Rechercher", { exact: true });
    const exportRows = table.getByRole("row").filter({ hasText: "Liste des comptes exportée" });
    await expect
      .poll(
        async () => {
          await search.fill("Liste des comptes exportée");
          await table.getByRole("row").nth(1).waitFor();
          const count = await exportRows.count();
          if (count === 0) {
            await page.reload();
          }
          return count;
        },
        { timeout: AUDIT_TIMEOUT_MS, intervals: [AUDIT_POLL_INTERVAL_MS] },
      )
      .toBeGreaterThan(0);

    // Le détail d'une ligne dans un panneau latéral : son empreinte et celle de la précédente
    await exportRows.first().getByRole("button").first().click();
    const panel = page.getByRole("dialog", { name: /^Ligne n° \d+$/ });
    await expect(panel).toContainText("Liste des comptes exportée");
    await expect(panel).toContainText("Empreinte précédente");
    await page.screenshot({ path: testInfo.outputPath("journal-panneau.png") });
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();

    const csv = await downloadedCsv(page, "journal-d-audit-floorlight.csv");
    expect(csv.startsWith(`${UTF8_BOM}N°;Date (UTC);Action;`)).toBe(true);
    expect(csv).toContain("Liste des comptes exportée");
    expect(consoleProblems).toEqual([]);
  });
});
