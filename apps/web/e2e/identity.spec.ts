import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

import { isAgainstRunningStack, openAdminSession, signIn } from "./session";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const MAILPIT_URL = "http://localhost:8025";
const PASSPHRASE = "les cours montent au printemps";

async function expectNoAccessibilityViolation(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  expect(results.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
}

test.describe("écrans d'identité, accessibles (NFR-02)", () => {
  test.skip(isAgainstRunningStack, "Vérifié sur l'interface seule, avec des réponses simulées.");

  for (const path of ["/login", "/register", "/forgot-password", "/reset-password"]) {
    test(`${path} respecte WCAG 2.2 AA`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectNoAccessibilityViolation(page);
    });
  }

  test("les écrans du compte et de l'administration respectent WCAG 2.2 AA", async ({ page }) => {
    await openAdminSession(page);
    await page.route("**/api/v1/admin/users?**", (route) =>
      route.fulfill({ json: { items: [], page: 0, size: 20, totalCount: 0 } }),
    );
    await page.route("**/api/v1/admin/audit-logs?**", (route) =>
      route.fulfill({ json: { items: [], page: 0, size: 50, totalCount: 0 } }),
    );
    await page.route("**/api/v1/admin/audit-logs/actions", (route) =>
      route.fulfill({ json: [{ code: "LOGIN_SUCCEEDED", label: "Connexion réussie" }] }),
    );

    for (const [path, title] of [
      ["/profile", "Mon profil"],
      ["/admin/users", "Utilisateurs et rôles"],
      ["/admin/audit-log", "Journal d'audit"],
    ] as const) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
      await expectNoAccessibilityViolation(page);
    }
  });
});

test.describe("parcours réel sur la plateforme démarrée (task up, task seed)", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  /** Lien reçu par e-mail, lu dans Mailpit (les e-mails ne quittent jamais la machine). */
  async function linkFromMailpit(page: Page, email: string): Promise<string> {
    let link: string | undefined;
    await expect(async () => {
      const search = await page.request.get(`${MAILPIT_URL}/api/v1/search?query=to:${email}`);
      const { messages } = (await search.json()) as { messages: { ID: string }[] };
      const id = messages[0]?.ID;
      expect(id).toBeDefined();
      const message = await page.request.get(`${MAILPIT_URL}/api/v1/message/${String(id)}`);
      const { Text } = (await message.json()) as { Text: string };
      link = /https:\/\/\S+#token=[\w-]+/.exec(Text)?.[0];
      expect(link).toBeDefined();
    }).toPass({ timeout: 10_000 });
    return String(link);
  }

  test("inscription, confirmation par e-mail, connexion, profil, déconnexion", async ({
    page,
  }, testInfo) => {
    const email = `e2e-${String(Date.now())}@floorlight.test`;

    await page.goto("/register");
    await page.getByLabel("Pseudonyme").fill("Parcours e2e");
    await page.getByLabel("Adresse e-mail").fill(email);
    await page.getByLabel("Mot de passe", { exact: true }).fill(PASSPHRASE);
    await page.getByLabel("Confirmation du mot de passe").fill(PASSPHRASE);
    await page.getByRole("button", { name: "Créer mon compte" }).click();
    await expect(page.getByText("Vérifiez votre boîte aux lettres")).toBeVisible();

    await page.goto(await linkFromMailpit(page, email));
    await expect(page.getByText("Adresse confirmée")).toBeVisible();
    expect(page.url()).not.toContain("token=");

    await signIn(page, email, PASSPHRASE);
    await page.goto("/profile");
    await expect(page.getByText(email)).toBeVisible();
    await expect(page.getByText("Client", { exact: true })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("profil.png"), fullPage: true });

    // Un client (trader) ne voit pas l'administration, et le serveur la lui refuse
    await expect(page.getByRole("link", { name: "Utilisateurs & rôles" })).toHaveCount(0);
    await page.goto("/admin/users");
    await expect(page.getByText("Accès réservé")).toBeVisible();

    await page.getByRole("button", { name: /Mon compte/ }).click();
    await page.getByRole("button", { name: "Se déconnecter" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Connexion" })).toBeVisible();
    await page.goto("/profile");
    await expect(page.getByRole("heading", { level: 1, name: "Connexion" })).toBeVisible();
  });

  test("l'administrateur gère les comptes et vérifie le journal d'audit", async ({
    page,
  }, testInfo) => {
    await signIn(page, "admin@floorlight.test");

    await page.goto("/admin/users");
    await page.getByLabel("Rechercher").fill("trader@floorlight.test");
    await page.getByRole("button", { name: "Filtrer" }).click();
    const table = page.getByRole("table", { name: "Comptes utilisateurs" });
    await expect(table.getByText("Trader (démo)")).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("utilisateurs.png"), fullPage: true });

    await page.goto("/admin/audit-log");
    await page.getByRole("button", { name: "Vérifier l'intégrité" }).click();
    await expect(page.getByText("Journal intact")).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("journal-audit.png"), fullPage: true });
  });
});
