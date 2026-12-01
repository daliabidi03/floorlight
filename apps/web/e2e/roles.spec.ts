import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { expect, type Page, test } from "@playwright/test";

import { ADMIN_ACCOUNT, collectConsoleProblems, isAgainstRunningStack, signIn } from "./session";

/**
 * Chaque compte de démonstration, son menu, ni plus ni moins (EXT-130, ADR-086, ADR-087) : la liste
 * exacte des entrées de la barre latérale, chaque adresse interdite qui mène à « Accès non
 * autorisé », les blocs de son tableau de bord, et une capture en bureau et en téléphone
 * (docs/rapport/captures/roles/). Sur la plateforme réelle seulement : les vraies permissions de la
 * base décident. Aucune question à Dali (quota du fournisseur).
 */

const CAPTURES = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "..",
  "docs",
  "rapport",
  "captures",
  "roles",
);
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

interface RoleJourney {
  role: string;
  email: string;
  menu: string[];
  forbidden: string[];
  /** Le titre d'un bloc propre à ce rôle. */
  block: string;
  /** Un bloc d'un autre rôle, qui ne doit pas apparaître. */
  absent: string;
  /** Un bloc propre à ce rôle dans la vue détaillée (`?vue=detail`, EXT-243, ADR-110 B1). */
  detailBlock?: string;
  /**
   * L'espace replié du rôle au Command Center, ouvert avant de chercher son bloc : il se lit à
   * l'ouverture, pour que le tableau de bord garde 8 requêtes au plus (EXT-243, ADR-110 B8).
   */
  space?: string;
}

const ADMIN_MENU = [
  "Tableau de bord",
  "Marchés",
  "Trader",
  "Portefeuilles",
  "Historique",
  "Stratégies",
  "Agent IA",
  "Mes analyses",
  "Structuration",
  "Académie",
  "Salle des jeux",
  "Arène",
  "Suivi des apprenants",
  "Stress testing",
  "Stress tests publiés",
  "Scénarios et seuils",
  "Actuariat",
  "Utilisateurs et rôles",
  "Données de marché",
  "Contenus pédagogiques",
  "Données IA",
  "Modèles IA",
  "Scénarios de marché",
  "Paramètres de simulation",
  "Suivi des joueurs",
  "Annonces",
  "Résultats",
  "Statistiques",
  "Supervision",
  "Journal d'audit",
];

const JOURNEYS: RoleJourney[] = [
  {
    role: "apprenant",
    email: "trader@floorlight.test",
    menu: [
      "Tableau de bord",
      "Marchés",
      "Trader",
      "Portefeuilles",
      "Historique",
      "Stratégies",
      "Agent IA",
      "Mes analyses",
      "Structuration",
      "Académie",
      "Salle des jeux",
      "Arène",
      "Stress tests publiés",
    ],
    forbidden: [
      "/stress-testing",
      "/actuarial",
      "/academy/learners",
      "/admin/users",
      "/admin/role-preview",
    ],
    // Le Command Center (EXT-243) : sa prochaine étape ; « Où en suis-je ? » est dans la vue détaillée
    block: "Votre prochaine étape",
    absent: "Progression par parcours",
    detailBlock: "Où en suis-je ?",
  },
  {
    role: "formateur",
    email: "instructeur@floorlight.test",
    menu: [
      "Tableau de bord",
      "Marchés",
      "Structuration",
      "Académie",
      "Arène",
      "Suivi des apprenants",
      "Stress tests publiés",
      "Contenus pédagogiques",
      "Scénarios de marché",
    ],
    forbidden: [
      "/trade",
      "/portfolios",
      "/game-room",
      "/my-analyses",
      "/stress-testing",
      "/admin/users",
    ],
    block: "Progression par parcours",
    space: "Votre classe : apprenants, concours et leçons",
    // La zone propre à l'apprenant du Command Center (EXT-243)
    absent: "Votre prochaine étape",
  },
  {
    role: "analyste",
    email: "analyste@floorlight.test",
    menu: [
      "Tableau de bord",
      "Marchés",
      "Stratégies",
      "Agent IA",
      "Mes analyses",
      "Structuration",
      "Académie",
      "Stress testing",
      "Stress tests publiés",
      "Scénarios et seuils",
      "Actuariat",
    ],
    forbidden: [
      "/trade",
      "/portfolios",
      "/game-room",
      "/arena",
      "/academy/learners",
      "/admin/users",
    ],
    // EXT-204 : la carte banques × scénarios remplace la liste du dernier test
    block: "Banques × scénarios",
    space: "Vos stress tests : banques, scénarios et simulations",
    absent: "Progression par parcours",
  },
  {
    role: "administrateur",
    email: "admin@floorlight.test",
    menu: ADMIN_MENU,
    forbidden: [],
    block: "Qui utilise la plateforme ?",
    space: "La plateforme : usage, services, sources et journal",
    absent: "Progression par parcours",
  },
];

/** Ouvre l'espace replié du rôle au Command Center, s'il en a un. */
async function openRoleSpace(page: Page, journey: RoleJourney): Promise<void> {
  if (journey.space !== undefined) {
    await page.getByRole("button", { name: journey.space }).click();
  }
}

async function menuOf(page: Page): Promise<string[]> {
  const navigation = page.getByRole("navigation", { name: "Navigation principale" });
  await navigation.getByRole("link", { name: "Tableau de bord" }).waitFor();
  // Les entrées du menu seulement : ni le logo, ni la liste de suivi
  const names = await navigation.locator("[data-sidebar-menu] a").allTextContents();
  return names.map((name) => name.trim());
}

/**
 * À 390 px, le tableau de bord du rôle se lit sans défilement de côté, cartes lues à l'approche
 * comprises (EXT-209) : on descend jusqu'en bas, puis on mesure. Constaté le 20/11/2026 : les textes
 * pour lecteurs d'écran de la carte banques × scénarios élargissaient la page de l'analyste.
 */
async function phoneOverflow(page: Page, journey: RoleJourney): Promise<number> {
  await page.setViewportSize(PHONE);
  await page.goto("/dashboard");
  await openRoleSpace(page, journey);
  await expect(page.getByRole("heading", { name: journey.block })).toBeVisible({
    timeout: 30_000,
  });
  for (let reached = false; !reached;) {
    reached = await page.evaluate(() => {
      window.scrollBy(0, window.innerHeight);
      return window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1;
    });
    await page.waitForLoadState("networkidle");
  }
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  await page.setViewportSize(DESKTOP);
  return overflow;
}

async function capture(page: Page, name: string): Promise<void> {
  mkdirSync(CAPTURES, { recursive: true });
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [size, viewport] of [
    ["bureau", DESKTOP],
    ["mobile", PHONE],
  ] as const) {
    await page.setViewportSize(viewport);
    await page.goto("/dashboard");
    await page.getByRole("heading", { level: 1, name: /^Bonjour, / }).waitFor();
    // Le premier écran, tel qu'on l'ouvre : les blocs suivants se chargent à leur tour
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: join(CAPTURES, `${name}-${size}.png`) });
  }
  await page.setViewportSize(DESKTOP);
}

test.describe("Chaque rôle, ni plus ni moins (plateforme réelle)", () => {
  test.skip(
    !isAgainstRunningStack,
    "Les permissions de la base décident : plateforme réelle seulement.",
  );

  for (const journey of JOURNEYS) {
    // Le compte administrateur passe dans la file des parcours qui partagent son quota (session.ts)
    const tag = journey.menu === ADMIN_MENU ? ` ${ADMIN_ACCOUNT.tag}` : "";
    test(`le compte ${journey.role} voit exactement son menu et son tableau de bord${tag}`, async ({
      page,
    }) => {
      test.setTimeout(180_000);
      const problems = collectConsoleProblems(page);
      await signIn(page, journey.email);

      // Le menu, exactement : ni plus ni moins
      expect(await menuOf(page)).toEqual(journey.menu);
      // La connexion a déjà chargé le tableau de bord : une page au repos avant de le rouvrir. Deux
      // chargements en une seconde du tableau de bord administrateur (environ 33 requêtes chacun
      // depuis le 18/11/2026) dépassent la rafale de 80 du compte (ADR-005 §9)
      await page.waitForLoadState("networkidle");

      // Le tableau de bord du rôle : « Bonjour », son badge, son bloc, jamais celui d'un autre
      await page.goto("/dashboard");
      await expect(page.getByRole("heading", { level: 1, name: /^Bonjour, / })).toBeVisible();
      await openRoleSpace(page, journey);
      await expect(page.getByRole("heading", { name: journey.block })).toBeVisible({
        timeout: 30_000,
      });
      await expect(page.getByRole("heading", { name: journey.absent })).toHaveCount(0);
      if (journey.detailBlock !== undefined) {
        await page.goto("/dashboard?vue=detail");
        await expect(page.getByRole("heading", { name: journey.detailBlock })).toBeVisible({
          timeout: 30_000,
        });
        await page.waitForLoadState("networkidle");
      }

      // Chaque adresse interdite, tapée à la main
      for (const path of journey.forbidden) {
        await page.goto(path);
        await expect(
          page.getByRole("heading", { level: 1, name: "Accès non autorisé" }),
          path,
        ).toBeVisible();
        await expect(
          page.getByRole("link", { name: "Retour à mon tableau de bord" }),
        ).toHaveAttribute("href", "/dashboard");
        // Une page au repos avant l'adresse suivante : cinq chargements complets en deux secondes
        // dépassaient le quota du compte (20 requêtes par seconde, rafale de 80, ADR-005 §6)
        await page.waitForLoadState("networkidle");
      }

      await capture(page, journey.role);
      expect(await phoneOverflow(page, journey), "défilement de côté à 390 px").toBe(0);
      expect(problems).toEqual([]);
    });
  }

  test("le visiteur n'ouvre aucun écran de l'application", async ({ page }) => {
    for (const path of ["/dashboard", "/admin/users", "/stress-testing", "/academy/learners"]) {
      await page.goto(path);
      await expect(page, path).toHaveURL(/\/login/);
    }
  });
});
