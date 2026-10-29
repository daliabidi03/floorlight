import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { DashboardResponse } from "@/shared/lib/api/generated/core-api";
import {
  fakeAccount,
  type FakeHandler,
  sentJson,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import { marketHandlers } from "@/test/fake-market";
import { fakePortfolio } from "@/test/fake-portfolios";
import { fakeExecution } from "@/test/fake-transactions";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const PORTFOLIO = fakePortfolio();
const AVAILABLE = [
  { code: "PORTFOLIO_SUMMARY", label: "Mon portefeuille" },
  { code: "RECENT_TRANSACTIONS", label: "Dernières transactions" },
  { code: "RISK_ALERTS", label: "Alertes de risque" },
] as const;

function dashboard(
  codes: (typeof AVAILABLE)[number]["code"][],
  isDefault = false,
): DashboardResponse {
  return {
    widgets: AVAILABLE.filter((widget) => codes.includes(widget.code)).sort(
      (first, second) => codes.indexOf(first.code) - codes.indexOf(second.code),
    ),
    isDefault,
    available: [...AVAILABLE],
  };
}

function showDashboard(handlers: Record<string, FakeHandler>) {
  stubPlatform({
    ...sessionHandlers(TRADER),
    ...marketHandlers(),
    "GET /api/v1/portfolios": () => jsonResponse(200, [PORTFOLIO]),
    [`GET /api/v1/portfolios/${PORTFOLIO.id}`]: () => jsonResponse(200, PORTFOLIO),
    [`GET /api/v1/portfolios/${PORTFOLIO.id}/risk-alerts`]: () => jsonResponse(200, { alerts: [] }),
    "GET /api/v1/executions": () =>
      jsonResponse(200, { items: [fakeExecution()], page: 0, size: 5, totalCount: 1 }),
    ...handlers,
  });
  renderAppAt("/dashboard");
}

function widgetTitles(): string[] {
  const list = screen.getByRole("list", { name: "Widgets du tableau de bord" });
  return within(list)
    .getAllByRole("heading", { level: 2 })
    .map((heading) => heading.textContent);
}

describe("Tableau de bord personnalisé (UI-02)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("montre les widgets du rôle, dans leur ordre, sur le premier portefeuille", async () => {
    showDashboard({
      "GET /api/v1/me/dashboard": () =>
        jsonResponse(200, dashboard(["PORTFOLIO_SUMMARY", "RECENT_TRANSACTIONS"], true)),
    });

    expect(
      await screen.findByRole("heading", { level: 2, name: "Mon portefeuille" }),
    ).toBeInTheDocument();
    expect(widgetTitles()).toEqual(["Mon portefeuille", "Dernières transactions"]);
    expect(await screen.findByText("Achat de 10 AAPL")).toBeInTheDocument();
  });

  it("déplace et retire un widget au clavier, et enregistre chaque changement", async () => {
    const replace = vi.fn<FakeHandler>((init) =>
      jsonResponse(200, {
        ...dashboard([]),
        widgets: (sentJson(init) as { widgets: string[] }).widgets.map((code) => ({
          code,
          label: AVAILABLE.find((widget) => widget.code === code)?.label ?? code,
        })),
      }),
    );
    showDashboard({
      "GET /api/v1/me/dashboard": () =>
        jsonResponse(200, dashboard(["PORTFOLIO_SUMMARY", "RECENT_TRANSACTIONS"])),
      "PUT /api/v1/me/dashboard": replace,
    });
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Personnaliser" }));
    await user.click(screen.getByRole("button", { name: "Descendre « Mon portefeuille »" }));

    await waitFor(() => {
      expect(sentJson(replace.mock.calls[0]?.[0])).toEqual({
        widgets: ["RECENT_TRANSACTIONS", "PORTFOLIO_SUMMARY"],
      });
    });
    expect(widgetTitles()).toEqual(["Dernières transactions", "Mon portefeuille"]);
    await user.click(screen.getByRole("button", { name: "Retirer « Dernières transactions »" }));

    await waitFor(() => {
      expect(sentJson(replace.mock.calls[1]?.[0])).toEqual({ widgets: ["PORTFOLIO_SUMMARY"] });
    });
  });

  it("envoie les changements rapides un par un, le dernier état voulu en dernier", async () => {
    let releaseFirst: (response: Response) => void = () => undefined;
    const replace = vi
      .fn<FakeHandler>()
      .mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            releaseFirst = resolve;
          }),
      )
      .mockImplementation((init) =>
        jsonResponse(200, {
          ...dashboard([]),
          widgets: (sentJson(init) as { widgets: string[] }).widgets.map((code) => ({
            code,
            label: AVAILABLE.find((widget) => widget.code === code)?.label ?? code,
          })),
        }),
      );
    showDashboard({
      "GET /api/v1/me/dashboard": () =>
        jsonResponse(200, dashboard(["PORTFOLIO_SUMMARY", "RECENT_TRANSACTIONS", "RISK_ALERTS"])),
      "PUT /api/v1/me/dashboard": replace,
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Personnaliser" }));

    // Trois changements pendant que le premier enregistrement est encore en route
    await user.click(screen.getByRole("button", { name: "Retirer « Alertes de risque »" }));
    await user.click(screen.getByRole("button", { name: "Descendre « Mon portefeuille »" }));
    await user.click(screen.getByRole("button", { name: "Monter « Mon portefeuille »" }));
    expect(replace).toHaveBeenCalledTimes(1);
    releaseFirst(jsonResponse(200, dashboard(["PORTFOLIO_SUMMARY", "RECENT_TRANSACTIONS"])));

    await waitFor(() => {
      expect(replace).toHaveBeenCalledTimes(2);
    });
    expect(sentJson(replace.mock.calls[1]?.[0])).toEqual({
      widgets: ["PORTFOLIO_SUMMARY", "RECENT_TRANSACTIONS"],
    });
    expect(widgetTitles()).toEqual(["Mon portefeuille", "Dernières transactions"]);
  });

  it("déplace un widget par glisser-déposer", async () => {
    const replace = vi.fn<FakeHandler>(() =>
      jsonResponse(200, dashboard(["RECENT_TRANSACTIONS", "PORTFOLIO_SUMMARY"])),
    );
    showDashboard({
      "GET /api/v1/me/dashboard": () =>
        jsonResponse(200, dashboard(["PORTFOLIO_SUMMARY", "RECENT_TRANSACTIONS"])),
      "PUT /api/v1/me/dashboard": replace,
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Personnaliser" }));
    // Les widgets eux-mêmes, enfants directs de la liste (pas les listes qu'ils contiennent)
    const [first, second] = Array.from(
      screen.getByRole("list", { name: "Widgets du tableau de bord" }).children,
    );
    const transfer = new Map<string, string>();
    const dataTransfer = {
      setData: (format: string, value: string) => transfer.set(format, value),
      getData: (format: string) => transfer.get(format) ?? "",
      effectAllowed: "",
    };

    if (first === undefined || second === undefined) {
      throw new Error("deux widgets attendus");
    }
    const handle = first.querySelector("[data-drag-handle]");
    if (handle === null) {
      throw new Error("poignée introuvable");
    }
    fireEvent.dragStart(handle, {
      dataTransfer: { ...dataTransfer, setDragImage: () => undefined },
    });
    fireEvent.dragOver(second, { dataTransfer });
    fireEvent.drop(second, { dataTransfer });

    await waitFor(() => {
      expect(sentJson(replace.mock.calls[0]?.[0])).toEqual({
        widgets: ["RECENT_TRANSACTIONS", "PORTFOLIO_SUMMARY"],
      });
    });
  });

  it("ajoute un widget permis et revient à la disposition par défaut", async () => {
    const replace = vi.fn<FakeHandler>(() =>
      jsonResponse(200, dashboard(["PORTFOLIO_SUMMARY", "RISK_ALERTS"])),
    );
    const reset = vi.fn<FakeHandler>(() =>
      jsonResponse(200, dashboard(["PORTFOLIO_SUMMARY", "RECENT_TRANSACTIONS"], true)),
    );
    showDashboard({
      "GET /api/v1/me/dashboard": () => jsonResponse(200, dashboard(["PORTFOLIO_SUMMARY"])),
      "PUT /api/v1/me/dashboard": replace,
      "DELETE /api/v1/me/dashboard": reset,
    });
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Personnaliser" }));
    await user.selectOptions(screen.getByLabelText("Widget à ajouter"), "RISK_ALERTS");
    await user.click(screen.getByRole("button", { name: "Ajouter" }));
    await waitFor(() => {
      expect(sentJson(replace.mock.calls[0]?.[0])).toEqual({
        widgets: ["PORTFOLIO_SUMMARY", "RISK_ALERTS"],
      });
    });
    await user.click(screen.getByRole("button", { name: "Revenir à la disposition par défaut" }));

    await waitFor(() => {
      expect(reset).toHaveBeenCalledTimes(1);
    });
    expect(
      await screen.findByRole("heading", { level: 2, name: "Dernières transactions" }),
    ).toBeInTheDocument();
  });

  it("explique un tableau de bord vide et revient en arrière si l'enregistrement échoue", async () => {
    showDashboard({
      "GET /api/v1/me/dashboard": () => jsonResponse(200, dashboard(["PORTFOLIO_SUMMARY"])),
      "PUT /api/v1/me/dashboard": () =>
        jsonResponse(503, {
          title: "Service indisponible",
          status: 503,
          detail: "Le service est momentanément indisponible.",
          code: "SERVICE_UNAVAILABLE",
        }),
    });
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Personnaliser" }));
    await user.click(screen.getByRole("button", { name: "Retirer « Mon portefeuille »" }));

    expect(
      await screen.findByRole("heading", { level: 2, name: "Mon portefeuille" }, { timeout: 5000 }),
    ).toBeInTheDocument();
  });

  it("dit quand le tableau de bord est vide", async () => {
    showDashboard({ "GET /api/v1/me/dashboard": () => jsonResponse(200, dashboard([])) });

    expect(await screen.findByText("Votre tableau de bord est vide")).toBeInTheDocument();
  });

  it("propose de réessayer si le tableau de bord ne se charge pas", async () => {
    const load = vi
      .fn<FakeHandler>()
      .mockReturnValueOnce(
        jsonResponse(503, {
          title: "Service indisponible",
          status: 503,
          detail: "Le service est momentanément indisponible.",
          code: "SERVICE_UNAVAILABLE",
        }),
      )
      .mockReturnValue(jsonResponse(200, dashboard(["PORTFOLIO_SUMMARY"])));
    showDashboard({ "GET /api/v1/me/dashboard": load });
    const user = userEvent.setup();

    await screen.findByText("Le service est momentanément indisponible.", undefined, {
      timeout: 5000,
    });
    await user.click(screen.getByRole("button", { name: "Réessayer" }));

    expect(
      await screen.findByRole("heading", { level: 2, name: "Mon portefeuille" }),
    ).toBeInTheDocument();
  });
});
