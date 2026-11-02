import { expect, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { ADMIN_ACCOUNT, collectConsoleProblems, isAgainstRunningStack, signIn } from "./session";

// Le worker livre les actions d'audit toutes les 2 secondes (ADR-007 D12)
const AUDIT_DELIVERY_TIMEOUT_MS = 20_000;
// Le journal se recharge toutes les 2,5 s : chaque rechargement coûte une dizaine de requêtes, et
// les parcours d'administration, en parallèle, partagent le quota du compte (20 requêtes/s)
const AUDIT_POLL_INTERVAL_MS = 2_500;

/**
 * Étape 7b de la Phase 3 sur la plateforme réelle : l'administrateur modifie un flux
 * d'actualités puis le rétablit, l'archive puis le réactive ; chaque action est inscrite au
 * journal d'audit chaîné (ADM-02, SEC-07). Aucun flux n'est créé : il resterait après le test.
 */
test.describe("flux d'actualités sur la plateforme démarrée", ADMIN_ACCOUNT, () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");
  // Les deux parcours changent les données d'administration avec le même compte, dont le quota
  // de requêtes est partagé (20/s, rafale de 80) : l'un après l'autre
  test.describe.configure({ mode: "serial" });

  test("l'administrateur modifie, archive et réactive un flux, audité", async ({
    page,
  }, testInfo) => {
    // L'attente de la livraison de l'audit s'ajoute aux 30 s par défaut des autres étapes
    test.setTimeout(test.info().timeout + AUDIT_DELIVERY_TIMEOUT_MS);
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, "admin@floorlight.test");
    await page.goto("/admin/market-data");
    await page.getByRole("tab", { name: "Flux d'actualités" }).click();
    const table = page.getByRole("table", { name: "Flux d'actualités" });
    // Un parcours interrompu peut avoir laissé le flux archivé : il est d'abord rétabli
    await page.getByRole("radio", { name: "Tous" }).click();
    // 74 flux, 10 par page : la recherche amène celui de la Banque nationale suisse
    await page.getByLabel("Rechercher un flux").fill("SNB");
    await expect(table.getByRole("row", { name: /SNB_NEWS/ })).toBeVisible();
    const reactivate = table.getByRole("button", { name: "Réactiver SNB_NEWS" });
    if ((await reactivate.count()) > 0) {
      await reactivate.click();
      await expect(table.getByRole("button", { name: "Archiver SNB_NEWS" })).toBeVisible();
    }
    await page.getByRole("radio", { name: "Actifs" }).click();
    await expect(table.getByRole("row", { name: /Banque nationale suisse/ })).toBeVisible();
    const axe = await analyzeAccessibility(page);
    expect(axe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath("flux.png"), fullPage: true });

    async function renameSnb(publisher: string): Promise<void> {
      await table.getByRole("button", { name: "Modifier SNB_NEWS" }).click();
      const dialog = page.getByRole("dialog", { name: "Modifier SNB_NEWS" });
      await dialog.getByLabel("Éditeur").fill(publisher);
      await dialog.getByRole("button", { name: "Enregistrer" }).click();
      await expect(dialog).toBeHidden();
      await expect(table.getByText(publisher, { exact: true })).toBeVisible();
    }
    await renameSnb("BNS (essai)");
    await renameSnb("Banque nationale suisse");

    // Archivé : il quitte la liste des flux actifs et rejoint celle des archivés
    await table.getByRole("button", { name: "Archiver SNB_NEWS" }).click();
    await expect(table.getByRole("button", { name: "Archiver SNB_NEWS" })).toHaveCount(0);
    await page.getByRole("radio", { name: "Archivés" }).click();
    await table.getByRole("button", { name: "Réactiver SNB_NEWS" }).click();
    await expect(table.getByRole("button", { name: "Réactiver SNB_NEWS" })).toHaveCount(0);
    await page.getByRole("radio", { name: "Actifs" }).click();
    await expect(table.getByRole("button", { name: "Archiver SNB_NEWS" })).toBeVisible();

    // Les quatre actions sont dans le journal d'audit chaîné (livrées par market-engine)
    const auditHeading = page.getByRole("heading", { level: 1, name: "Journal d'audit" });
    await page.goto("/admin/audit-log");
    await expect
      .poll(
        async () => {
          await expect(auditHeading).toBeVisible();
          await page.getByRole("table").first().waitFor();
          const renamed = await page.getByText("Flux d'actualités modifié").count();
          const archived = await page.getByText("Flux d'actualités archivé ou réactivé").count();
          if (renamed < 2 || archived < 2) {
            await page.reload();
          }
          return Math.min(renamed, archived);
        },
        { timeout: AUDIT_DELIVERY_TIMEOUT_MS, intervals: [AUDIT_POLL_INTERVAL_MS] },
      )
      .toBeGreaterThanOrEqual(2);
    expect(consoleProblems).toEqual([]);

    // Cas d'erreur : une adresse du réseau interne est refusée (SSRF), rien n'est créé. Le
    // navigateur journalise lui-même la réponse 422 : c'est la seule ligne admise, une seule fois.
    await page.goto("/admin/market-data");
    await page.getByRole("tab", { name: "Flux d'actualités" }).click();
    await page.getByRole("button", { name: "Ajouter un flux" }).click();
    const dialog = page.getByRole("dialog", { name: "Ajouter un flux d'actualités" });
    await dialog.getByLabel("Code").fill("ESSAI_INTERNE");
    await dialog.getByLabel("Éditeur").fill("Essai");
    await dialog
      .getByLabel("Adresse du flux RSS")
      .fill("https://core-api/internal/v1/audit-events");
    await dialog.getByRole("button", { name: "Ajouter" }).click();
    await expect(dialog.getByText(/pas un service du réseau interne/)).toBeVisible();
    await dialog.getByRole("button", { name: "Annuler" }).click();
    await page.getByRole("radio", { name: "Tous" }).click();
    await expect(table.getByText("ESSAI_INTERNE")).toHaveCount(0);
    expect(consoleProblems).toEqual([
      "error : Failed to load resource: the server responded with a status of 422 ()",
    ]);
  });

  test("l'administrateur modifie un instrument et une source puis les rétablit, audité", async ({
    page,
  }, testInfo) => {
    test.setTimeout(test.info().timeout + AUDIT_DELIVERY_TIMEOUT_MS);
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, "admin@floorlight.test");
    await page.goto("/admin/market-data");
    const table = page.getByRole("table", { name: "Instruments du catalogue" });
    // 1 082 instruments, 25 par page, triés par symbole : la recherche amène le cuivre. Aucun
    // autre parcours ne le lit pendant que celui-ci le renomme.
    await expect(table.getByRole("row").nth(1)).toBeVisible();
    const axe = await analyzeAccessibility(page);
    expect(axe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath("instruments.png"), fullPage: true });
    await page.getByLabel("Rechercher un instrument").fill("HG");
    // Le détail s'ouvre dans un panneau latéral, avec les actions (refonte 2, ADR-022 D11)
    await table.getByRole("button", { name: /HG · Matière première/ }).click();
    const panel = page.getByRole("dialog", { name: /\(HG\)$/ });
    await expect(panel).toBeVisible();

    /** Renomme le cuivre et rend son nom précédent. */
    async function renameCopper(name: string): Promise<string> {
      await panel.getByRole("button", { name: "Modifier HG" }).click();
      const dialog = page.getByRole("dialog", { name: "Modifier HG" });
      const previous = await dialog.getByLabel("Nom").inputValue();
      await dialog.getByLabel("Nom").fill(name);
      await dialog.getByRole("button", { name: "Enregistrer" }).click();
      await expect(dialog).toBeHidden();
      await expect(page.getByRole("dialog", { name: `${name} (HG)` })).toBeVisible();
      return previous;
    }
    const copperName = await renameCopper("Cuivre (essai)");
    await renameCopper(copperName);
    // Échap fermerait d'abord la notification de l'enregistrement, la couche la plus haute
    await panel.getByRole("button", { name: "Fermer le détail" }).click();
    await expect(panel).toBeHidden();
    await expect(table.getByText(copperName, { exact: true })).toBeVisible();

    // Sources : la licence de Yahoo Finance corrigée puis rétablie
    await page.getByRole("tab", { name: "Sources de données" }).click();
    // Une trentaine de sources depuis l'étape 3 : l'administrateur la retrouve par la recherche
    await page.getByLabel("Rechercher une source").fill("yahoo");
    const sources = page.getByRole("table", { name: "Sources de données citées" });
    async function setYahooLicence(licence: string): Promise<string> {
      // Nom exact : la recherche « yahoo » montre aussi YAHOO_FINANCE_RSS (les flux d'actualités)
      await sources.getByRole("button", { name: "Modifier YAHOO_FINANCE", exact: true }).click();
      const dialog = page.getByRole("dialog", { name: "Modifier YAHOO_FINANCE" });
      const field = dialog.getByLabel("Licence ou conditions d'utilisation");
      const before = await field.inputValue();
      await field.fill(licence);
      await dialog.getByRole("button", { name: "Enregistrer" }).click();
      await expect(dialog).toBeHidden();
      return before;
    }
    const licence = await setYahooLicence("Conditions de Yahoo (essai du parcours)");
    await setYahooLicence(licence);
    await expect(sources.getByText(licence)).toBeVisible();

    // Les quatre actions sont dans le journal d'audit chaîné (livrées par market-engine)
    const auditHeading = page.getByRole("heading", { level: 1, name: "Journal d'audit" });
    await page.goto("/admin/audit-log");
    await expect
      .poll(
        async () => {
          await expect(auditHeading).toBeVisible();
          await page.getByRole("table").first().waitFor();
          const instruments = await page.getByText("Instrument modifié").count();
          const changedSources = await page.getByText("Source de données modifiée").count();
          if (instruments < 2 || changedSources < 2) {
            await page.reload();
          }
          return Math.min(instruments, changedSources);
        },
        { timeout: AUDIT_DELIVERY_TIMEOUT_MS, intervals: [AUDIT_POLL_INTERVAL_MS] },
      )
      .toBeGreaterThanOrEqual(2);
    expect(consoleProblems).toEqual([]);

    // Cas d'erreur : un symbole déjà pris est refusé, rien n'est créé (seule la réponse 409 dans
    // la console, journalisée par le navigateur)
    await page.goto("/admin/market-data");
    await page.getByRole("button", { name: "Ajouter un instrument" }).click();
    const dialog = page.getByRole("dialog", { name: "Ajouter un instrument" });
    await dialog.getByLabel("Symbole", { exact: true }).fill("KO");
    await dialog.getByLabel("Nom").fill("Doublon");
    await dialog.getByLabel("Description").fill("Essai d'un symbole déjà pris.");
    await dialog.getByLabel("Secteur", { exact: true }).selectOption("CONSUMER_STAPLES");
    await dialog.getByLabel("Prix de départ (USD)").fill("90");
    await dialog.getByRole("button", { name: "Ajouter" }).click();
    await expect(dialog.getByText("Un instrument porte déjà le symbole KO.")).toBeVisible();
    await dialog.getByRole("button", { name: "Annuler" }).click();
    await page.getByRole("radio", { name: "Tous" }).click();
    await expect(table.getByText("Doublon")).toHaveCount(0);
    expect(consoleProblems).toEqual([
      "error : Failed to load resource: the server responded with a status of 409 ()",
    ]);
  });
});

/**
 * B3 sur la plateforme réelle (ADM-02, ADR-022 D14) : chaque tableau des données de marché a sa
 * recherche et ses filtres sur une barre ; la fenêtre « Filtres » dit combien de résultats on va
 * voir, les filtres actifs deviennent des pastilles. Lecture seule : rien n'est modifié.
 */
test.describe("recherche et filtres des données de marché", ADMIN_ACCOUNT, () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("instruments, flux et sources se filtrent depuis leur barre", async ({ page }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, "admin@floorlight.test");
    await page.goto("/admin/market-data");
    const chips = page.getByRole("list", { name: "Filtres actifs" });

    // Instruments : les matières premières, filtrées par le serveur
    const instruments = page.getByRole("table", { name: "Instruments du catalogue" });
    await expect(instruments.getByRole("row").nth(1)).toBeVisible();
    await page.getByRole("button", { name: "Filtres", exact: true }).click();
    const instrumentFilters = page.getByRole("dialog", { name: "Filtrer les instruments" });
    await instrumentFilters.getByLabel("Classe d'actifs").selectOption("COMMODITY");
    await instrumentFilters.getByRole("button", { name: /^Voir \d+ instruments?$/ }).click();
    await expect(instrumentFilters).toBeHidden();
    await expect(chips.getByText("Matières premières")).toBeVisible();
    await expect(instruments.getByRole("row").nth(1)).toContainText("Matière première");
    await expect(page.getByRole("button", { name: "Filtres (1)" })).toBeVisible();

    // Flux : les titres en français, puis le filtre retiré par sa pastille
    await page.getByRole("tab", { name: "Flux d'actualités" }).click();
    const feedCount = page.getByRole("status").filter({ hasText: /flux affichés? sur/ });
    await expect(feedCount).toBeVisible();
    const allFeeds = await feedCount.textContent();
    await page.getByRole("button", { name: "Filtres", exact: true }).click();
    const feedFilters = page.getByRole("dialog", { name: "Filtrer les flux" });
    await feedFilters.getByLabel("Langue des titres").selectOption("fr");
    const axe = await analyzeAccessibility(page);
    expect(axe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath("flux-filtres.png") });
    await feedFilters.getByRole("button", { name: /^(Voir \d+ flux|Aucun résultat)/ }).click();
    await expect(chips.getByText("Français")).toBeVisible();
    await expect(feedCount).not.toHaveText(allFeeds ?? "");
    await chips.getByRole("button", { name: "Retirer le filtre : Français" }).click();
    await expect(feedCount).toHaveText(allFeeds ?? "");

    // Sources : une nature choisie en pilule, qui dit combien de sources elle donne
    await page.getByRole("tab", { name: "Sources de données" }).click();
    const sourceCount = page.getByRole("status").filter({ hasText: /sources? affichées? sur/ });
    await expect(sourceCount).toBeVisible();
    await page.getByRole("radio", { name: /^Jeu de données, \d+ résultats?$/ }).click();
    const sources = page.getByRole("table", { name: "Sources de données citées" });
    await expect(sources.getByRole("row").nth(1)).toContainText("Jeu de données");
    await page.screenshot({ path: testInfo.outputPath("sources-filtrees.png"), fullPage: true });
    expect(consoleProblems).toEqual([]);
  });
});
