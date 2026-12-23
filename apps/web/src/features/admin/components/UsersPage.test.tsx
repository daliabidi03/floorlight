import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { fakeAccount, sessionHandlers, stubPlatform } from "@/test/fake-api";
import { type FakeHandler, sentJson } from "@/test/fake-api";
import { useToastStore } from "@/shared/ui/toast-store";
import { captureDownloads } from "@/test/downloads";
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
    [`GET /api/v1/admin/users/${CLIENT.id}`]: () => jsonResponse(200, CLIENT),
    "GET /api/v1/admin/audit-logs": () =>
      jsonResponse(200, { items: [], page: 0, size: 20, totalCount: 0 }),
    "GET /api/v1/me/saved-views": () => jsonResponse(200, []),
    ...extra,
  });
}

async function accountsTable() {
  return screen.findByRole("table", { name: "Comptes utilisateurs" });
}

/** Ouvre le détail d'un compte depuis sa première colonne : un panneau latéral. */
async function openAccount(name: RegExp) {
  await userEvent.click(within(await accountsTable()).getByRole("button", { name }));
  return screen.findByRole("dialog");
}

describe("Utilisateurs et rôles (ADM-01)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("liste les comptes avec leur adresse, leurs rôles et leur état", async () => {
    platform();
    await renderAppAt("/admin/users");

    const table = await screen.findByRole("table", { name: "Comptes utilisateurs" });
    const clientRow = within(table).getByText("Trader (démo)").closest("tr");
    expect(clientRow).not.toBeNull();
    expect(clientRow).toHaveTextContent("trader@floorlight.test");
    expect(clientRow).toHaveTextContent("Apprenant");
    expect(clientRow).toHaveTextContent("verrouillé");
    expect(screen.getByText(/2 comptes/)).toBeInTheDocument();
  });

  it("dit la double authentification en français, « Activée » ou « Désactivée » (EXT-242)", async () => {
    platform();
    await renderAppAt("/admin/users");

    const table = await screen.findByRole("table", { name: "Comptes utilisateurs" });
    expect(table).not.toHaveTextContent(/\binactive\b/);
    expect(within(table).getAllByText(/^(Activée|Désactivée)$/).length).toBeGreaterThan(0);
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

    await user.type(await screen.findByLabelText("Rechercher un compte"), "personne");

    expect(await screen.findByText("Aucun compte ne correspond")).toBeInTheDocument();
    expect(fetchSpy.mock.calls.some(([url]) => url.includes("query=personne"))).toBe(true);
    // Le texte cherché devient une pastille, qui se retire d'un clic
    await user.click(screen.getByRole("button", { name: "Retirer le filtre : « personne »" }));
    expect(await accountsTable()).toBeInTheDocument();
  });

  it("trie par le serveur sur toute la liste et choisit ses colonnes", async () => {
    const fetchSpy = platform();
    await renderAppAt("/admin/users");
    const user = userEvent.setup();
    const table = await accountsTable();

    await user.click(within(table).getByRole("button", { name: "Pseudonyme" }));

    await waitFor(() => {
      expect(
        fetchSpy.mock.calls.some(([url]) => url.includes("sort=DISPLAY_NAME&direction=ASC")),
      ).toBe(true);
    });
    expect(within(table).getByRole("columnheader", { name: /Pseudonyme/ })).toHaveAttribute(
      "aria-sort",
      "ascending",
    );
    await user.click(screen.getByRole("button", { name: /^Colonnes/ }));
    await user.click(screen.getByRole("checkbox", { name: "2FA" }));
    expect(within(table).queryByRole("columnheader", { name: "2FA" })).not.toBeInTheDocument();
  });

  it("exporte en CSV toute la liste filtrée, rédigée par le serveur", async () => {
    const downloads = captureDownloads();
    const exported = vi.fn<FakeHandler>(
      () =>
        new Response("\uFEFFPseudonyme;E-mail\r\nTrader (démo);trader@floorlight.test", {
          status: 200,
          headers: { "Content-Type": "text/csv;charset=UTF-8" },
        }),
    );
    platform({ "GET /api/v1/admin/users/export": exported });
    await renderAppAt("/admin/users");
    const user = userEvent.setup();
    await accountsTable();

    await user.click(screen.getByRole("button", { name: "Exporter en CSV" }));

    await waitFor(() => {
      expect(useToastStore.getState().toasts.at(-1)?.description).toBe(
        "1 compte, dans l'ordre de l'écran.",
      );
    });
    expect(downloads.names).toEqual(["comptes-floorlight.csv"]);
    expect(String(exported.mock.calls[0]?.[1])).toContain("sort=CREATED&direction=DESC");
  });

  it("applique une vue enregistrée, et en refuse une qui ne correspond plus à l'écran", async () => {
    const fetchSpy = platform({
      "GET /api/v1/me/saved-views": () =>
        jsonResponse(200, [
          {
            id: "v1",
            screen: "ADMIN_USERS",
            name: "Clients verrouillés",
            state: {
              filters: { query: "", accountType: "CLIENT", role: "", status: "ACTIVE" },
              sort: { key: "LAST_LOGIN", direction: "DESC" },
              columns: ["displayName", "status"],
            },
            createdAt: "2026-10-31T09:00:00Z",
          },
          {
            id: "v2",
            screen: "ADMIN_USERS",
            name: "Ancienne vue",
            state: { filtres: {} },
            createdAt: "2026-10-30T09:00:00Z",
          },
        ]),
    });
    await renderAppAt("/admin/users");
    const user = userEvent.setup();
    await accountsTable();

    await user.click(screen.getByRole("button", { name: "Vues (2)" }));
    await user.click(await screen.findByRole("button", { name: "Clients verrouillés" }));

    await waitFor(() => {
      expect(
        fetchSpy.mock.calls.some(
          ([url]) =>
            url.includes("accountType=CLIENT") &&
            url.includes("status=ACTIVE") &&
            url.includes("sort=LAST_LOGIN&direction=DESC"),
        ),
      ).toBe(true);
    });
    expect(
      within(await accountsTable()).queryByRole("columnheader", { name: "2FA" }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Vues (2)" }));
    await user.click(await screen.findByRole("button", { name: "Ancienne vue" }));
    await waitFor(() => {
      expect(useToastStore.getState().toasts.at(-1)?.title).toBe("Vue périmée");
    });
  });

  it("interdit de cocher Administrateur pour un client et enregistre les autres rôles", async () => {
    const changeRoles = vi.fn<FakeHandler>(() => jsonResponse(200, CLIENT));
    platform({ [`PUT /api/v1/admin/users/${CLIENT.id}/roles`]: changeRoles });
    await renderAppAt("/admin/users");
    const user = userEvent.setup();

    const dialog = await openAccount(/^Trader \(démo\)/);
    await user.click(within(dialog).getByRole("tab", { name: "Rôles" }));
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

    const dialog = await openAccount(/^Trader \(démo\)/);
    await user.click(within(dialog).getByRole("button", { name: "Déverrouiller" }));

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

    const dialog = await openAccount(/^Trader \(démo\)/);
    await user.click(within(dialog).getByRole("tab", { name: "Rôles" }));
    await user.click(within(dialog).getByRole("button", { name: "Enregistrer les rôles" }));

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
          { code: "TRADER", label: "Apprenant", description: "…", permissions: [] },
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
