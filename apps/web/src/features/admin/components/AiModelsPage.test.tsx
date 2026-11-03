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
import { fakeAiJob, fakeTrendModel } from "@/test/fake-ai";
import { catalogueHandlers } from "@/test/fake-market";
import { jsonResponse, renderAppAt } from "@/test/render";

const ADMIN = fakeAccount();
const ACTIVE = fakeTrendModel({ id: "m1", version: 1, isActive: true });
const WAITING = fakeTrendModel({
  id: "m2",
  version: 2,
  isActive: false,
  hasSyntheticDays: true,
  trainedAt: "2026-11-03T11:00:00Z",
});

function stubModels(handlers: Record<string, FakeHandler> = {}) {
  return stubPlatform({
    ...sessionHandlers(ADMIN),
    ...catalogueHandlers(),
    "GET /api/v1/ai/trend-models": () => jsonResponse(200, [WAITING, ACTIVE]),
    ...handlers,
  });
}

describe("Modèles d'IA (ADM-07)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("liste les versions par instrument : laquelle prédit, le modèle retenu, face à la référence", async () => {
    stubModels();
    await renderAppAt("/admin/ai-models");

    const versions = await screen.findByRole("table", { name: "Versions des modèles de KO" });
    const waiting = within(versions).getByRole("row", { name: /v2/ });
    expect(waiting).toHaveTextContent("En attente");
    expect(waiting).toHaveTextContent("Synthétique");
    expect(waiting).toHaveTextContent("Fait mieux");
    const active = within(versions).getByRole("row", { name: /v1/ });
    expect(active).toHaveTextContent("Active");
    expect(within(active).queryByRole("button", { name: /Activer/ })).toBeNull();
  });

  it("montre le détail d'une version : comparaison des modèles, importance, reproductibilité", async () => {
    const user = userEvent.setup();
    stubModels();
    await renderAppAt("/admin/ai-models");

    const versions = await screen.findByRole("table", { name: "Versions des modèles de KO" });
    await user.click(within(versions).getByRole("button", { name: "Détails de la version 1" }));

    const dialog = await screen.findByRole("dialog", { name: "KO · version 1" });
    const comparison = within(dialog).getByRole("table", { name: /Mesures hors échantillon/ });
    expect(within(comparison).getByRole("row", { name: /XGBoost/ })).toHaveTextContent("Retenu");
    expect(within(comparison).getByRole("row", { name: /LSTM/ })).toHaveTextContent(
      "Ne fait pas mieux",
    );
    expect(dialog).toHaveTextContent("Graine 20261103");
    expect(dialog).toHaveTextContent("0a1b2c3d4e5f");
    expect(dialog).toHaveTextContent("Yahoo Finance");
  });

  it("active une version en attente après confirmation", async () => {
    const user = userEvent.setup();
    const fetchSpy = stubModels({
      "POST /api/v1/ai/trend-models/m2/activate": () =>
        jsonResponse(200, { ...WAITING, isActive: true }),
    });
    await renderAppAt("/admin/ai-models");

    const versions = await screen.findByRole("table", { name: "Versions des modèles de KO" });
    await user.click(within(versions).getByRole("button", { name: "Activer la version 2" }));
    const dialog = await screen.findByRole("dialog", {
      name: "Activer la version 2 de KO ?",
    });
    await user.click(within(dialog).getByRole("button", { name: "Activer" }));

    await waitFor(() => {
      expect(useToastStore.getState().toasts.at(-1)?.title).toBe("Version activée");
    });
    expect(fetchSpy.mock.calls.some(([input]) => input.endsWith("/trend-models/m2/activate"))).toBe(
      true,
    );
  });

  it("lance l'entraînement d'un instrument et suit sa progression", async () => {
    const user = userEvent.setup();
    const fetchSpy = stubModels({
      "POST /api/v1/ai/trend-models/trainings": () =>
        jsonResponse(202, fakeAiJob({ status: "QUEUED", progress: 0, message: "En attente" })),
      "GET /api/v1/ai/jobs/j1": () => jsonResponse(200, fakeAiJob()),
    });
    await renderAppAt("/admin/ai-models");

    await user.click(await screen.findByRole("button", { name: /Instrument/ }));
    await user.type(
      await screen.findByRole("combobox", { name: "Choisir l'instrument à modéliser" }),
      "KO",
    );
    await user.click(await screen.findByRole("option", { name: /KO/ }));
    await user.click(screen.getByRole("button", { name: "Lancer l'entraînement" }));

    expect(
      await screen.findByText("Validation walk-forward : XGBoost, bloc 25 sur 60"),
    ).toBeInTheDocument();
    const call = fetchSpy.mock.calls.find(([input]) => input.endsWith("/trend-models/trainings"));
    expect(sentJson(call?.[1])).toEqual({ symbol: "KO" });
  });

  it("dit le refus d'un entraînement (instrument inconnu)", async () => {
    const user = userEvent.setup();
    stubModels({
      "POST /api/v1/ai/trend-models/trainings": () =>
        jsonResponse(404, {
          status: 404,
          code: "INSTRUMENT_NOT_FOUND",
          detail: "L'instrument KO n'existe pas ou n'est plus actif.",
        }),
    });
    await renderAppAt("/admin/ai-models");

    await user.click(await screen.findByRole("button", { name: /Instrument/ }));
    await user.type(
      await screen.findByRole("combobox", { name: "Choisir l'instrument à modéliser" }),
      "KO",
    );
    await user.click(await screen.findByRole("option", { name: /KO/ }));
    await user.click(screen.getByRole("button", { name: "Lancer l'entraînement" }));

    expect(
      await screen.findByText("L'instrument KO n'existe pas ou n'est plus actif."),
    ).toBeInTheDocument();
  });

  it("sans version, invite à lancer le premier entraînement", async () => {
    stubModels({ "GET /api/v1/ai/trend-models": () => jsonResponse(200, []) });
    await renderAppAt("/admin/ai-models");

    expect(await screen.findByText("Aucun modèle entraîné")).toBeInTheDocument();
  });

  it("montre l'erreur si les modèles sont indisponibles", async () => {
    stubModels({
      "GET /api/v1/ai/trend-models": () =>
        jsonResponse(503, { status: 503, detail: "Service indisponible" }),
    });
    await renderAppAt("/admin/ai-models");

    expect(
      await screen.findByText("Les modèles sont indisponibles pour le moment."),
    ).toBeInTheDocument();
  });
});
