import { expect, type Locator, type Page, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import {
  collectConsoleProblems,
  E2E_PASSPHRASE,
  isAgainstRunningStack,
  linkFromMailpit,
  patientStep,
  signIn,
  signInAsNewClient,
  subjectsFromMailpit,
} from "./session";

const PROVIDER_BUTTON = "Continuer avec Fournisseur de test";

interface ProviderIdentity {
  email: string;
  name: string;
  isVerified: boolean;
}

const PROVIDER_PAGE = "Fournisseur OIDC de test";

/**
 * Le fournisseur de test n'est jamais montré au public (EXT-94) : les parcours le voient avec la clé
 * des tests, lue dans `.env` (OIDC_TEST_CLIENT_SECRET), envoyée dans cet en-tête.
 */
const TEST_PROVIDER_HEADERS = {
  "X-Floorlight-Test-Provider": process.env.OIDC_TEST_CLIENT_SECRET ?? "",
};

/**
 * Chez le faux fournisseur (ADR-051 D5) : l'identité que l'on veut, adresse vérifiée ou non. Le
 * retour suit le quota strict des connexions (ADR-051 D8) : refusé, il est recommencé plus tard.
 */
async function answerAtProvider(page: Page, identity: ProviderIdentity): Promise<void> {
  const providerPage = page.url();
  await patientStep(
    page,
    "/callback",
    async () => {
      if (page.url() !== providerPage) {
        await page.goto(providerPage);
      }
      await page.getByLabel("Adresse e-mail").fill(identity.email);
      await page.getByLabel("Nom affiché").fill(identity.name);
      await page.getByLabel("Adresse vérifiée par le fournisseur").setChecked(identity.isVerified);
      await page.getByRole("button", { name: "Se connecter" }).click();
    },
    page.getByRole("heading", { level: 1 }).first(),
  );
}

/** Départ chez le fournisseur depuis un bouton de Floorlight (quota strict, ADR-051 D8). */
async function leaveFor(page: Page, button: Locator, startPath: string): Promise<void> {
  await patientStep(
    page,
    startPath,
    () => button.click(),
    page.getByRole("heading", { name: PROVIDER_PAGE }),
  );
}

/** Connexion depuis la page de connexion, par le fournisseur de test. */
async function signInWithProvider(page: Page, identity: ProviderIdentity): Promise<void> {
  await page.goto("/login");
  await leaveFor(page, page.getByRole("button", { name: PROVIDER_BUTTON }), "/oidc/test/start");
  await answerAtProvider(page, identity);
}

/** Le lien reçu par e-mail s'ouvre dans la page (le jeton est dans le fragment). */
async function openEmailLink(page: Page, email: string, path: string): Promise<void> {
  const link = await linkFromMailpit(page, email);
  expect(link).toContain(`${path}#token=`);
  await page.goto("about:blank");
  await page.goto(link);
}

async function expectSignedInAs(page: Page, displayName: string): Promise<void> {
  await expect(page.getByRole("navigation", { name: "Navigation principale" })).toBeVisible();
  await expect(page.getByRole("button", { name: `Mon compte : ${displayName}` })).toBeVisible();
}

/**
 * La connexion avec un fournisseur sur la plateforme réelle (EXT-50 à EXT-52), avec le faux
 * fournisseur OIDC de Docker et Mailpit : jamais de liaison sur une adresse non vérifiée sans le
 * lien reçu par e-mail.
 */
test.describe("connexion avec un fournisseur (plateforme réelle)", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test.beforeEach(async ({ context }) => {
    await context.setExtraHTTPHeaders(TEST_PROVIDER_HEADERS);
  });

  test("le public voit Google, Microsoft, Facebook et X, jamais le fournisseur de test (EXT-94, EXT-95)", async ({
    browser,
  }) => {
    const publicContext = await browser.newContext();
    const visitor = await publicContext.newPage();
    await visitor.goto("/login");

    for (const name of ["Google", "Microsoft", "Facebook", "X"]) {
      await expect(visitor.getByRole("button", { name: `Continuer avec ${name}` })).toBeVisible();
    }
    await expect(visitor.getByRole("button", { name: PROVIDER_BUTTON })).toHaveCount(0);
    const refused = await visitor.request.post("/api/v1/auth/oidc/test/start");
    expect(refused.status()).toBe(404);
    await publicContext.close();
  });

  test("un visiteur ouvre un compte Trader avec le fournisseur, sans mot de passe", async ({
    page,
  }) => {
    const problems = collectConsoleProblems(page);
    const stamp = String(Date.now());
    await page.goto("/login");
    expect((await analyzeAccessibility(page)).violations).toEqual([]);

    await signInWithProvider(page, {
      email: `social-${stamp}@floorlight.test`,
      name: `Parcours social ${stamp}`,
      isVerified: true,
    });

    await expectSignedInAs(page, `Parcours social ${stamp}`);
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.getByRole("button", { name: /Mon compte/ }).click();
    await expect(page.getByRole("dialog")).toContainText("Apprenant · client");
    expect(problems).toEqual([]);
  });

  test("un compte existant n'est relié, sur une adresse non vérifiée, qu'après le lien reçu", async ({
    browser,
    page,
  }) => {
    const email = await signInAsNewClient(page, "relie");

    const visitorContext = await browser.newContext({ extraHTTPHeaders: TEST_PROVIDER_HEADERS });
    const visitor = await visitorContext.newPage();
    const problems = collectConsoleProblems(visitor);
    const identity = { email, name: "Joueur de test", isVerified: false };
    await signInWithProvider(visitor, identity);

    await expect(visitor.getByText("Confirmez la liaison par e-mail")).toBeVisible();
    await expect(visitor.getByRole("navigation", { name: "Navigation principale" })).toHaveCount(0);
    expect((await analyzeAccessibility(visitor)).violations).toEqual([]);

    await openEmailLink(visitor, email, "/link-account");
    await expect(visitor.getByText("Compte relié")).toBeVisible();

    await signInWithProvider(visitor, identity);
    await expectSignedInAs(visitor, "Parcours relie");
    expect(problems).toEqual([]);
    await visitorContext.close();
  });

  test("depuis le profil, un client relie le fournisseur, puis le délie", async ({ page }) => {
    const problems = collectConsoleProblems(page);
    const email = await signInAsNewClient(page, "profil");
    await page.goto("/profile");
    const card = page.getByRole("region", { name: "Comptes reliés" });
    await leaveFor(
      page,
      card.getByRole("button", { name: "Relier Fournisseur de test" }),
      "/external-identities/test/start",
    );
    await answerAtProvider(page, {
      email: `autre-${String(Date.now())}@floorlight.test`,
      name: "Joueur de test",
      isVerified: true,
    });

    // Depuis le profil, la liaison est toujours confirmée à l'adresse du compte (ADR-051 D2)
    await expect(page.getByText("Confirmez la liaison par e-mail")).toBeVisible();
    await openEmailLink(page, email, "/link-account");
    await expect(page.getByText("Compte relié")).toBeVisible();
    await page.getByRole("link", { name: "Revenir à mon profil" }).click();
    await expect(card).toContainText(/Relié le/);
    expect((await analyzeAccessibility(page)).violations).toEqual([]);

    await card.getByRole("button", { name: "Délier Fournisseur de test" }).click();
    await expect(card.getByRole("button", { name: "Relier Fournisseur de test" })).toBeVisible();
    expect(problems).toEqual([]);
  });

  test("un client change d'adresse : elle ne change qu'après le lien reçu à la nouvelle", async ({
    browser,
    page,
  }) => {
    const problems = collectConsoleProblems(page);
    const email = await signInAsNewClient(page, "adresse");
    const newEmail = `nouvelle-${String(Date.now())}@floorlight.test`;
    await page.goto("/profile");
    const card = page.getByRole("region", { name: "Adresse e-mail" });
    await card.getByLabel("Nouvelle adresse e-mail").fill(newEmail);
    await card.getByLabel("Mot de passe", { exact: true }).fill(E2E_PASSPHRASE);
    await card.getByRole("button", { name: "Changer d'adresse" }).click();
    await expect(
      card.getByText(`Ouvrez le lien reçu à ${newEmail}`, { exact: false }),
    ).toBeVisible();

    // L'ancienne adresse est prévenue (EXT-52)
    await expect
      .poll(() => subjectsFromMailpit(page, email))
      .toContain("Floorlight — changement d'adresse demandé");

    await openEmailLink(page, newEmail, "/confirm-email-change");
    await expect(page.getByText("Adresse modifiée")).toBeVisible();

    // Sur un autre navigateur, la nouvelle adresse ouvre le compte
    const otherContext = await browser.newContext({ extraHTTPHeaders: TEST_PROVIDER_HEADERS });
    const other = await otherContext.newPage();
    await signIn(other, newEmail, E2E_PASSPHRASE);
    await expectSignedInAs(other, "Parcours adresse");
    await otherContext.close();
    expect(problems).toEqual([]);
  });
});
