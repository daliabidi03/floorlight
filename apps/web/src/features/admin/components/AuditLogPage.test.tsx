import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useToastStore } from "@/shared/ui/toast-store";
import { captureDownloads } from "@/test/downloads";
import { type FakeHandler, fakeAccount, sessionHandlers, stubPlatform } from "@/test/fake-api";
import { jsonResponse, renderAppAt } from "@/test/render";
import { auditTargetLabel } from "../utils/audit-targets";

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

function platform(verification: object, extra: Record<string, FakeHandler> = {}) {
  return stubPlatform({
    ...sessionHandlers(fakeAccount()),
    "GET /api/v1/admin/audit-logs": () =>
      jsonResponse(200, { items: [ENTRY], page: 0, size: 50, totalCount: 1 }),
    "GET /api/v1/admin/audit-logs/actions": () =>
      jsonResponse(200, [{ code: "ROLES_CHANGED", label: "Rôles modifiés" }]),
    "POST /api/v1/admin/audit-logs/verification": () => jsonResponse(200, verification),
    "GET /api/v1/me/saved-views": () => jsonResponse(200, []),
    ...extra,
  });
}

describe("Journal d'audit (SEC-07, EXT-07)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("affiche chaque opération avec son acteur, sa cible et ses détails, sans donnée personnelle", async () => {
    platform({});
    await renderAppAt("/admin/audit-log");

    const row = (await screen.findByRole("button", { name: "Rôles modifiés" })).closest("tr");
    // Le rôle après le nom, sans parenthèses doublées ; les rôles en français (EXT-242)
    expect(row).toHaveTextContent("Admin (démo) · Administrateur");
    expect(row).toHaveTextContent("Trader (démo)");
    expect(row).toHaveTextContent("Avant : Apprenant");
    // L'empreinte et le numéro sont dans le détail de la ligne
    expect(row).not.toHaveTextContent("abababababab…");
    expect(row).not.toHaveTextContent("@");
  });

  it("ne répète pas le rôle déjà dans le nom, et raccourcit un identifiant long avec « Copier » (EXT-242)", async () => {
    const trader = {
      ...ENTRY,
      id: 43,
      actorDisplayName: "Analyste (démo)",
      actorRoles: ["ANALYST"],
      action: "STRESS_THRESHOLD_CHANGED",
      actionLabel: "Seuil de stress modifié",
      targetType: "STRESS_SCENARIO",
      targetId: "ffe263a8-e806-4647-96dd-f7b5a8f2e5c2",
      targetDisplayName: null,
      details: { red: "0.1", orange: "0.12", service: "risk-lab" },
    };
    platform(
      {},
      {
        "GET /api/v1/admin/audit-logs": () =>
          jsonResponse(200, { items: [trader], page: 0, size: 50, totalCount: 1 }),
      },
    );
    await renderAppAt("/admin/audit-log");

    const row = (await screen.findByRole("button", { name: "Seuil de stress modifié" })).closest(
      "tr",
    );
    expect(row).toHaveTextContent("Analyste (démo)");
    expect(row).not.toHaveTextContent("Analyste (démo) · Analyste");
    expect(row).not.toHaveTextContent("ffe263a8-e806");
    expect(row).toHaveTextContent("Scénario de stress ffe263a8…");
    expect(row).toHaveTextContent("rouge 10 % · orange 12 % · Service : Risk Lab");
    expect(
      within(row ?? document.body).getByRole("button", {
        name: "Copier l'identifiant complet : Scénario de stress",
      }),
    ).toBeVisible();
  });

  it("nomme en français une cible sans nom propre, jamais par son code", () => {
    expect(auditTargetLabel("ORDER")).toBe("Ordre");
    expect(auditTargetLabel("MARKET_SCENARIO")).toBe("Scénario de marché");
    expect(auditTargetLabel("TYPE_FUTUR")).toBe("TYPE_FUTUR");
  });

  it("cherche dans tout le journal, trie par date et ouvre une ligne en entier", async () => {
    const fetchSpy = platform({});
    await renderAppAt("/admin/audit-log");
    const user = userEvent.setup();
    const table = await screen.findByRole("table", { name: "Journal d'audit" });

    await user.type(screen.getByLabelText("Rechercher"), "rôles");
    await user.click(within(table).getByRole("button", { name: "Date" }));

    await waitFor(() => {
      const urls = fetchSpy.mock.calls.map(([url]) => url);
      expect(urls.some((url) => url.includes("query=r%C3%B4les"))).toBe(true);
      // Les plus récentes d'abord par défaut ; un clic sur « Date » donne les plus anciennes
      expect(urls.some((url) => url.includes("direction=ASC"))).toBe(true);
    });
    await user.click(within(table).getByRole("button", { name: "Rôles modifiés" }));
    const panel = await screen.findByRole("dialog", { name: "Ligne n° 42" });
    expect(panel).toHaveTextContent("ab".repeat(32));
    expect(panel).toHaveTextContent("0".repeat(64));
    expect(panel).toHaveTextContent("trace-1");
  });

  it("exporte toutes les lignes filtrées en CSV", async () => {
    const downloads = captureDownloads();
    const exported = vi.fn<FakeHandler>(
      () =>
        new Response("\uFEFFN°;Date (UTC)\r\n42;2026-10-27T09:15:00Z\r\n41;2026-10-27T09:14:00Z", {
          status: 200,
          headers: { "Content-Type": "text/csv;charset=UTF-8" },
        }),
    );
    platform({}, { "GET /api/v1/admin/audit-logs/export": exported });
    await renderAppAt("/admin/audit-log");
    const user = userEvent.setup();
    await screen.findByRole("table", { name: "Journal d'audit" });

    await user.click(screen.getByRole("button", { name: "Exporter en CSV" }));

    await waitFor(() => {
      expect(useToastStore.getState().toasts.at(-1)?.description).toBe(
        "2 lignes, dans l'ordre de l'écran.",
      );
    });
    expect(downloads.names).toEqual(["journal-d-audit-floorlight.csv"]);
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
      "GET /api/v1/me/saved-views": () => jsonResponse(200, []),
    });
    await renderAppAt("/admin/audit-log");

    expect(
      // Un texte montré ne cite jamais un code de permission (EXT-243)
      await screen.findByText(/réservée aux administrateurs autorisés à vérifier le journal/),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Vérifier l'intégrité" })).not.toBeInTheDocument();
  });
});
