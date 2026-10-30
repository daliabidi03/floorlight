import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  fakeAccount,
  type FakeHandler,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import { marketHandlers } from "@/test/fake-market";
import { fakePortfolio, fakeRiskSnapshot } from "@/test/fake-portfolios";
import { emitRealtime } from "@/test/fake-realtime";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const PORTFOLIO = fakePortfolio();
const ROUTE = `/api/v1/portfolios/${PORTFOLIO.id}`;

function normalizeSpaces(text: string | null): string {
  return (text ?? "").replace(/[\u00a0\u202f]/g, " ");
}

async function showSnapshots(snapshots: FakeHandler) {
  stubPlatform({
    ...sessionHandlers(TRADER),
    ...marketHandlers(),
    [`GET ${ROUTE}`]: () => jsonResponse(200, PORTFOLIO),
    [`GET ${ROUTE}/transactions`]: () => jsonResponse(200, []),
    [`GET ${ROUTE}/positions`]: () => jsonResponse(200, []),
    "GET /api/v1/protections": () => jsonResponse(200, []),
    [`GET ${ROUTE}/risk-snapshots`]: snapshots,
  });
  await renderAppAt(`/portfolios/${PORTFOLIO.id}`);
}

function snapshotsCard(): HTMLElement {
  const card = screen
    .getByRole("heading", { name: "Effet de vos derniers ordres" })
    .closest("section");
  if (card === null) {
    throw new Error("carte « Effet de vos derniers ordres » introuvable");
  }
  return card;
}

describe("Effet de vos derniers ordres (RSK-04)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("montre chaque exécution juste avant et juste après, et ce qu'en retenir", async () => {
    await showSnapshots(() =>
      jsonResponse(200, { referenceCurrency: "USD", snapshots: [fakeRiskSnapshot()] }),
    );

    const table = await screen.findByRole("table", {
      name: "Effet des dernières exécutions sur le risque",
    });
    const [, firstRow] = within(table).getAllByRole("row");
    if (firstRow === undefined) {
      throw new Error("aucune ligne d'exécution");
    }
    const cells = within(firstRow).getAllByRole("cell");
    expect(cells.map((cell) => normalizeSpaces(cell.textContent))).toEqual([
      expect.stringContaining("Achat de 10 AAPL"),
      "0,0 % → 10,0 %",
      "0,0 % → 10,0 %",
      "aucune → 120,00 USD",
      "aucune → 15,0 %",
      "aucune → 18",
    ]);
    expect(normalizeSpaces(snapshotsCard().textContent)).toContain(
      "À retenir : votre dernier ordre (achat de 10 AAPL) augmente le risque du portefeuille",
    );
  });

  it("explique la carte tant qu'aucun ordre n'est exécuté", async () => {
    await showSnapshots(() => jsonResponse(200, { referenceCurrency: "USD", snapshots: [] }));

    expect(await screen.findByText("Aucun ordre exécuté")).toBeInTheDocument();
    expect(snapshotsCard().textContent).not.toContain("À retenir");
  });

  it("propose de réessayer si la liste ne se charge pas", async () => {
    const list = vi
      .fn<FakeHandler>()
      .mockReturnValueOnce(
        jsonResponse(503, {
          title: "Service indisponible",
          status: 503,
          detail: "Le service est momentanément indisponible.",
          code: "SERVICE_UNAVAILABLE",
        }),
      )
      .mockReturnValue(jsonResponse(200, { referenceCurrency: "USD", snapshots: [] }));
    await showSnapshots(list);
    const user = userEvent.setup();

    await screen.findByRole("heading", { name: "Effet de vos derniers ordres" });
    await within(snapshotsCard()).findByText(
      "Le service est momentanément indisponible.",
      undefined,
      {
        timeout: 5000,
      },
    );
    await user.click(within(snapshotsCard()).getByRole("button", { name: "Réessayer" }));

    expect(await within(snapshotsCard()).findByText("Aucun ordre exécuté")).toBeInTheDocument();
  });

  it("se met à jour dès que le serveur annonce une nouvelle mesure", async () => {
    const list = vi
      .fn<FakeHandler>()
      .mockReturnValueOnce(jsonResponse(200, { referenceCurrency: "USD", snapshots: [] }))
      .mockReturnValue(
        jsonResponse(200, { referenceCurrency: "USD", snapshots: [fakeRiskSnapshot()] }),
      );
    await showSnapshots(list);
    await screen.findByText("Aucun ordre exécuté");

    act(() => {
      emitRealtime("/user/queue/risk", { kind: "REVIEW", portfolioId: "un-autre-portefeuille" });
    });
    expect(list).toHaveBeenCalledTimes(1);
    act(() => {
      emitRealtime("/user/queue/risk", { kind: "REVIEW", portfolioId: PORTFOLIO.id });
    });

    expect(await within(snapshotsCard()).findByText("Achat de 10 AAPL")).toBeInTheDocument();
  });
});
