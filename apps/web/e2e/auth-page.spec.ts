import { expect, test } from "@playwright/test";

import { collectConsoleProblems, isAgainstRunningStack } from "./session";

/** Les quatre tailles de la demande du 13/11/2026 (EXT-94). */
const SIZES = [
  { width: 1440, height: 900 },
  { width: 1280, height: 720 },
  { width: 768, height: 1024 },
  { width: 390, height: 667 },
];

const PAGES = [
  { path: "/login", title: "Se connecter", submit: "Se connecter" },
  { path: "/register", title: "Créer un compte", submit: "Créer mon compte" },
];

/**
 * Connexion et inscription (EXT-94, EXT-95, EXT-96) : une page fixe qui ne défile jamais, à chacune
 * des quatre tailles ; rien n'est coupé (le panneau entier est dans l'écran, sans défilement
 * intérieur) ; les quatre fournisseurs toujours visibles ; « Mot de passe oublié ? » visible sur la
 * connexion ; console propre.
 */
test.describe("connexion et inscription : page fixe devant la vidéo", () => {
  for (const { width, height } of SIZES) {
    for (const { path, title, submit } of PAGES) {
      test(`${path} à ${String(width)} × ${String(height)} : aucun défilement, rien de coupé`, async ({
        page,
      }) => {
        const problems = collectConsoleProblems(page);
        if (!isAgainstRunningStack) {
          // Interface seule : la liste du serveur, sans clés pour aucun fournisseur
          await page.route("**/api/v1/auth/oidc/providers", (route) =>
            route.fulfill({
              json: ["google", "microsoft", "facebook", "x"].map((code) => ({
                code,
                label: code === "x" ? "X" : code.charAt(0).toUpperCase() + code.slice(1),
                isEnabled: false,
              })),
            }),
          );
        }
        page.on("response", (response) => {
          if (response.status() >= 500) {
            problems.push(`réponse ${String(response.status())} : ${response.url()}`);
          }
        });
        await page.setViewportSize({ width, height });
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();

        const fit = await page.evaluate(() => {
          const root = document.documentElement;
          const panel = document.querySelector(".auth-panel");
          if (panel === null) {
            throw new Error("Panneau introuvable");
          }
          const box = panel.getBoundingClientRect();
          return {
            pageOverflowY: root.scrollHeight - root.clientHeight,
            pageOverflowX: root.scrollWidth - root.clientWidth,
            panelOverflow: panel.scrollHeight - panel.clientHeight,
            isPanelInside: box.top >= 0 && box.bottom <= window.innerHeight,
          };
        });
        expect(fit).toEqual({
          pageOverflowY: 0,
          pageOverflowX: 0,
          panelOverflow: 0,
          isPanelInside: true,
        });
        for (const name of ["Google", "Microsoft", "Facebook", "X"]) {
          await expect(page.getByRole("button", { name: `Continuer avec ${name}` })).toBeInViewport(
            {
              ratio: 1,
            },
          );
        }
        // Les quatre tuiles sur une même ligne : l'image de Google ne remonte plus de 3 px (14/11)
        const tops = await Promise.all(
          ["Google", "Microsoft", "Facebook", "X"].map(
            async (name) =>
              (await page.getByRole("button", { name: `Continuer avec ${name}` }).boundingBox())?.y,
          ),
        );
        expect(new Set(tops).size).toBe(1);
        await expect(page.getByRole("button", { name: submit })).toBeInViewport({ ratio: 1 });
        if (path === "/login") {
          await expect(page.getByRole("link", { name: "Mot de passe oublié ?" })).toBeInViewport({
            ratio: 1,
          });
        }
        // Les deux phrases retirées : le crédit de la vidéo reste dans Sources
        await expect(page.getByText(/Vidéo d'ambiance/)).toHaveCount(0);
        await expect(page.getByText(/aucun conseil en investissement/)).toHaveCount(0);
        expect(problems).toEqual([]);
      });
    }
  }
});
