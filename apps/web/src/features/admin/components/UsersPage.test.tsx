import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { fakeAccount, sessionHandlers, stubPlatform } from "@/test/fake-api";
import { type FakeHandler, sentJson } from "@/test/fake-api";
import { jsonResponse, renderAppAt } from "@/test/render";

const CLIENT = fakeAccount({
  id: "22222222-2222-2222-2222-222222222222",
  email: "trader@floorlight.test",
  displayName: "Trader (démo)",
  accountType: "CLIENT",
  roles: ["TRADER"],
  permissions: ["order:place"],
  isLocked: true,
});

function platform(extra: Record<string, Parameters<typeof stubPlatform>[0][string]> = {}) {
  return stubPlatform({
    ...sessionHandlers(fakeAccount()),
    "GET /api/v1/admin/users": (_init, url) =>
      jsonResponse(200, {
        items: url.searchParams.get("query") === "personne" ? [] : [fakeAccount(), CLIENT],
        page: 0,
        size: 20,
        totalCount: url.searchParams.get("query") === "personne" ? 0 : 2,
      }),
    ...extra,
  });
}

describe("Utilisateurs et rôles (ADM-01)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("liste les comptes avec leur type, leurs rôles et leur état", async () => {
    platform();
    await renderAppAt("/admin/users");

    const table = await screen.findByRole("table", { name: "Comptes utilisateurs" });
    const clientRow = within(table).getByText("Trader (démo)").closest("tr");
    expect(clientRow).not.toBeNull();
    expect(clientRow).toHaveTextContent("Client");
    expect(clientRow).toHaveTextContent("Trader");
    expect(clientRow).toHaveTextContent("verrouillé");
    expect(screen.getByText(/2 comptes/)).toBeInTheDocument();
  });

  it("étiquette « Démonstration » un client de démonstration, jamais un vrai compte (ADR-017)", async () => {
    const demo = fakeAccount({
      id: "33333333-3333-3333-3333-333333333333",
      email: "demo-c1-001@clients.floorlight.test",
      displayName: "Démo Prudent 001",
      accountType: "CLIENT",
      roles: ["TRADER"],
      isDemo: true,
    });
    stubPlatform({
      ...sessionHandlers(fakeAccount()),
      "GET /api/v1/admin/users": () =>
        jsonResponse(200, { items: [demo, CLIENT], page: 0, size: 20, totalCount: 2 }),
    });
    await renderAppAt("/admin/users");

    const table = await screen.findByRole("table", { name: "Comptes utilisateurs" });
    expect(within(table).getByText("Démo Prudent 001").closest("tr")).toHaveTextContent(
      "Démonstration",
    );
    expect(within(table).getByText("Trader (démo)").closest("tr")).not.toHaveTextContent(
      "Démonstration",
    );
  });

  it("filtre côté serveur et annonce une liste vide", async () => {
    const fetchSpy = platform();
    await renderAppAt("/admin/users");
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText("Rechercher"), "personne");
    await user.click(screen.getByRole("button", { name: "Filtrer" }));

    expect(await screen.findByText("Aucun compte ne correspond")).toBeInTheDocument();
    expect(fetchSpy.mock.calls.some(([url]) => url.includes("query=personne"))).toBe(true);
  });

  it("interdit de cocher Administrateur pour un client et enregistre les autres rôles", async () => {
    const changeRoles = vi.fn<FakeHandler>(() => jsonResponse(200, CLIENT));
    platform({ [`PUT /api/v1/admin/users/${CLIENT.id}/roles`]: changeRoles });
    await renderAppAt("/admin/users");
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole("button", { name: "Gérer le compte de Trader (démo)" }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("checkbox", { name: /Administrateur/ })).toBeDisabled();
    expect(within(dialog).getByRole("checkbox", { name: /Formateur/ })).toBeDisabled();
    await user.click(within(dialog).getByRole("checkbox", { name: /Analyste/ }));
    await user.click(within(dialog).getByRole("button", { name: "Enregistrer les rôles" }));

    await waitFor(() => {
      expect(changeRoles).toHaveBeenCalledTimes(1);
    });
    const body = sentJson(changeRoles.mock.calls[0]?.[0]) as { roles: string[] };
    expect(body.roles.sort()).toEqual(["ANALYST", "TRADER"]);
  });

  it("propose de déverrouiller un compte verrouillé", async () => {
    const unlock = vi.fn<FakeHandler>(() => jsonResponse(200, { ...CLIENT, isLocked: false }));
    platform({ [`POST /api/v1/admin/users/${CLIENT.id}/unlock`]: unlock });
    await renderAppAt("/admin/users");
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole("button", { name: "Gérer le compte de Trader (démo)" }),
    );
    await user.click(await screen.findByRole("button", { name: "Déverrouiller" }));

    await waitFor(() => {
      expect(unlock).toHaveBeenCalledTimes(1);
    });
  });

  it("montre l'erreur métier renvoyée par le serveur", async () => {
    platform({
      [`PUT /api/v1/admin/users/${CLIENT.id}/roles`]: () =>
        jsonResponse(422, {
          status: 422,
          code: "ROLE_RESERVED_FOR_COLLABORATORS",
          detail: "Les rôles Administrateur et Formateur sont réservés aux comptes collaborateurs.",
        }),
    });
    await renderAppAt("/admin/users");
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole("button", { name: "Gérer le compte de Trader (démo)" }),
    );
    await user.click(await screen.findByRole("button", { name: "Enregistrer les rôles" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "réservés aux comptes collaborateurs",
    );
  });

  it("explique qui peut faire quoi dans l'onglet des rôles", async () => {
    platform({
      "GET /api/v1/admin/roles": () =>
        jsonResponse(200, [
          {
            code: "ADMIN",
            label: "Administrateur",
            description: "…",
            permissions: ["user:read", "user:manage"],
          },
          { code: "TRADER", label: "Trader", description: "…", permissions: [] },
        ]),
      "GET /api/v1/admin/permissions": () =>
        jsonResponse(200, [
          { code: "user:manage", description: "Gérer les comptes" },
          { code: "user:read", description: "Consulter les comptes" },
        ]),
    });
    await renderAppAt("/admin/users");
    const user = userEvent.setup();

    await user.click(await screen.findByRole("tab", { name: "Rôles et permissions" }));

    const matrix = await screen.findByRole("table", {
      name: "Permissions données par chaque rôle",
    });
    const manageRow = within(matrix).getByText("user:manage").closest("tr");
    expect(manageRow).toHaveTextContent("oui");
    expect(manageRow).toHaveTextContent("non");
  });
});
