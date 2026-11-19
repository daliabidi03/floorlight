import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import {
  fakeAccount,
  type FakeHandler,
  sentJson,
  sessionHandlers,
  stubPlatform,
} from "@/test/fake-api";
import { jsonResponse, renderAppAt } from "@/test/render";

const ADMIN = fakeAccount({ roles: ["ADMIN"], permissions: ["results:read"] });
const TRADER = fakeAccount({ roles: ["TRADER"], permissions: ["market:read"] });
const MARKET = "GET /api/v1/market/admin/results";
const AI = "GET /api/v1/ai/admin/results";
const RISK = "GET /api/v1/risk-lab/admin/results";
const BACKTEST = {
  id: "b1",
  kindLabel: "Backtest",
  name: "KO sur cinq ans",
  ownerId: "u1",
  createdAt: "2026-11-05T10:00:00Z",
};
const STRESS = {
  id: "s1",
  kindLabel: "Stress test",
  name: "Récession",
  ownerId: "u2",
  createdAt: "2026-11-06T10:00:00Z",
};

function stubResults(handlers: Record<string, FakeHandler> = {}, account = ADMIN) {
  return stubPlatform({
    ...sessionHandlers(account),
    [MARKET]: () => jsonResponse(200, [BACKTEST]),
    [AI]: () => jsonResponse(200, []),
    [RISK]: () => jsonResponse(200, [STRESS]),
    "POST /api/v1/admin/result-owners": () =>
      jsonResponse(200, [{ id: "u1", displayName: "Trader (démo)" }]),
    ...handlers,
  });
}

describe("Résultats des simulations (ADM-08)", () => {
  it("réunit les modules, du plus récent au plus ancien, avec leur auteur", async () => {
    stubResults();
    await renderAppAt("/admin/results");

    const table = await screen.findByRole("table", { name: "Résultats de la plateforme" });
    const [, first, second] = within(table).getAllByRole("row");
    expect(first).toHaveTextContent("Récession");
    expect(first).toHaveTextContent("Risk Lab");
    expect(first).toHaveTextContent("Compte supprimé ou inconnu");
    expect(second).toHaveTextContent("KO sur cinq ans");
    await waitFor(() => {
      expect(second).toHaveTextContent("Trader (démo)");
    });
  });

  it("demande les pseudonymes en une fois, sans doublon", async () => {
    let sent: unknown = null;
    stubResults({
      "POST /api/v1/admin/result-owners": (init) => {
        sent = sentJson(init);
        return jsonResponse(200, []);
      },
    });
    await renderAppAt("/admin/results");

    await waitFor(() => {
      expect(sent).toEqual({ ids: ["u1", "u2"] });
    });
  });

  it("attend les trois listes pour demander les pseudonymes : une requête, pas une par liste", async () => {
    // Défaut du 18/11/2026 (NFR-01) : une demande à l'arrivée de chaque liste, trois en tout
    let releaseRiskLab: (response: Response) => void = () => undefined;
    const sentIds: unknown[] = [];
    const fetchSpy = stubResults({
      [RISK]: () =>
        new Promise<Response>((resolve) => {
          releaseRiskLab = resolve;
        }),
      "POST /api/v1/admin/result-owners": (init) => {
        sentIds.push(sentJson(init));
        return jsonResponse(200, []);
      },
    });
    await renderAppAt("/admin/results");

    // Le marché et l'IA ont répondu, le Risk Lab pas encore : aucun pseudonyme demandé
    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith("/api/v1/ai/admin/results", expect.anything());
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(sentIds).toEqual([]);
    releaseRiskLab(jsonResponse(200, [STRESS]));

    await waitFor(() => {
      expect(sentIds).toEqual([{ ids: ["u1", "u2"] }]);
    });
  });

  it("filtre par module", async () => {
    const user = userEvent.setup();
    stubResults();
    await renderAppAt("/admin/results");

    await screen.findByRole("table", { name: "Résultats de la plateforme" });
    await user.click(screen.getByRole("radio", { name: /Marché/ }));

    const table = screen.getByRole("table", { name: "Résultats de la plateforme" });
    expect(table).toHaveTextContent("KO sur cinq ans");
    expect(table).not.toHaveTextContent("Récession");
  });

  it("envoie la recherche à chaque service", async () => {
    const user = userEvent.setup();
    const asked: (string | null)[] = [];
    stubResults({
      [MARKET]: (_init, url) => {
        asked.push(url.searchParams.get("query"));
        return jsonResponse(200, [BACKTEST]);
      },
    });
    await renderAppAt("/admin/results");

    await user.type(await screen.findByLabelText("Chercher un résultat"), "KO");

    await waitFor(() => {
      expect(asked).toContain("KO");
    });
  });

  it("garde les autres modules quand un service ne répond pas, et le dit", async () => {
    stubResults({ [AI]: () => jsonResponse(503, { detail: "Service indisponible." }) });
    await renderAppAt("/admin/results");

    expect(
      await screen.findByText("Résultats manquants : Intelligence artificielle"),
    ).toBeVisible();
    expect(
      await screen.findByRole("table", { name: "Résultats de la plateforme" }),
    ).toHaveTextContent("Récession");
  });

  it("dit quand rien ne correspond", async () => {
    stubResults({
      [MARKET]: () => jsonResponse(200, []),
      [RISK]: () => jsonResponse(200, []),
    });
    await renderAppAt("/admin/results");

    expect(await screen.findByText("Aucun résultat")).toBeVisible();
  });

  it("ne s'ouvre pas sans la permission", async () => {
    stubResults({}, TRADER);
    await renderAppAt("/admin/results");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Accès non autorisé" }),
    ).toBeInTheDocument();
  });
});
