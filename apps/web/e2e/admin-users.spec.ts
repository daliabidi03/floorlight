import { expect, test } from "@playwright/test";

import { analyzeAccessibility } from "./accessibility";
import {
  ADMIN_ACCOUNT,
  collectConsoleProblems,
  isAgainstRunningStack,
  linkFromMailpit,
  signIn,
  signInAsNewClient,
} from "./session";

const NEW_PASSWORD = "un autre printemps sur les marchés";

/**
 * Gestion complète des utilisateurs sur la plateforme réelle (EXT-27, ADR-044) : deux clients neufs,
 * chacun dans sa session ; l'administrateur les déconnecte, envoie un lien de réinitialisation (lu
 * dans Mailpit), renomme, désactive en lot et supprime, et le journal de chaque compte le montre.
 */
test.describe("gestion des utilisateurs sur la plateforme démarrée", () => {
  test.skip(!isAgainstRunningStack, "Nécessite E2E_BASE_URL, par exemple https://localhost:5443.");

  test(
    "l'administrateur déconnecte, réinitialise, renomme, désactive en lot et supprime",
    ADMIN_ACCOUNT,
    async ({ page, browser }) => {
      test.setTimeout(180_000);
      const firstSession = await (await browser.newContext()).newPage();
      const firstEmail = await signInAsNewClient(firstSession, "gestion-un");
      const secondSession = await (await browser.newContext()).newPage();
      const secondEmail = await signInAsNewClient(secondSession, "gestion-deux");

      const consoleProblems = collectConsoleProblems(page);
      await signIn(page, "admin@floorlight.test");
      await page.goto("/admin/users");
      const table = page.getByRole("table", { name: "Comptes utilisateurs" });
      const search = page.getByLabel("Rechercher un compte");
      // Chaque compte par son adresse, unique : un pseudonyme peut revenir d'un parcours précédent
      const rowOf = (email: string) => table.getByRole("row").filter({ hasText: email });

      // Le premier client : déconnecté de partout, puis un lien de réinitialisation par e-mail
      await search.fill(firstEmail);
      await rowOf(firstEmail)
        .getByRole("button", { name: /^Parcours gestion-un/ })
        .click();
      const panel = page.getByRole("dialog");
      await panel.getByRole("button", { name: "Déconnecter partout" }).click();
      await expect(
        page.getByText("Toutes les sessions sont fermées", { exact: true }),
      ).toBeVisible();
      await firstSession.reload();
      await expect(firstSession).toHaveURL(/\/login/);

      await panel.getByRole("button", { name: "Envoyer un lien de réinitialisation" }).click();
      await expect(
        page.getByText("Lien de réinitialisation envoyé à l'adresse du compte", { exact: true }),
      ).toBeVisible();
      const link = await linkFromMailpit(page, firstEmail);
      expect(link).toContain("/reset-password#token=");
      await firstSession.goto(link);
      await firstSession.getByLabel("Nouveau mot de passe").fill(NEW_PASSWORD);
      await firstSession.getByLabel("Confirmation du mot de passe").fill(NEW_PASSWORD);
      await firstSession
        .getByRole("button", { name: "Enregistrer le nouveau mot de passe" })
        .click();
      await expect(firstSession.getByText("Mot de passe modifié")).toBeVisible();

      // Renommé : le nom garde « Parcours » pour que le nettoyage des parcours le retrouve
      await panel.getByLabel("Pseudonyme").fill("Parcours gestion-renommé");
      await panel.getByRole("button", { name: "Enregistrer le pseudonyme" }).click();
      await expect(page.getByText("Pseudonyme enregistré", { exact: true })).toBeVisible();
      await panel.getByRole("tab", { name: "Journal" }).click();
      for (const label of [
        "Sessions fermées par un administrateur",
        "Lien de réinitialisation du mot de passe envoyé par un administrateur",
        "Pseudonyme modifié par un administrateur",
      ]) {
        await expect(panel.getByText(label).first()).toBeVisible();
      }
      // Échap fermerait d'abord la notification affichée : le panneau se ferme par son bouton
      await panel.getByRole("button", { name: "Fermer" }).click();

      // Les deux clients désactivés d'un coup ; le résumé le dit
      await search.fill("Parcours gestion");
      await rowOf(firstEmail)
        .getByRole("checkbox", { name: "Sélectionner Parcours gestion-renommé" })
        .check();
      await rowOf(secondEmail)
        .getByRole("checkbox", { name: "Sélectionner Parcours gestion-deux" })
        .check();
      const bar = page.getByRole("group", { name: "Actions sur les comptes sélectionnés" });
      await expect(bar).toContainText("2 comptes sélectionnés");
      expect((await analyzeAccessibility(page)).violations).toEqual([]);
      await bar.getByRole("button", { name: "Désactiver" }).click();
      await expect(page.getByText("2 comptes désactivés", { exact: true })).toBeVisible();
      await secondSession.reload();
      await expect(secondSession).toHaveURL(/\/login/);

      // Le second supprimé, après la recopie de son adresse : il disparaît de la liste
      await search.fill(secondEmail);
      await rowOf(secondEmail)
        .getByRole("button", { name: /^Parcours gestion-deux/ })
        .click();
      await panel.getByRole("button", { name: "Supprimer le compte…" }).click();
      const confirm = page.getByRole("dialog", {
        name: "Supprimer le compte de Parcours gestion-deux ?",
      });
      await confirm.getByLabel(/Recopiez l'adresse e-mail/).fill(secondEmail);
      expect((await analyzeAccessibility(page)).violations).toEqual([]);
      await confirm.getByRole("button", { name: "Supprimer définitivement" }).click();
      await expect(page.getByText("Compte supprimé", { exact: true })).toBeVisible();
      await expect(page.getByText("Aucun compte ne correspond")).toBeVisible();

      expect(consoleProblems).toEqual([]);
    },
  );
});
