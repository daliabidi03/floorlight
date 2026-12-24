import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useToastStore } from "@/shared/ui/toast-store";
import {
  fakeAccount,
  type FakeHandler,
  sentJson,
  sessionHandlers,
  stubPlatform,
} from "@/test/fake-api";
import { jsonResponse, renderAppAt } from "@/test/render";

const ADMIN = fakeAccount();
const CLIENT = fakeAccount({
  id: "22222222-2222-2222-2222-222222222222",
  email: "trader@floorlight.test",
  displayName: "Trader (démo)",
  accountType: "CLIENT",
  roles: ["TRADER"],
  permissions: ["order:place"],
});

function platform(extra: Record<string, FakeHandler> = {}) {
  return stubPlatform({
    ...sessionHandlers(ADMIN),
    "GET /api/v1/admin/users": () =>
      jsonResponse(200, { items: [ADMIN, CLIENT], page: 0, size: 20, totalCount: 2 }),
    [`GET /api/v1/admin/users/${CLIENT.id}`]: () => jsonResponse(200, CLIENT),
    [`GET /api/v1/admin/users/${ADMIN.id}`]: () => jsonResponse(200, ADMIN),
    "GET /api/v1/admin/audit-logs": () =>
      jsonResponse(200, { items: [], page: 0, size: 20, totalCount: 0 }),
    "GET /api/v1/me/saved-views": () => jsonResponse(200, []),
    ...extra,
  });
}

async function openAccount(name: RegExp) {
  const table = await screen.findByRole("table", { name: "Comptes utilisateurs" });
  await userEvent.click(within(table).getByRole("button", { name }));
  return screen.findByRole("dialog");
}

describe("Gestion complète des utilisateurs (EXT-27)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("coche des comptes, les désactive en lot et dit lesquels sont refusés et pourquoi", async () => {
    const bulk = vi.fn<FakeHandler>(() =>
      jsonResponse(200, {
        outcomes: [
          {
            userId: ADMIN.id,
            isDone: false,
            code: "CANNOT_DISABLE_SELF",
            message: "Vous ne pouvez pas désactiver votre propre compte.",
          },
          { userId: CLIENT.id, isDone: true, code: null, message: null },
        ],
        doneCount: 1,
        refusedCount: 1,
      }),
    );
    platform({ "POST /api/v1/admin/users/bulk-actions": bulk });
    await renderAppAt("/admin/users");
    const user = userEvent.setup();
    const table = await screen.findByRole("table", { name: "Comptes utilisateurs" });

    await user.click(
      within(table).getByRole("checkbox", { name: "Sélectionner les 2 comptes de la page" }),
    );
    const bar = screen.getByRole("group", { name: "Actions sur les comptes sélectionnés" });
    expect(bar).toHaveTextContent("2 comptes sélectionnés");
    await user.click(within(bar).getByRole("button", { name: "Désactiver" }));

    await waitFor(() => {
      expect(bulk).toHaveBeenCalledTimes(1);
    });
    expect(sentJson(bulk.mock.calls[0]?.[0])).toEqual({
      action: "DISABLE",
      userIds: [ADMIN.id, CLIENT.id],
    });
    const title = await screen.findByText("1 compte désactivé, 1 refusé");
    const result = title.closest("[role=status]");
    expect(result).toHaveTextContent(
      "Admin (démo) : Vous ne pouvez pas désactiver votre propre compte.",
    );
    expect(
      within(table).getByRole("checkbox", { name: "Sélectionner Trader (démo)" }),
    ).not.toBeChecked();
    expect(
      screen.queryByRole("group", { name: "Actions sur les comptes sélectionnés" }),
    ).not.toBeInTheDocument();
  });

  it("montre le lien à transmettre quand le site n'a pas de messagerie (SEC-01)", async () => {
    const link = "https://floorlight.test/accept-invitation#token=abc";
    platform({
      "POST /api/v1/admin/users": () =>
        jsonResponse(201, { ...CLIENT, status: "INVITED", invitationLink: link }),
    });
    await renderAppAt("/admin/users");
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Inviter un collaborateur" }));
    const modal = await screen.findByRole("dialog");
    await user.type(within(modal).getByLabelText("Adresse e-mail"), "analyste@floorlight.test");
    await user.type(within(modal).getByLabelText("Pseudonyme"), "Analyste");
    await user.click(within(modal).getByRole("button", { name: "Envoyer l'invitation" }));

    expect(await within(modal).findByText(link)).toBeInTheDocument();
  });

  it("la case d'en-tête est mixte quand une partie de la page est cochée", async () => {
    platform();
    await renderAppAt("/admin/users");
    const user = userEvent.setup();
    const table = await screen.findByRole("table", { name: "Comptes utilisateurs" });

    await user.click(within(table).getByRole("checkbox", { name: "Sélectionner Trader (démo)" }));

    expect(
      within(table).getByRole("checkbox", { name: /Sélectionner les 2 comptes/ }),
    ).toBePartiallyChecked();
    await user.click(screen.getByRole("button", { name: "Tout décocher" }));
    expect(
      within(table).getByRole("checkbox", { name: "Sélectionner Trader (démo)" }),
    ).not.toBeChecked();
  });

  it("supprime un compte seulement après la recopie de son adresse, puis ferme le panneau", async () => {
    const deletion = vi.fn<FakeHandler>(() => new Response(null, { status: 204 }));
    const detail = vi.fn<FakeHandler>(() => jsonResponse(200, CLIENT));
    platform({
      [`POST /api/v1/admin/users/${CLIENT.id}/deletion`]: deletion,
      [`GET /api/v1/admin/users/${CLIENT.id}`]: detail,
    });
    await renderAppAt("/admin/users");
    const user = userEvent.setup();

    const panel = await openAccount(/^Trader \(démo\)/);
    expect(within(panel).getByText(/son historique reste, sans nom/)).toBeInTheDocument();
    await user.click(within(panel).getByRole("button", { name: "Supprimer le compte…" }));
    const confirm = await screen.findByRole("dialog", {
      name: "Supprimer le compte de Trader (démo) ?",
    });
    const submit = within(confirm).getByRole("button", { name: "Supprimer définitivement" });
    expect(submit).toBeDisabled();
    await user.type(
      within(confirm).getByLabelText(/Recopiez l'adresse e-mail/),
      "trader@floorlight.tes",
    );
    expect(submit).toBeDisabled();
    await user.type(within(confirm).getByLabelText(/Recopiez l'adresse e-mail/), "t");
    await user.click(submit);

    await waitFor(() => {
      expect(deletion).toHaveBeenCalledTimes(1);
    });
    expect(sentJson(deletion.mock.calls[0]?.[0])).toEqual({
      confirmation: "trader@floorlight.test",
    });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(useToastStore.getState().toasts.at(-1)?.title).toBe("Compte supprimé");
    // Le compte supprimé n'est plus relu : le serveur répondrait 404
    const readsAfterDeletion = detail.mock.calls.length;
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(detail).toHaveBeenCalledTimes(readsAfterDeletion);
    expect(readsAfterDeletion).toBe(1);
  });

  it("envoie un lien de réinitialisation et déconnecte un compte de tous ses appareils", async () => {
    const reset = vi.fn<FakeHandler>(() => new Response(null, { status: 204 }));
    const sessions = vi.fn<FakeHandler>(() => new Response(null, { status: 204 }));
    platform({
      [`POST /api/v1/admin/users/${CLIENT.id}/password-reset`]: reset,
      [`DELETE /api/v1/admin/users/${CLIENT.id}/sessions`]: sessions,
    });
    await renderAppAt("/admin/users");
    const user = userEvent.setup();

    const panel = await openAccount(/^Trader \(démo\)/);
    await user.click(
      within(panel).getByRole("button", { name: "Envoyer un lien de réinitialisation" }),
    );
    await user.click(within(panel).getByRole("button", { name: "Déconnecter partout" }));

    await waitFor(() => {
      expect(sessions).toHaveBeenCalledTimes(1);
    });
    expect(reset).toHaveBeenCalledTimes(1);
    expect(useToastStore.getState().toasts.at(-1)?.title).toBe("Toutes les sessions sont fermées");
  });

  it("renomme un compte ; l'adresse e-mail, elle, ne se modifie pas", async () => {
    const rename = vi.fn<FakeHandler>(() => jsonResponse(200, { ...CLIENT, displayName: "Sami" }));
    platform({ [`PUT /api/v1/admin/users/${CLIENT.id}/display-name`]: rename });
    await renderAppAt("/admin/users");
    const user = userEvent.setup();

    const panel = await openAccount(/^Trader \(démo\)/);
    const field = within(panel).getByLabelText("Pseudonyme");
    await user.clear(field);
    await user.type(field, "Sami");
    await user.click(within(panel).getByRole("button", { name: "Enregistrer le pseudonyme" }));

    await waitFor(() => {
      expect(rename).toHaveBeenCalledTimes(1);
    });
    expect(sentJson(rename.mock.calls[0]?.[0])).toEqual({ displayName: "Sami" });
    expect(within(panel).queryByLabelText("Adresse e-mail")).not.toBeInTheDocument();
  });

  it("sur son propre compte, renvoie à Profil et ne propose rien qui couperait l'accès", async () => {
    platform();
    await renderAppAt("/admin/users");

    const panel = await openAccount(/^Admin \(démo\)/);

    expect(within(panel).getByText("C'est votre compte")).toBeInTheDocument();
    for (const name of [
      "Désactiver",
      "Déconnecter partout",
      "Supprimer le compte…",
      "Envoyer un lien de réinitialisation",
    ]) {
      expect(within(panel).queryByRole("button", { name })).not.toBeInTheDocument();
    }
  });
});
