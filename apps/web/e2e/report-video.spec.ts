import { copyFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { expect, type Page, test } from "@playwright/test";

import { BACKTEST_PARAMETERS, openBacktestSection } from "./backtest-form";
import { E2E_PASSPHRASE, isAgainstRunningStack, linkFromMailpit, signIn } from "./session";
/**
 * Vidéo de démonstration du rapport (docs/rapport/demo.webm, 2 à 3 minutes) : le parcours
 * principal d'un client, de la page d'accueil au backtest, sur la plateforme démarrée.
 * À la demande : `REPORT_VIDEO=1 task test:e2e:stack -- e2e/report-video.spec.ts`.
 */
const TARGET = fileURLToPath(new URL("../../../docs/rapport/demo.webm", import.meta.url));
/** Le temps de lire un écran avant de passer au suivant. */
const READ_MS = 8_000;
const TYPE_DELAY_MS = 90;
const ORDER_TIMEOUT_MS = 30_000;
const BACKTEST_TIMEOUT_MS = 90_000;

async function pause(page: Page, ms = READ_MS) {
  await page.waitForTimeout(ms);
}

/** Descend doucement dans la page, comme un visiteur qui la découvre. */
async function scrollDown(page: Page, steps: number) {
  for (let step = 0; step < steps; step++) {
    await page.mouse.wheel(0, 420);
    await page.waitForTimeout(1_600);
  }
}

// La vidéo impose un processus de test à part : réglée au niveau du fichier
test.use({
  viewport: { width: 1280, height: 720 },
  video: { mode: "on", size: { width: 1280, height: 720 } },
});

test.describe("vidéo de démonstration", () => {
  test.skip(
    !isAgainstRunningStack || process.env.REPORT_VIDEO === undefined,
    "À la demande : REPORT_VIDEO=1 sur la plateforme démarrée.",
  );
  test("de l'accueil au backtest", async ({ page }) => {
    test.setTimeout(300_000);
    // 1. La page d'accueil : un portail de marché, de vrais chiffres
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await pause(page);
    await scrollDown(page, 8);
    await page.evaluate(() => {
      window.scrollTo({ top: 0 });
    });

    // 2. L'inscription, puis la confirmation de l'adresse par e-mail
    const email = `demo-${String(Date.now())}@floorlight.test`;
    await page.goto("/register");
    await page.getByLabel("Pseudonyme").pressSequentially("Démo", { delay: TYPE_DELAY_MS });
    await page.getByLabel("Adresse e-mail").pressSequentially(email, { delay: TYPE_DELAY_MS });
    await page.getByLabel("Mot de passe", { exact: true }).fill(E2E_PASSPHRASE);
    await page.getByLabel("Confirmation du mot de passe").fill(E2E_PASSPHRASE);
    await pause(page, 1_000);
    await page.getByRole("button", { name: "Créer mon compte" }).click();
    await expect(page.getByText("Vérifiez votre boîte aux lettres")).toBeVisible();
    await pause(page);
    const link = await linkFromMailpit(page, email);
    await page.goto(link);
    await expect(page.getByText("Adresse confirmée")).toBeVisible();
    await pause(page, 1_500);
    await signIn(page, email, E2E_PASSPHRASE);

    // 3. Le tableau de bord, puis un premier portefeuille d'argent virtuel
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await pause(page);
    await page.goto("/portfolios");
    await page.getByRole("button", { name: "Ouvrir mon premier portefeuille" }).click();
    const opening = page.getByRole("dialog", { name: "Ouvrir un portefeuille" });
    await opening.getByLabel("Nom").pressSequentially("Mon portefeuille", { delay: TYPE_DELAY_MS });
    await opening.getByLabel("Devise de référence", { exact: true }).selectOption("USD");
    await opening.getByRole("button", { name: "Ouvrir" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Mon portefeuille" })).toBeVisible();
    await pause(page);
    const portfolioPath = new URL(page.url()).pathname;

    // 4. Les marchés : filtres, puis la fiche d'un instrument
    await page.goto("/markets");
    await expect(page.getByRole("heading", { level: 1, name: "Les marchés" })).toBeVisible();
    await pause(page, 1_500);
    await page
      .getByRole("radiogroup", { name: "Classe d'actif" })
      .getByRole("radio", { name: /^Actions/ })
      .click();
    await pause(page);
    await page.goto("/markets/KO");
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await pause(page);
    await scrollDown(page, 3);

    // 5. Un ordre : coût estimé et feu de risque avant l'envoi
    await page.goto("/trade?symbol=KO");
    await page.getByLabel("Quantité", { exact: true }).pressSequentially("20", { delay: 120 });
    await expect(page.getByText(/Feu (vert|orange|rouge)/).first()).toBeVisible();
    await page.getByRole("region", { name: "Feu de risque" }).scrollIntoViewIfNeeded();
    await pause(page, 3_000);
    await page.getByRole("button", { name: "Acheter 20 KO" }).click();
    await expect(
      page
        .getByRole("status")
        .filter({ hasText: /Ordre exécuté|Ordre en attente/ })
        .last(),
    ).toBeVisible({ timeout: ORDER_TIMEOUT_MS });
    await pause(page);

    // 6. Le portefeuille : la position, sa valeur, son risque
    await page.goto(portfolioPath);
    await expect(page.getByRole("table", { name: "Positions ouvertes" })).toBeVisible();
    await pause(page);
    await scrollDown(page, 4);

    // 7. Le laboratoire : quatre stratégies comparées sur l'historique
    await page.goto("/strategies");
    await openBacktestSection(page, BACKTEST_PARAMETERS);
    await expect(page.getByLabel("Début")).not.toHaveValue("");
    await pause(page, 1_500);
    await page.getByRole("button", { name: "Lancer le backtest" }).click();
    await expect(page).toHaveURL(/\?backtest=/, { timeout: BACKTEST_TIMEOUT_MS });
    await expect(page.getByRole("table", { name: "Mesures de chaque stratégie" })).toBeVisible();
    await pause(page, 3_000);
    await scrollDown(page, 3);
    await pause(page);

    await page.close();
    const video = page.video();
    if (video !== null) {
      await mkdir(fileURLToPath(new URL("../../../docs/rapport/", import.meta.url)), {
        recursive: true,
      });
      await copyFile(await video.path(), TARGET);
    }
  });
});
