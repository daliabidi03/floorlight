import { type APIRequestContext, expect, type Page, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import {
  ADMIN_ACCOUNT,
  collectConsoleProblems,
  isAgainstRunningStack,
  signIn,
  signInAsNewClient,
} from "./session";

// Le fil des prix relit les réglages chaque seconde, puis publie son état (ADR-007 D11)
const MODE_SWITCH_TIMEOUT_MS = 10_000;
// Le parcours des modes en change cinq fois : chaque changement a son propre délai, ajouté aux
// 30 s par défaut (en CI, un changement prend de 3 à 5 s et le parcours dépassait les 30 s)
const MODE_SWITCHES = 5;
// Le worker livre les actions d'audit toutes les 2 secondes (ADR-007 D12)
const AUDIT_DELIVERY_TIMEOUT_MS = 20_000;
// Le journal se recharge toutes les 2,5 s : chaque rechargement coûte une dizaine de requêtes, et
// les parcours d'administration, en parallèle, partagent le quota du compte (20 requêtes/s)
const AUDIT_POLL_INTERVAL_MS = 2_500;

/** « Appliquer », puis « Confirmer » : rien n'est enregistré sans confirmation (ADR-022 D11). */
async function applyAndConfirm(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Appliquer" }).click();
  await page.getByRole("button", { name: "Confirmer" }).click();
}

/**
 * Tranches 3 et 6 de la Phase 3 sur la plateforme réelle : l'administrateur passe en Rejeu
 * historique, en Simulé, en Réel différé, puis rétablit le mode d'origine (Réel différé par défaut
 * depuis l'étape B, ADR-010) ; toute la plateforme suit dans la seconde, et chaque changement est
 * inscrit au journal d'audit chaîné de core-api (ADM-06, OBJ-03, SEC-07).
 */
/** Le jeton d'accès de la session ouverte dans cette page (cookie de renouvellement). */
async function accessTokenOf(page: Page): Promise<Record<string, string>> {
  const refreshed = await page.request.post("/api/v1/auth/refresh", {
    headers: { Accept: "application/json" },
  });
  const { accessToken } = (await refreshed.json()) as { accessToken: string };
  return { Authorization: `Bearer ${accessToken}` };
}

/** Change le mode du moteur par l'API de l'administrateur, comme l'écran des paramètres. */
async function setEngineMode(
  request: APIRequestContext,
  headers: Record<string, string>,
  mode: string,
): Promise<void> {
  const response = await request.get("/api/v1/market/engine-settings", { headers });
  const settings = (await response.json()) as { mode: string };
  const changed = await request.put("/api/v1/market/engine-settings", {
    headers,
    data: { ...settings, mode },
  });
  expect(changed.ok()).toBe(true);
}

/** Remet le moteur en Réel différé par l'API : l'écran peut être la cause de l'échec. */
async function restoreRealDelayed(page: Page): Promise<void> {
  const refreshed = await page.request.post("/api/v1/auth/refresh", {
    headers: { Accept: "application/json" },
  });
  const { accessToken } = (await refreshed.json()) as { accessToken: string };
  const headers = { Authorization: `Bearer ${accessToken}` };
  const response = await page.request.get("/api/v1/market/engine-settings", { headers });
  const settings = (await response.json()) as { mode: string };
  if (settings.mode !== "REAL_DELAYED") {
    await page.request.put("/api/v1/market/engine-settings", {
      headers,
      data: { ...settings, mode: "REAL_DELAYED" },
    });
  }
}

test.describe("paramètres de simulation sur la plateforme démarrée", ADMIN_ACCOUNT, () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");
  // Ces parcours changent le même moteur et lisent son journal : l'un après l'autre
  test.describe.configure({ mode: "serial" });

  // Un parcours interrompu ne laisse pas la plateforme en rejeu accéléré pour les suivants
  let wasRealDelayed = false;
  test.afterEach(async ({ page }, testInfo) => {
    if (wasRealDelayed && testInfo.status !== testInfo.expectedStatus) {
      await restoreRealDelayed(page);
    }
    wasRealDelayed = false;
  });

  test("l'écran des paramètres de simulation respecte WCAG 2.2 AA", async ({ page }) => {
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, "admin@floorlight.test");

    await page.goto("/admin/simulation-settings");
    await expect(
      page.getByRole("heading", { level: 1, name: "Paramètres de simulation" }),
    ).toBeVisible();
    // Chaque onglet, avec son contenu chargé (refonte 2, ADR-022 D11)
    const tabs: [string, RegExp][] = [
      ["Mode et rejeu", /^Appliquer$/],
      ["Modèles de prix", /^Régler Coca-Cola$/],
      ["Courbes des taux", /^Régler la courbe en USD$/],
      ["Exécution", /^Régler les coûts : Actions$/],
    ];
    for (const [tab, control] of tabs) {
      await page.getByRole("tab", { name: tab }).click();
      await expect(page.getByRole("button", { name: control })).toBeVisible();
      const axe = await analyzeAccessibility(page);
      expect(axe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
    }
    await page.getByRole("tab", { name: "Historique" }).click();
    // Sur une plateforme neuve (CI), personne n'a encore rien changé : l'état vide
    await expect(
      page
        .getByRole("table", { name: "Historique des modifications des paramètres" })
        .or(page.getByText("Aucune modification", { exact: true })),
    ).toBeVisible();
    const axe = await analyzeAccessibility(page);
    expect(axe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
    expect(consoleProblems).toEqual([]);
  });

  test("l'administrateur ouvre les trois seuils du filtre islamique, à valider (EXT-17)", async ({
    page,
  }) => {
    await signIn(page, "admin@floorlight.test");
    await page.goto("/admin/simulation-settings");

    await page.getByRole("tab", { name: "Conformité islamique" }).click();

    await expect(
      page.getByRole("heading", { name: "Filtre de conformité islamique" }),
    ).toBeVisible();
    await expect(page.getByText("Hypothèse à valider par l'encadrant")).toBeVisible();
    await expect(page.getByLabel(/Revenus non conformes/)).toHaveValue("0.05");
    await page.getByRole("button", { name: "Enregistrer les seuils" }).click();
    await expect(page.getByText("Seuils enregistrés")).toBeVisible();
  });

  test("l'administrateur rejoue l'historique, passe en Simulé puis en Réel différé", async ({
    page,
  }, testInfo) => {
    test.setTimeout(test.info().timeout + MODE_SWITCHES * MODE_SWITCH_TIMEOUT_MS);
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, "admin@floorlight.test");

    await page.goto("/admin/simulation-settings");
    await expect(page.getByRole("radio", { name: /Réel différé/ })).toBeEnabled();
    wasRealDelayed = await page.getByRole("radio", { name: /Réel différé/ }).isChecked();

    // Rejeu historique à la vitesse maximale, depuis la première date proposée
    await page.getByRole("radio", { name: /Rejeu historique/ }).check();
    await expect(page.getByLabel("Date de départ", { exact: true })).not.toHaveValue("");
    await page.getByLabel("Vitesse du rejeu", { exact: true }).fill("1000");
    await applyAndConfirm(page);

    const clock = page.getByRole("group", { name: "Horloge de séance" });
    await expect(clock.getByText("Rejeu")).toBeVisible({ timeout: MODE_SWITCH_TIMEOUT_MS });
    await expect(clock.getByLabel(/^Heure rejouée : /)).toBeVisible();
    await expect(clock.getByText("×1000")).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("rejeu.png"), fullPage: true });

    // Retour au mode Simulé : le badge suit, sans recharger la page
    await page.getByRole("radio", { name: /^Simulé/ }).check();
    await applyAndConfirm(page);
    await expect(clock.getByText("Simulé", { exact: true })).toBeVisible({
      timeout: MODE_SWITCH_TIMEOUT_MS,
    });
    await expect(clock.getByLabel(/^Heure rejouée : /)).toHaveCount(0);

    // Réel différé : cotations du fournisseur, ou fil interrompu s'il ne répond pas (ADR-053 D1).
    // La barre n'affiche une pastille que pour un autre mode ou un fil interrompu (EXT-245)
    await page.getByRole("radio", { name: /Réel différé/ }).check();
    await applyAndConfirm(page);
    await expect(clock.getByText("Simulé", { exact: true })).toHaveCount(0, {
      timeout: MODE_SWITCH_TIMEOUT_MS,
    });
    // Chaque fournisseur et sa santé : Yahoo Finance et la Banque centrale de Tunisie (ADR-010)
    const providers = page.getByRole("list", { name: "Fournisseurs des cotations réelles" });
    await expect(providers).toContainText("Yahoo Finance", { timeout: MODE_SWITCH_TIMEOUT_MS });
    await expect(providers).toContainText("Banque centrale de Tunisie");
    await page.screenshot({ path: testInfo.outputPath("reel-differe.png"), fullPage: true });

    // Chaque cotation dit d'où elle vient, avec quel délai ; jamais un prix simulé à la place
    // d'un vrai : au pire le dernier vrai cours (« fil interrompu »), ou l'attente du premier
    const quoteCard = page.getByRole("region", { name: "Cotation", exact: true });
    await page.goto("/markets/AIR");
    await expect(
      quoteCard.getByText(
        /^(Différé de 15 min par Yahoo Finance : cours du \d{2}\/\d{2}\/\d{4} \d{2}:\d{2}:\d{2}\.|Fil interrompu depuis le .+ : Yahoo Finance ne répond plus\..+|Prix simulé en attendant le premier vrai cours de la source : Yahoo Finance\.)$/,
      ),
    ).toBeVisible({ timeout: MODE_SWITCH_TIMEOUT_MS });
    await page.screenshot({ path: testInfo.outputPath("fiche-reel-differe.png"), fullPage: true });
    await page.goto("/markets/USDTND");
    await expect(
      quoteCard.getByText(
        /^(Cours officiel de la Banque centrale de Tunisie, journée du \d{2}\/\d{2}\/\d{4}.+|Fil interrompu depuis le .+ : La Banque centrale de Tunisie ne répond plus\..+|Prix simulé en attendant le premier vrai cours de la source : Banque centrale de Tunisie\.)$/,
      ),
    ).toBeVisible({ timeout: MODE_SWITCH_TIMEOUT_MS });
    await page.screenshot({ path: testInfo.outputPath("fiche-usdtnd-bct.png"), fullPage: true });
    await page.goto("/admin/simulation-settings");

    await page.getByRole("radio", { name: /^Simulé/ }).check();
    await applyAndConfirm(page);
    await expect(clock.getByText("Simulé", { exact: true })).toBeVisible({
      timeout: MODE_SWITCH_TIMEOUT_MS,
    });
    await expect(providers).toHaveCount(0);

    // Le mode d'origine est rétabli : les autres parcours trouvent la plateforme comme avant
    if (wasRealDelayed) {
      await page.getByRole("radio", { name: /Réel différé/ }).check();
      await applyAndConfirm(page);
      await expect(clock.getByText("Simulé", { exact: true })).toHaveCount(0, {
        timeout: MODE_SWITCH_TIMEOUT_MS,
      });
    }
    expect(consoleProblems).toEqual([]);
  });

  test("chaque changement de mode est inscrit au journal d'audit chaîné", async ({
    page,
  }, testInfo) => {
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, "admin@floorlight.test");

    // Les quatre changements du parcours précédent sont dans le journal d'audit chaîné (livrés par
    // market-engine). On ne recharge qu'une page entièrement chargée : interrompre le
    // renouvellement de la session ferait présenter deux fois le même jeton, ce que la rotation
    // stricte refuse (ADR-005 §1).
    const auditHeading = page.getByRole("heading", { level: 1, name: "Journal d'audit" });
    const auditTable = page.getByRole("table").first();
    await page.goto("/admin/audit-log");
    await expect
      .poll(
        async () => {
          await expect(auditHeading).toBeVisible();
          // Cherché : les parcours en parallèle écrivent d'autres lignes, qui repoussaient celles-ci
          // hors de la première page
          await page.getByLabel("Rechercher", { exact: true }).fill("Paramètres de simulation");
          await auditTable.getByText("Paramètres de simulation modifiés").first().waitFor();
          const count = await auditTable.getByText("Paramètres de simulation modifiés").count();
          if (count < 4) {
            await page.reload();
          }
          return count;
        },
        { timeout: AUDIT_DELIVERY_TIMEOUT_MS, intervals: [AUDIT_POLL_INTERVAL_MS] },
      )
      .toBeGreaterThanOrEqual(4);
    await page.screenshot({ path: testInfo.outputPath("journal-audit.png"), fullPage: true });
    expect(consoleProblems).toEqual([]);
  });

  test("l'administrateur règle la volatilité de Coca-Cola puis la rétablit, audité", async ({
    page,
  }, testInfo) => {
    // L'attente de la livraison de l'audit s'ajoute aux 30 s par défaut des autres étapes
    test.setTimeout(test.info().timeout + AUDIT_DELIVERY_TIMEOUT_MS);
    const consoleProblems = collectConsoleProblems(page);
    await signIn(page, "admin@floorlight.test");
    await page.goto("/admin/simulation-settings?onglet=modeles");
    const table = page.getByRole("table", { name: "Paramètres des modèles de prix : Actions" });
    await expect(page.getByText("Modèle : Merton (avec sauts)")).toBeVisible();

    async function setVolatility(value: string): Promise<void> {
      await table.getByRole("button", { name: "Régler Coca-Cola" }).click();
      const dialog = page.getByRole("dialog", { name: "Coca-Cola (KO)" });
      await dialog.getByLabel("Volatilité annuelle (%)").fill(value);
      await dialog.getByRole("button", { name: "Appliquer" }).click();
      await expect(dialog.getByRole("list", { name: "Changements à confirmer" })).toContainText(
        "Volatilité annuelle",
      );
      await dialog.getByRole("button", { name: "Confirmer" }).click();
      await expect(dialog).toBeHidden();
    }

    await table.getByRole("button", { name: "Régler Coca-Cola" }).click();
    const dialog = page.getByRole("dialog", { name: "Coca-Cola (KO)" });
    const original = await dialog.getByLabel("Volatilité annuelle (%)").inputValue();
    const axe = await analyzeAccessibility(page);
    expect(axe.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath("parametres-modele.png") });
    await dialog.getByRole("button", { name: "Annuler" }).click();

    const changed = original === "21" ? "22" : "21";
    await setVolatility(changed);
    const cocaCola = table.getByRole("row", { name: /Coca-Cola/ });
    await expect(cocaCola).toContainText(`${changed},00 %`);
    await setVolatility(original);
    await expect(cocaCola).not.toContainText(`${changed},00 %`);

    // Les deux réglages sont dans l'historique, lu dans le journal d'audit chaîné (livrés par
    // market-engine toutes les 2 secondes) ; on ne recharge qu'une page entièrement chargée
    const history = page.getByRole("table", {
      name: "Historique des modifications des paramètres",
    });
    await page.goto("/admin/simulation-settings?onglet=historique");
    await expect
      .poll(
        async () => {
          await history.waitFor();
          const count = await history
            .getByRole("row")
            .filter({ hasText: "Modèle de prix : KO" })
            .filter({ hasText: "Volatilité annuelle" })
            .count();
          if (count < 2) {
            await page.reload();
          }
          return count;
        },
        { timeout: AUDIT_DELIVERY_TIMEOUT_MS, intervals: [AUDIT_POLL_INTERVAL_MS] },
      )
      .toBeGreaterThanOrEqual(2);
    // Seuls les réglages changés : ni le service émetteur ni son horodatage (ajoutés par core-api)
    await expect(history).not.toContainText("occurredAt");
    await expect(history).not.toContainText("service :");

    expect(consoleProblems).toEqual([]);
  });

  test("un changement de mode suspend les ordres en attente au lieu de les exécuter (ADR-107, AUD-01)", async ({
    page,
    browser,
  }, testInfo) => {
    test.setTimeout(test.info().timeout + 4 * MODE_SWITCH_TIMEOUT_MS);
    // Un client de parcours, jamais un compte de démonstration : c'est lui qui trade
    const clientContext = await browser.newContext({
      baseURL: testInfo.project.use.baseURL,
      ignoreHTTPSErrors: true,
    });
    const client = await clientContext.newPage();
    const consoleProblems = collectConsoleProblems(client);
    await signInAsNewClient(client, "provenance");
    const clientHeaders = await accessTokenOf(client);
    const opened = await client.request.post("/api/v1/portfolios", {
      headers: clientHeaders,
      data: { name: "Provenance", referenceCurrency: "USD", initialCapital: "10000" },
    });
    const portfolioId = ((await opened.json()) as { id: string }).id;
    async function placeOrder(data: Record<string, string>): Promise<{ id: string }> {
      const placed = await client.request.post("/api/v1/orders", {
        headers: { ...clientHeaders, "Idempotency-Key": crypto.randomUUID() },
        data: { portfolioId, symbol: "AAPL", quantity: "1", timeInForce: "GTC", ...data },
      });
      expect(placed.status()).toBe(201);
      return (await placed.json()) as { id: string };
    }
    async function orderOf(id: string): Promise<{ status: string; statusReason: string | null }> {
      const read = await client.request.get(`/api/v1/orders/${id}`, { headers: clientHeaders });
      return (await read.json()) as { status: string; statusReason: string | null };
    }

    // En Réel différé : un achat au marché, et un achat limité à 90 % du cours, qui attend
    await placeOrder({ side: "BUY", orderType: "MARKET" });
    const quote = await client.request.get("/api/v1/quotes/AAPL", { headers: clientHeaders });
    const realPrice = Number(((await quote.json()) as { price: string }).price);
    const limit = await placeOrder({
      side: "BUY",
      orderType: "LIMIT",
      limitPrice: (Math.round(realPrice * 90) / 100).toFixed(2),
    });

    // Le moteur passe en Simulé : l'ordre limité est suspendu, jamais exécuté au prix simulé
    await signIn(page, "admin@floorlight.test");
    const adminHeaders = await accessTokenOf(page);
    wasRealDelayed = true;
    await setEngineMode(page.request, adminHeaders, "SIMULATED");
    await expect
      .poll(async () => (await orderOf(limit.id)).statusReason, {
        timeout: 2 * MODE_SWITCH_TIMEOUT_MS,
      })
      .toBe("MARKET_MODE_CHANGED");
    expect((await orderOf(limit.id)).status).toBe("PENDING");

    // Un achat au marché passé pendant la simulation s'exécute au prix simulé, et le dit
    const simulated = await placeOrder({ side: "BUY", orderType: "MARKET" });
    await expect
      .poll(async () => (await orderOf(simulated.id)).status, { timeout: MODE_SWITCH_TIMEOUT_MS })
      .toBe("FILLED");
    await setEngineMode(page.request, adminHeaders, "REAL_DELAYED");
    wasRealDelayed = false;

    // Le portefeuille dit « provenance mixte » ; l'historique, la source de chaque prix
    const portfolio = await client.request.get(`/api/v1/portfolios/${portfolioId}`, {
      headers: clientHeaders,
    });
    const provenance = (
      (await portfolio.json()) as {
        executionProvenance: { modes: string[]; isMixed: boolean };
      }
    ).executionProvenance;
    expect(provenance).toMatchObject({ modes: ["REAL_DELAYED", "SIMULATED"], isMixed: true });
    await client.goto(`/portfolios/${portfolioId}`);
    await expect(
      client.getByText(/^Provenance mixte : des exécutions en Réel différé et Simulé\./),
    ).toBeVisible();
    await client.goto(`/transactions?portfolio=${portfolioId}`);
    const table = client.getByRole("table", { name: "Historique des transactions" });
    // La provenance de chaque prix est une colonne à la demande (EXT-244)
    await client.getByRole("button", { name: /^Colonnes/ }).click();
    await client.getByRole("checkbox", { name: "Source du prix" }).check();
    await client.keyboard.press("Escape");
    await expect(table.getByRole("columnheader", { name: "Source du prix" })).toBeVisible();
    await expect(table.getByText("Simulé", { exact: true })).toBeVisible();
    await expect(table.getByText("Réel différé", { exact: true })).toBeVisible();
    await client.screenshot({
      path: testInfo.outputPath("historique-provenance.png"),
      fullPage: true,
    });

    // Le propriétaire a été prévenu de la suspension
    await client.goto("/notifications");
    await expect(
      client.getByText("Achat de 1 AAPL suspendu", { exact: true }).first(),
    ).toBeVisible();
    await expect(
      client
        .getByText(
          /^Ordre passé en Réel différé : il est suspendu tant que le moteur est en Simulé/,
        )
        .first(),
    ).toBeVisible();
    expect(consoleProblems).toEqual([]);
    await clientContext.close();
  });
});
