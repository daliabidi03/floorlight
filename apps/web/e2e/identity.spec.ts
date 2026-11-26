import { expect, type Page, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import {
  ADMIN_ACCOUNT,
  E2E_PASSPHRASE,
  isAgainstRunningStack,
  linkFromMailpit,
  openAdminSession,
  patientStep,
  signIn,
  signInAsNewClient,
} from "./session";

async function expectNoAccessibilityViolation(page: Page) {
  const results = await analyzeAccessibility(page);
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

  test("inscription, confirmation par e-mail, connexion, profil, déconnexion", async ({
    page,
  }, testInfo) => {
    const email = `e2e-${String(Date.now())}@floorlight.test`;

    await page.goto("/register");
    await page.getByLabel("Pseudonyme").fill("Parcours e2e");
    await page.getByLabel("Adresse e-mail").fill(email);
    await page.getByLabel("Mot de passe", { exact: true }).fill(E2E_PASSPHRASE);
    await page.getByLabel("Confirmation du mot de passe").fill(E2E_PASSPHRASE);
    await page.getByRole("button", { name: "Créer mon compte" }).click();
    await expect(page.getByText("Vérifiez votre boîte aux lettres")).toBeVisible();

    await page.goto(await linkFromMailpit(page, email));
    await expect(page.getByText("Adresse confirmée")).toBeVisible();
    expect(page.url()).not.toContain("token=");

    await signIn(page, email, E2E_PASSPHRASE);
    await page.goto("/profile");
    await expect(page.getByText(email)).toBeVisible();
    // L'en-tête du profil (EXT-102) : rôle, type de compte, date d'inscription
    await expect(page.getByText(/Apprenant · client · inscrit le/)).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("profil.png"), fullPage: true });

    // Un client (trader) ne voit pas l'administration, et le serveur la lui refuse
    await expect(page.getByRole("link", { name: "Utilisateurs et rôles" })).toHaveCount(0);
    await page.goto("/admin/users");
    await expect(page.getByRole("heading", { level: 1, name: "Accès non autorisé" })).toBeVisible();

    await page.getByRole("button", { name: /Mon compte/ }).click();
    await page.getByRole("button", { name: "Se déconnecter" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Se connecter" })).toBeVisible();
    await page.goto("/profile");
    await expect(page.getByRole("heading", { level: 1, name: "Se connecter" })).toBeVisible();
  });

  test(
    "mot de passe oublié de bout en bout : lien unique, mêmes règles, autres sessions fermées, audité (EXT-96)",
    ADMIN_ACCOUNT,
    async ({ browser, page }) => {
      // Une session ouverte dans un premier navigateur
      const email = await signInAsNewClient(page, "oubli");

      // Dans un autre navigateur, la personne a oublié son mot de passe
      const otherContext = await browser.newContext();
      const other = await otherContext.newPage();
      await other.goto("/login");
      await other.getByRole("link", { name: "Mot de passe oublié ?" }).click();
      await expect(other).toHaveURL(/\/forgot-password$/);
      await other.getByLabel("Adresse e-mail").fill(email);
      await patientStep(
        other,
        "/api/v1/auth/password-reset/request",
        () => other.getByRole("button", { name: "Recevoir le lien" }).click(),
        other.getByText("Vérifiez votre boîte aux lettres"),
      );
      const link = await linkFromMailpit(other, email, /réinitialisation du mot de passe/);
      expect(link).toContain("/reset-password#token=");
      await other.goto(link);

      // Les règles de l'inscription : un mot de passe trop court est refusé
      await other.getByLabel("Nouveau mot de passe", { exact: true }).fill("court");
      await other.getByLabel("Confirmation du mot de passe").fill("court");
      await other.getByRole("button", { name: "Enregistrer le nouveau mot de passe" }).click();
      await expect(other.getByText(/12 caractères au moins/).first()).toBeVisible();
      await expect(other.getByText("Mot de passe modifié")).toHaveCount(0);

      const newPassphrase = "les taux baissent en automne";
      await other.getByLabel("Nouveau mot de passe", { exact: true }).fill(newPassphrase);
      await other.getByLabel("Confirmation du mot de passe").fill(newPassphrase);
      await patientStep(
        other,
        "/api/v1/auth/password-reset/confirm",
        () => other.getByRole("button", { name: "Enregistrer le nouveau mot de passe" }).click(),
        other.getByText("Mot de passe modifié"),
      );

      // Le lien ne sert qu'une fois
      await other.goto("about:blank");
      await other.goto(link);
      await other.getByLabel("Nouveau mot de passe", { exact: true }).fill(newPassphrase);
      await other.getByLabel("Confirmation du mot de passe").fill(newPassphrase);
      await other.getByRole("button", { name: "Enregistrer le nouveau mot de passe" }).click();
      await expect(other.getByText("Ce lien n'est plus valide")).toBeVisible();
      await otherContext.close();

      // La session du premier navigateur est fermée
      await page.reload();
      await expect(page.getByRole("heading", { level: 1, name: "Se connecter" })).toBeVisible();

      // L'ancien mot de passe ne marche plus, le nouveau oui
      await page.getByLabel("Adresse e-mail").fill(email);
      await page.getByLabel("Mot de passe", { exact: true }).fill(E2E_PASSPHRASE);
      await page.getByRole("button", { name: "Se connecter" }).click();
      await expect(page.getByRole("alert")).toBeVisible();
      await signIn(page, email, newPassphrase);

      // L'action est au journal d'audit
      await page.getByRole("button", { name: /Mon compte/ }).click();
      await page.getByRole("button", { name: "Se déconnecter" }).click();
      await signIn(page, "admin@floorlight.test");
      await page.goto("/admin/audit-log");
      await page.getByRole("searchbox", { name: "Rechercher" }).fill("Parcours oubli");
      await expect(
        page.getByRole("cell", { name: "Mot de passe réinitialisé" }).first(),
      ).toBeVisible();
    },
  );

  test(
    "l'administrateur gère les comptes et vérifie le journal d'audit",
    ADMIN_ACCOUNT,
    async ({ page }, testInfo) => {
      await signIn(page, "admin@floorlight.test");

      await page.goto("/admin/users");
      // Recherche en direct : l'adresse complète retrouve le compte malgré le chiffrement
      await page.getByLabel("Rechercher un compte").fill("trader@floorlight.test");
      const table = page.getByRole("table", { name: "Comptes utilisateurs" });
      await expect(table.getByText("Trader (démo)")).toBeVisible();
      await page.screenshot({ path: testInfo.outputPath("utilisateurs.png"), fullPage: true });

      await page.goto("/admin/audit-log");
      await page.getByRole("button", { name: "Vérifier l'intégrité" }).click();
      await expect(page.getByText("Journal intact")).toBeVisible();
      await page.screenshot({ path: testInfo.outputPath("journal-audit.png"), fullPage: true });
    },
  );
});
