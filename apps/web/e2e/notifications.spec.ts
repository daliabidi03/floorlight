import { expect, type Page, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import { marketOrder } from "./orders";
import {
  collectConsoleProblems,
  isAgainstRunningStack,
  signIn,
  signInAsNewClient,
} from "./session";

const NOTHING_UNREAD = "Notifications : aucune non lue";

/** Un nouveau client et son premier portefeuille en dollars, prêt à passer un ordre. */
async function clientWithPortfolio(page: Page, prefix: string): Promise<void> {
  await signInAsNewClient(page, prefix);
  await page.goto("/portfolios");
  await page.getByRole("button", { name: "Ouvrir mon premier portefeuille" }).click();
  const opening = page.getByRole("dialog", { name: "Ouvrir un portefeuille" });
  await opening.getByLabel("Nom").fill("Notifications");
  await opening.getByLabel("Devise de référence", { exact: true }).selectOption("USD");
  await opening.getByRole("button", { name: "Ouvrir" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Notifications" })).toBeVisible();
}

async function openBell(page: Page) {
  await page.getByRole("button", { name: /^Notifications :/ }).click();
  return page.getByRole("dialog", { name: "Notifications" });
}

/**
 * Les notifications sur la plateforme réelle (EXT-53 à EXT-55, ADR-052) : un fait validé arrive dans
 * la cloche en temps réel, selon les préférences ; l'administrateur annonce à un rôle.
 */
test.describe("notifications (plateforme réelle)", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test("un ordre exécuté arrive dans la cloche en temps réel, puis se marque comme lu", async ({
    page,
  }) => {
    const problems = collectConsoleProblems(page);
    await clientWithPortfolio(page, "cloche");
    await expect(page.getByRole("button", { name: NOTHING_UNREAD })).toBeVisible();

    expect(await marketOrder(page, "Acheter", "KO", "2")).toMatch(/Ordre exécuté/);

    // Sans recharger : la notification est poussée par WebSocket après la validation de l'ordre
    await expect(page.getByRole("button", { name: "Notifications : 1 non lue" })).toBeVisible({
      timeout: 15_000,
    });
    const panel = await openBell(page);
    // Une ligne : module, qui, quoi avec l'objet et le chiffre clé, quand (EXT-101)
    await expect(
      panel.getByRole("link", { name: /^Trader · Vous · Achat de 2 KO exécuté à [\d\s,]+ USD · / }),
    ).toBeVisible();
    expect((await analyzeAccessibility(page)).violations).toEqual([]);
    await panel.getByRole("button", { name: "Marquer tout lu" }).click();
    // Le panneau est modal (EXT-100) : la cloche se relit une fois le panneau fermé
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: NOTHING_UNREAD })).toBeVisible();

    await page.goto("/notifications");
    await expect(
      page.getByRole("heading", { level: 1, name: "Toutes les notifications" }),
    ).toBeVisible();
    await expect(page.getByText(/^Achat de 2 KO exécuté à [\d\s,]+ USD$/)).toBeVisible();
    expect((await analyzeAccessibility(page)).violations).toEqual([]);
    expect(problems).toEqual([]);
  });

  test("un type désactivé ne crée plus rien, côté serveur", async ({ page }) => {
    await clientWithPortfolio(page, "silence");
    await page.goto("/profile");
    const saved = page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/v1/me/notification-preferences") &&
        response.request().method() === "PUT",
    );
    await page.getByLabel("Ordre exécuté", { exact: true }).selectOption("OFF");
    expect((await saved).status()).toBe(200);

    expect(await marketOrder(page, "Acheter", "KO", "1")).toMatch(/Ordre exécuté/);

    // L'ordre est validé ; on laisse au serveur le temps qu'il aurait pris pour notifier
    await page.waitForTimeout(3_000);
    await page.goto("/notifications");
    await page.getByLabel("Type").selectOption("ORDER_EXECUTED");
    await expect(page.getByText("Rien avec ces filtres")).toBeVisible();
  });

  test("l'administrateur annonce aux traders ; un trader la reçoit", async ({ browser, page }) => {
    const title = `Parcours annonce ${String(Date.now())}`;
    await signInAsNewClient(page, "annonce");

    const adminContext = await browser.newContext();
    const admin = await adminContext.newPage();
    const adminProblems = collectConsoleProblems(admin);
    await signIn(admin, "admin@floorlight.test");
    await admin.goto("/admin/announcements");
    await expect(
      admin.getByRole("heading", { level: 1, name: "Annonces de la plateforme" }),
    ).toBeVisible();
    await admin.getByLabel("Destinataires").selectOption("TRADER");
    await admin.getByLabel("Titre").fill(title);
    await admin.getByLabel(/^Texte/).fill("Une annonce de parcours réel.");
    await admin.getByRole("button", { name: "Envoyer l'annonce" }).click();
    await expect(admin.getByText(/^Elle arrive chez \d/)).toBeVisible();
    await expect(admin.getByRole("list", { name: "Annonces envoyées" })).toContainText(title);
    expect((await analyzeAccessibility(admin)).violations).toEqual([]);
    expect(adminProblems).toEqual([]);
    await adminContext.close();

    const panel = await openBell(page);
    await expect(panel.getByRole("link", { name: title })).toBeVisible({ timeout: 15_000 });
  });

  test("une alerte de prix se crée sur la fiche, puis se retire", async ({ page }) => {
    const problems = collectConsoleProblems(page);
    await signInAsNewClient(page, "alerte");
    await page.goto("/markets/KO");
    const card = page.getByRole("region", { name: "Alerte de prix" });
    await card.getByLabel("Seuil de prix").selectOption("ABOVE");
    // Un seuil très haut : l'alerte attend (un seuil déjà franchi est refusé)
    await card.getByRole("textbox", { name: /^Seuil \(/ }).fill("99999");
    await card.getByRole("button", { name: "Créer l'alerte" }).click();
    const alerts = card.getByRole("list", { name: "Alertes de prix sur KO" });
    await expect(alerts).toContainText("Au-dessus de");
    expect((await analyzeAccessibility(page)).violations).toEqual([]);

    await alerts.getByRole("button", { name: "Retirer" }).click();
    await expect(card.getByText("Aucune alerte sur KO.")).toBeVisible();
    expect(problems).toEqual([]);
  });
});
