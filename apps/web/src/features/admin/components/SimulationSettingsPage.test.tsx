import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  fakeAccount,
  type FakeHandler,
  sentJson,
  sessionHandlers,
  stubPlatform,
} from "@/test/fake-api";
import {
  engineSettingsHandlers,
  executionParametersHandlers,
  FAKE_EXECUTION_MODEL,
  fakeEngineSettings,
  fakeMarketStatus,
  marketHandlers,
  modelParametersHandlers,
  quoteHandlers,
} from "@/test/fake-market";
import { useToastStore } from "@/shared/ui/toast-store";
import { jsonResponse, renderAppAt } from "@/test/render";

const ADMIN = fakeAccount();

async function openSettings(handlers = engineSettingsHandlers()) {
  const fetchSpy = stubPlatform({
    ...sessionHandlers(ADMIN),
    ...marketHandlers(),
    ...quoteHandlers(),
    ...modelParametersHandlers(),
    ...executionParametersHandlers(),
    ...handlers,
  });
  await renderAppAt("/admin/simulation-settings");
  return fetchSpy;
}

function sentUpdate(fetchSpy: ReturnType<typeof stubPlatform>): unknown {
  const call = fetchSpy.mock.calls.find(([, init]) => init?.method === "PUT");
  return sentJson(call?.[1]);
}

describe("Paramètres de simulation (ADM-06)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("montre le mode actif et les trois modes possibles", async () => {
    await openSettings();

    expect(
      await screen.findByRole("heading", { name: "Quelles données font bouger les marchés ?" }),
    ).toBeInTheDocument();
    expect(await screen.findByRole("radio", { name: /^Simulé/ })).toBeChecked();
    expect(screen.getByRole("radio", { name: /Rejeu historique/ })).toBeEnabled();
    expect(screen.getByRole("radio", { name: /Réel différé/ })).toBeEnabled();
    expect(screen.queryByLabelText("Vitesse du rejeu")).not.toBeInTheDocument();
  });

  it("passe en Réel différé : aucun réglage de rejeu, la version lue est envoyée", async () => {
    const user = userEvent.setup();
    const fetchSpy = await openSettings();

    const realDelayed = await screen.findByRole("radio", { name: /Réel différé/ });
    expect(realDelayed.closest("label")).toHaveTextContent(
      /Mode par défaut\..*Banque centrale de Tunisie.*ses instruments repassent au mode Simulé/,
    );
    await user.click(realDelayed);
    expect(screen.queryByLabelText("Vitesse du rejeu")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Appliquer" }));

    await waitFor(() => {
      expect(useToastStore.getState().toasts.at(-1)?.description).toMatch(/^Réel différé/);
    });
    expect(sentUpdate(fetchSpy)).toEqual({
      mode: "REAL_DELAYED",
      replaySpeed: 60,
      replayStartDate: null,
      version: 4,
    });
  });

  it("donne l'état du fournisseur et explique un repli en cours", async () => {
    stubPlatform({
      ...sessionHandlers(ADMIN),
      ...marketHandlers(),
      ...quoteHandlers(
        undefined,
        fakeMarketStatus({
          mode: "REAL_DELAYED",
          source: "SIMULATED",
          realDelayed: {
            providers: [
              {
                provider: "BCT",
                name: "Banque centrale de Tunisie",
                lastSuccessAt: null,
                fallbackReason: "QUOTA",
                fallbackSince: "2026-10-27T14:00:10Z",
                retryAt: "2026-10-27T14:15:10Z",
              },
              {
                provider: "YAHOO_FINANCE",
                name: "Yahoo Finance",
                lastSuccessAt: "2026-10-27T14:00:00Z",
                fallbackReason: "QUOTA",
                fallbackSince: "2026-10-27T14:00:12Z",
                retryAt: "2026-10-27T14:15:12Z",
              },
            ],
          },
        }),
      ),
      ...engineSettingsHandlers(fakeEngineSettings({ mode: "REAL_DELAYED" })),
      ...modelParametersHandlers(),
    });
    await renderAppAt("/admin/simulation-settings");

    const providers = await screen.findByRole("list", {
      name: "Fournisseurs des cotations réelles",
    });
    const [bct, yahoo] = within(providers).getAllByRole("listitem");
    // 14:00 UTC = 15:00 à Tunis (fuseau des préférences de test)
    expect(yahoo).toHaveTextContent("Yahoo Finance : dernière réponse à 27/10/2026 15:00");
    expect(yahoo).toHaveTextContent(
      "repli de ses instruments sur le mode Simulé, prochain essai à 15:15:12",
    );
    expect(bct).toHaveTextContent("Banque centrale de Tunisie : aucune réponse pour l'instant");
    // Les deux en repli : toute la plateforme est simulée, premier essai à 15:15:10
    expect(providers.parentElement).toHaveTextContent(
      /Repli sur le mode Simulé : Banque centrale de Tunisie refuse de nouvelles questions \(quota atteint\) ; Yahoo Finance refuse de nouvelles questions \(quota atteint\)\..*Prochain essai à 15:15:10\./,
    );
  });

  it("passe en rejeu historique : date de départ dans l'historique, vitesse, version lue", async () => {
    const user = userEvent.setup();
    const fetchSpy = await openSettings();

    await user.click(await screen.findByRole("radio", { name: /Rejeu historique/ }));
    const date = screen.getByLabelText("Date de départ");
    expect(date).toHaveAttribute("min", "2007-01-03");
    expect(date).toHaveAttribute("max", "2026-10-26");
    expect(
      screen.getByText(/Historique de tous les instruments du 03\/01\/2007 au 26\/10\/2026/),
    ).toBeInTheDocument();
    await user.clear(date);
    await user.type(date, "2020-03-02");
    const speed = screen.getByLabelText("Vitesse du rejeu");
    await user.clear(speed);
    await user.type(speed, "1000");
    await user.click(screen.getByRole("button", { name: "Appliquer" }));

    await waitFor(() => {
      expect(useToastStore.getState().toasts.at(-1)?.title).toBe("Mode des données appliqué");
    });
    expect(sentUpdate(fetchSpy)).toEqual({
      mode: "HISTORICAL_REPLAY",
      replaySpeed: 1000,
      replayStartDate: "2020-03-02",
      version: 4,
    });
    // Le formulaire repart des réglages enregistrés (nouvelle version)
    await waitFor(() => {
      expect(screen.getByRole("radio", { name: /Rejeu historique/ })).toBeChecked();
    });
  });

  it("propose la première date possible quand la date enregistrée n'est plus dans l'historique", async () => {
    const user = userEvent.setup();
    await openSettings(
      engineSettingsHandlers(
        fakeEngineSettings({ replayStartDate: "2007-01-03", replayAvailableFrom: "2007-01-04" }),
      ),
    );

    await user.click(await screen.findByRole("radio", { name: /Rejeu historique/ }));

    expect(screen.getByLabelText("Date de départ")).toHaveValue("2007-01-04");
  });

  it("explique une vitesse hors limites ou une date manquante, sans rien envoyer", async () => {
    const user = userEvent.setup();
    const fetchSpy = await openSettings();

    await user.click(await screen.findByRole("radio", { name: /Rejeu historique/ }));
    await user.clear(screen.getByLabelText("Date de départ"));
    await user.clear(screen.getByLabelText("Vitesse du rejeu"));
    await user.type(screen.getByLabelText("Vitesse du rejeu"), "5000");
    await user.click(screen.getByRole("button", { name: "Appliquer" }));

    expect(await screen.findByText("1000 au plus.")).toBeInTheDocument();
    expect(screen.getByText("Choisissez la date de départ du rejeu.")).toBeInTheDocument();
    expect(sentUpdate(fetchSpy)).toBeNull();
  });

  it("signale des réglages modifiés entre-temps par un autre administrateur", async () => {
    const user = userEvent.setup();
    await openSettings(
      engineSettingsHandlers(fakeEngineSettings(), () =>
        jsonResponse(409, {
          status: 409,
          code: "SETTINGS_CHANGED",
          detail:
            "Les réglages ont été modifiés entre-temps : rechargez la page, puis recommencez.",
        }),
      ),
    );

    await user.click(await screen.findByRole("radio", { name: /Rejeu historique/ }));
    await user.click(screen.getByRole("button", { name: "Appliquer" }));

    const alert = await screen.findByRole("alert");
    expect(within(alert).getByText(/modifiés entre-temps/)).toBeInTheDocument();
  });

  it("règle la volatilité de Coca-Cola en pourcentage ; la décimale et la version lue sont envoyées", async () => {
    const user = userEvent.setup();
    const fetchSpy = await openSettings();

    // Un onglet par classe d'actifs, une colonne par paramètre de son modèle
    const table = await screen.findByRole("table", {
      name: "Paramètres des modèles de prix : Actions",
    });
    expect(within(table).getByRole("columnheader", { name: "Volatilité annuelle" })).toBeVisible();
    expect(screen.getByText("Modèle : Merton (avec sauts)")).toBeVisible();
    const coca = within(table).getByText("Coca-Cola").closest("tr");
    expect(coca).toHaveTextContent("19,00 %");
    await user.click(within(table).getByRole("button", { name: "Régler Coca-Cola" }));
    const dialog = await screen.findByRole("dialog", { name: "Coca-Cola (KO)" });
    const volatility = within(dialog).getByLabelText("Volatilité annuelle (%)");
    expect(volatility).toHaveValue(19);
    expect(within(dialog).getByText("Entre 1 et 200 %.")).toBeInTheDocument();
    await user.clear(volatility);
    await user.type(volatility, "25");
    await user.click(within(dialog).getByRole("button", { name: "Appliquer" }));

    await waitFor(() => {
      expect(useToastStore.getState().toasts.at(-1)?.title).toBe("Paramètres appliqués");
    });
    const call = fetchSpy.mock.calls.find(([url]) =>
      url.endsWith("/model-parameters/instruments/KO"),
    );
    expect(sentJson(call?.[1])).toEqual({
      parameters: [
        { name: "drift", value: 0.06 },
        { name: "volatility", value: 0.25 },
        { name: "jumpIntensity", value: 0.5 },
        { name: "jumpMean", value: -0.04 },
        { name: "jumpVolatility", value: 0.06 },
      ],
      version: 3,
    });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("refuse une valeur hors des bornes, sans rien envoyer", async () => {
    const user = userEvent.setup();
    const fetchSpy = await openSettings();

    await user.click(await screen.findByRole("button", { name: "Régler Coca-Cola" }));
    const dialog = await screen.findByRole("dialog", { name: "Coca-Cola (KO)" });
    const volatility = within(dialog).getByLabelText("Volatilité annuelle (%)");
    await user.clear(volatility);
    await user.type(volatility, "250");
    await user.click(within(dialog).getByRole("button", { name: "Appliquer" }));

    expect(await within(dialog).findByText("200 au plus.")).toBeInTheDocument();
    expect(fetchSpy.mock.calls.some(([url]) => url.includes("/model-parameters/instruments"))).toBe(
      false,
    );
  });

  it("explique dans la fenêtre des paramètres modifiés entre-temps", async () => {
    const user = userEvent.setup();
    await openSettings({
      ...engineSettingsHandlers(),
      ...modelParametersHandlers(undefined, () =>
        jsonResponse(409, {
          status: 409,
          code: "PARAMETERS_CHANGED",
          detail:
            "Les paramètres ont été modifiés entre-temps : rechargez la page, puis recommencez.",
        }),
      ),
    });

    await user.click(await screen.findByRole("button", { name: "Régler Coca-Cola" }));
    const dialog = await screen.findByRole("dialog", { name: "Coca-Cola (KO)" });
    await user.click(within(dialog).getByRole("button", { name: "Appliquer" }));

    expect(await within(dialog).findByText(/modifiés entre-temps/)).toBeInTheDocument();
  });

  it("une obligation suit sa courbe ; la courbe se règle en points de taux", async () => {
    const user = userEvent.setup();
    await openSettings();

    await user.click(await screen.findByRole("tab", { name: "Obligations (1)" }));
    const table = screen.getByRole("table", {
      name: "Paramètres des modèles de prix : Obligations",
    });
    const bond = within(table).getByText("Trésor US 3,75 % 2028").closest("tr");
    expect(bond).toHaveTextContent("Suit la courbe des taux en USD : réglez-la ci-dessous");
    expect(within(bond as HTMLElement).queryByRole("button")).not.toBeInTheDocument();
    const curves = screen.getByRole("table", { name: "Dynamique des courbes des taux" });
    expect(curves).toHaveTextContent("Volatilité du niveau : 0,80 pt");
    await user.click(within(curves).getByRole("button", { name: "Régler la courbe en USD" }));
    const dialog = await screen.findByRole("dialog", { name: "Courbe des taux en USD" });
    expect(within(dialog).getByLabelText("Volatilité du niveau (points)")).toHaveValue(0.8);
    expect(within(dialog).getByLabelText("Vitesse de retour (par an)")).toHaveValue(0.5);
  });

  it("retrouve un instrument par la recherche, et dit quand aucun ne correspond", async () => {
    const user = userEvent.setup();
    await openSettings();
    const search = await screen.findByLabelText("Rechercher un instrument");

    // Le pétrole est une matière première : seul son onglet reste, ouvert
    await user.type(search, "petrole");
    expect(screen.getByRole("tab", { name: "Matières premières (1)" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.queryByRole("tab", { name: /^Actions/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Régler Pétrole WTI" })).toBeInTheDocument();

    await user.clear(search);
    await user.type(search, "introuvable");
    expect(screen.getByText("Aucun instrument ne correspond")).toBeInTheDocument();
  });

  it("le prix d'équilibre d'une matière première se règle dans sa devise", async () => {
    const user = userEvent.setup();
    await openSettings();

    await user.click(await screen.findByRole("tab", { name: "Matières premières (1)" }));
    await user.click(screen.getByRole("button", { name: "Régler Pétrole WTI" }));
    const dialog = await screen.findByRole("dialog", { name: "Pétrole WTI (CL)" });

    expect(within(dialog).getByLabelText("Prix d'équilibre (USD)")).toHaveValue(100.15);
  });
});

describe("Coûts d'exécution (TRD-02, ADM-06)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("affiche les coûts de chaque classe et règle ceux des actions", async () => {
    const update = vi.fn<FakeHandler>((init) => {
      const body = sentJson(init) as { version: number };
      return jsonResponse(200, {
        ...FAKE_EXECUTION_MODEL.assetClasses[0],
        spreadBps: "6",
        version: body.version + 1,
      });
    });
    await openSettings({
      ...engineSettingsHandlers(),
      "PUT /api/v1/market/execution-parameters/EQUITY": update,
    });
    const user = userEvent.setup();

    const table = await screen.findByRole("table", {
      name: "Coûts d'exécution par classe d'actifs",
    });
    expect(table).toHaveTextContent("Actions");
    expect(table).toHaveTextContent("Devises");
    await user.click(within(table).getByRole("button", { name: "Régler les coûts : Actions" }));
    const dialog = await screen.findByRole("dialog", { name: "Coûts d'exécution : Actions" });
    const spread = within(dialog).getByLabelText("Fourchette");
    await user.clear(spread);
    await user.type(spread, "6");
    await user.click(within(dialog).getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => {
      expect(update).toHaveBeenCalledTimes(1);
    });
    expect(sentJson(update.mock.calls[0]?.[0])).toMatchObject({
      spreadBps: "6",
      commissionBps: "10",
      version: 1,
    });
  });
});
