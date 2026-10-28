import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  fakeAccount,
  type FakeHandler,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import { useToastStore } from "@/shared/ui/toast-store";
import { fakeJournalLine, fakePortfolio } from "@/test/fake-portfolios";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const PORTFOLIO = fakePortfolio({
  cash: "82000.00",
  totalValue: "82000.00",
  profitSinceStart: "-18000.00",
});
const ROUTE = `/api/v1/portfolios/${PORTFOLIO.id}`;

function normalizeSpaces(text: string | null): string {
  return (text ?? "").replace(/[\u00a0\u202f]/g, " ").replace(/\u2212/g, "-");
}

describe("Un portefeuille (UI-03, TRD-04)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("montre la valeur, le gain signé, les liquidités et le journal du plus récent au plus ancien", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      [`GET ${ROUTE}`]: () => jsonResponse(200, PORTFOLIO),
      [`GET ${ROUTE}/transactions`]: () =>
        jsonResponse(200, [
          fakeJournalLine(),
          fakeJournalLine({
            id: "bbbbbbbb-0000-0000-0000-000000000002",
            kind: "FEE",
            amount: "-18000.00",
            cashAfter: "82000.00",
            description: "Frais",
            occurredAt: "2026-10-28T10:00:00Z",
          }),
        ]),
    });
    renderAppAt(`/portfolios/${PORTFOLIO.id}`);

    expect(await screen.findByRole("heading", { name: "Croissance" })).toBeInTheDocument();
    const indicators = normalizeSpaces(
      screen.getByRole("region", { name: "Indicateurs du portefeuille" }).textContent,
    );
    expect(indicators).toContain("Valeur totale");
    expect(indicators).toContain("82 000,00 USD");
    expect(indicators).toContain("-18 000,00 USD");
    expect(indicators).toContain("-18,0 %du capital initial");
    const rows = within(
      await screen.findByRole("table", { name: "Journal des mouvements de liquidités" }),
    ).getAllByRole("row");
    expect(normalizeSpaces(rows[1]?.textContent ?? null)).toContain("Frais-18 000,00 USD");
    expect(normalizeSpaces(rows[2]?.textContent ?? null)).toContain(
      "Capital initial+100 000,00 USD",
    );
  });

  it("réinitialise après confirmation, puis relit le portefeuille", async () => {
    const reset = vi.fn<FakeHandler>(() =>
      jsonResponse(200, fakePortfolio({ resetAt: "2026-10-28T11:00:00Z" })),
    );
    const read = vi.fn<FakeHandler>(() => jsonResponse(200, PORTFOLIO));
    stubPlatform({
      ...sessionHandlers(TRADER),
      [`GET ${ROUTE}`]: read,
      [`GET ${ROUTE}/transactions`]: () => jsonResponse(200, [fakeJournalLine()]),
      [`POST ${ROUTE}/reset`]: reset,
    });
    renderAppAt(`/portfolios/${PORTFOLIO.id}`);
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Réinitialiser" }));
    const dialog = await screen.findByRole("dialog", { name: "Réinitialiser « Croissance » ?" });
    expect(normalizeSpaces(dialog.textContent)).toContain("repart de 100 000,00 USD");
    expect(reset).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: "Oui, réinitialiser" }));

    await waitFor(() => {
      expect(reset).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(read.mock.calls.length).toBeGreaterThanOrEqual(2);
    });
    expect(useToastStore.getState().toasts.at(-1)?.title).toBe("Portefeuille réinitialisé");
  });

  it("dit qu'un portefeuille est introuvable sans révéler à qui il appartient", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      [`GET ${ROUTE}`]: () =>
        jsonResponse(404, {
          status: 404,
          code: "PORTFOLIO_NOT_FOUND",
          detail: "Portefeuille introuvable.",
        }),
    });
    renderAppAt(`/portfolios/${PORTFOLIO.id}`);

    expect(await screen.findByText("Portefeuille introuvable")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voir mes portefeuilles" })).toBeInTheDocument();
  });
});
