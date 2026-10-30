import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  fakeAccount,
  type FakeHandler,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import { marketHandlers } from "@/test/fake-market";
import { fakePortfolio, fakeRiskAlert } from "@/test/fake-portfolios";
import { emitRealtime } from "@/test/fake-realtime";
import { jsonResponse, renderAppAt } from "@/test/render";
import { useToastStore } from "@/shared/ui/toast-store";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const PORTFOLIO = fakePortfolio();
const ROUTE = `/api/v1/portfolios/${PORTFOLIO.id}`;
const ALERT = fakeRiskAlert();
const CLOSED = fakeRiskAlert({
  id: "a1a1a1a1-0000-0000-0000-000000000002",
  subject: "KO",
  severity: "WARN",
  isOpen: false,
  resolvedAt: "2026-10-28T13:00:00Z",
  message:
    "KO : 41,0 % du portefeuille, au-delà du seuil d'avertissement de 40 %. Depuis, la part est repassée sous ce seuil.",
  advice: null,
});

async function showAlerts(handlers: Record<string, FakeHandler>) {
  stubPlatform({
    ...sessionHandlers(TRADER),
    ...marketHandlers(),
    [`GET ${ROUTE}`]: () => jsonResponse(200, PORTFOLIO),
    [`GET ${ROUTE}/transactions`]: () => jsonResponse(200, []),
    [`GET ${ROUTE}/positions`]: () => jsonResponse(200, []),
    "GET /api/v1/protections": () => jsonResponse(200, []),
    ...handlers,
  });
  await renderAppAt(`/portfolios/${PORTFOLIO.id}`);
}

async function findAlertsCard(): Promise<HTMLElement> {
  const heading = await screen.findByRole("heading", { name: "Alertes de risque" });
  const card = heading.closest("section");
  if (card === null) {
    throw new Error("carte « Alertes de risque » introuvable");
  }
  return card;
}

describe("Alertes de risque du portefeuille (RSK-04)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("montre chaque alerte, ce qu'il faut faire, et celles refermées", async () => {
    await showAlerts({
      [`GET ${ROUTE}/risk-alerts`]: () => jsonResponse(200, { alerts: [ALERT, CLOSED] }),
    });

    const card = await findAlertsCard();
    const list = await within(card).findByRole("list", { name: "Alertes du portefeuille" });
    const [open, closed] = within(list).getAllByRole("listitem");
    expect(open).toHaveTextContent("Seuil de blocage dépassé");
    expect(open).toHaveTextContent("tout achat de AAPL est refusé");
    expect(open).toHaveTextContent("par l'évolution des cours");
    expect(closed).toHaveTextContent("Refermée");
    expect(closed).not.toHaveTextContent("Marquer comme lue");
    expect(card).toHaveTextContent("À retenir : une limite est dépassée en ce moment");
  });

  it("dit qu'il n'y a aucune alerte quand les limites sont respectées", async () => {
    await showAlerts({ [`GET ${ROUTE}/risk-alerts`]: () => jsonResponse(200, { alerts: [] }) });

    const card = await findAlertsCard();
    expect(await within(card).findByText("Aucune alerte")).toBeInTheDocument();
  });

  it("propose de réessayer si les alertes ne se chargent pas", async () => {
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
      .mockReturnValue(jsonResponse(200, { alerts: [] }));
    await showAlerts({ [`GET ${ROUTE}/risk-alerts`]: list });
    const user = userEvent.setup();

    const card = await findAlertsCard();
    await within(card).findByText("Le service est momentanément indisponible.", undefined, {
      timeout: 5000,
    });
    await user.click(within(card).getByRole("button", { name: "Réessayer" }));

    expect(await within(card).findByText("Aucune alerte")).toBeInTheDocument();
  });

  it("marque une alerte comme lue ; elle reste ouverte", async () => {
    const read = { ...ALERT, acknowledgedAt: "2026-10-28T14:30:00Z" };
    const acknowledge = vi.fn<FakeHandler>(() => jsonResponse(200, read));
    const list = vi
      .fn<FakeHandler>()
      .mockReturnValueOnce(jsonResponse(200, { alerts: [ALERT] }))
      .mockReturnValue(jsonResponse(200, { alerts: [read] }));
    await showAlerts({
      [`GET ${ROUTE}/risk-alerts`]: list,
      [`POST ${ROUTE}/risk-alerts/${ALERT.id}/acknowledgement`]: acknowledge,
    });
    const user = userEvent.setup();

    const card = await findAlertsCard();
    await user.click(await within(card).findByRole("button", { name: "Marquer comme lue" }));

    await waitFor(() => {
      expect(acknowledge).toHaveBeenCalledTimes(1);
    });
    expect(await within(card).findByText(/^Lue le 28\/10\/2026/)).toBeInTheDocument();
    expect(card).toHaveTextContent("Seuil de blocage dépassé");
  });

  it("se relit et prévient le client dès qu'une alerte s'ouvre", async () => {
    const list = vi
      .fn<FakeHandler>()
      .mockReturnValueOnce(jsonResponse(200, { alerts: [] }))
      .mockReturnValue(jsonResponse(200, { alerts: [ALERT] }));
    await showAlerts({ [`GET ${ROUTE}/risk-alerts`]: list });
    const card = await findAlertsCard();
    await within(card).findByText("Aucune alerte");

    act(() => {
      emitRealtime("/user/queue/risk", { kind: "REVIEW", portfolioId: PORTFOLIO.id, newAlerts: 0 });
    });
    expect(list).toHaveBeenCalledTimes(1);
    act(() => {
      emitRealtime("/user/queue/risk", { kind: "ALERT", portfolioId: PORTFOLIO.id, newAlerts: 1 });
    });

    expect(await within(card).findByText("Seuil de blocage dépassé")).toBeInTheDocument();
    expect(useToastStore.getState().toasts.at(-1)).toMatchObject({
      tone: "warning",
      title: "Nouvelle alerte de risque",
    });
  });
});
