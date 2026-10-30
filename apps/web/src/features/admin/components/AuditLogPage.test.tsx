import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { fakeAccount, sessionHandlers, stubPlatform } from "@/test/fake-api";
import { jsonResponse, renderAppAt } from "@/test/render";

const ENTRY = {
  id: 42,
  occurredAt: "2026-10-27T09:15:00Z",
  actorId: "11111111-2222-3333-4444-555555555555",
  actorDisplayName: "Admin (démo)",
  actorRoles: ["ADMIN"],
  action: "ROLES_CHANGED",
  actionLabel: "Rôles modifiés",
  targetType: "USER",
  targetId: "22222222-2222-2222-2222-222222222222",
  targetDisplayName: "Trader (démo)",
  details: { before: "TRADER", after: "ANALYST,TRADER" },
  correlationId: "trace-1",
  previousHash: "0".repeat(64),
  hash: "ab".repeat(32),
};

function platform(verification: object) {
  return stubPlatform({
    ...sessionHandlers(fakeAccount()),
    "GET /api/v1/admin/audit-logs": () =>
      jsonResponse(200, { items: [ENTRY], page: 0, size: 50, totalCount: 1 }),
    "GET /api/v1/admin/audit-logs/actions": () =>
      jsonResponse(200, [{ code: "ROLES_CHANGED", label: "Rôles modifiés" }]),
    "POST /api/v1/admin/audit-logs/verification": () => jsonResponse(200, verification),
  });
}

describe("Journal d'audit (SEC-07, EXT-07)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("affiche chaque opération avec son acteur, sa cible et ses détails, sans donnée personnelle", async () => {
    platform({});
    await renderAppAt("/admin/audit-log");

    const row = (await screen.findByText("Rôles modifiés", { selector: "td" })).closest("tr");
    expect(row).toHaveTextContent("Admin (démo) (Administrateur)");
    expect(row).toHaveTextContent("Trader (démo)");
    expect(row).toHaveTextContent("before : TRADER");
    expect(row).toHaveTextContent("abababababab…");
    expect(row).not.toHaveTextContent("@");
  });

  it("annonce un journal intact avec sa dernière empreinte", async () => {
    platform({
      isIntact: true,
      checkedCount: 128,
      lastHash: "cd".repeat(32),
      firstBrokenEntryId: null,
      problem: null,
      explanation:
        "Les 128 lignes du journal sont intactes : aucune n'a été modifiée, supprimée ou insérée.",
      verifiedAt: "2026-10-27T09:20:00Z",
    });
    await renderAppAt("/admin/audit-log");
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Vérifier l'intégrité" }));

    expect(await screen.findByText("Journal intact")).toBeInTheDocument();
    expect(screen.getByText(/128 lignes du journal sont intactes/)).toBeInTheDocument();
    expect(screen.getByText("cd".repeat(32))).toBeInTheDocument();
  });

  it("signale la première ligne altérée", async () => {
    platform({
      isIntact: false,
      checkedCount: 41,
      lastHash: "ef".repeat(32),
      firstBrokenEntryId: 42,
      problem: "CONTENT_MODIFIED",
      explanation:
        "Ligne n° 42 : Le contenu de cette ligne a été modifié après son enregistrement.",
      verifiedAt: "2026-10-27T09:20:00Z",
    });
    await renderAppAt("/admin/audit-log");
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Vérifier l'intégrité" }));

    expect(await screen.findByText("Altération détectée")).toBeInTheDocument();
    expect(screen.getByText(/Ligne n° 42/)).toBeInTheDocument();
  });

  it("ne propose pas la vérification sans la permission audit:verify", async () => {
    stubPlatform({
      ...sessionHandlers(fakeAccount({ permissions: ["audit:read"] })),
      "GET /api/v1/admin/audit-logs": () =>
        jsonResponse(200, { items: [], page: 0, size: 50, totalCount: 0 }),
    });
    await renderAppAt("/admin/audit-log");

    expect(
      await screen.findByText(/réservée aux comptes qui ont la permission audit:verify/),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Vérifier l'intégrité" })).not.toBeInTheDocument();
  });
});
