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
  FAKE_MODEL_PARAMETERS,
  fakeEngineSettings,
  fakeMarketStatus,
  marketHandlers,
  modelParametersHandlers,
  quoteHandlers,
} from "@/test/fake-market";
import { bodiesSentTo } from "@/test/fake-home";
import { useToastStore } from "@/shared/ui/toast-store";
import { jsonResponse, renderAppAt } from "@/test/render";

const ADMIN = fakeAccount();
const PAGE = "/admin/simulation-settings";
const ISLAMIC_THRESHOLDS_PATH = "/api/v1/market/islamic-screening/thresholds";
const ISLAMIC_THRESHOLDS = `GET ${ISLAMIC_THRESHOLDS_PATH}`;

async function openSettings(handlers = engineSettingsHandlers(), path = PAGE) {
  const fetchSpy = stubPlatform({
    ...sessionHandlers(ADMIN),
    ...marketHandlers(),
    ...quoteHandlers(),
    ...modelParametersHandlers(),
    ...executionParametersHandlers(),
    ...handlers,
  });
  await renderAppAt(path);
  return fetchSpy;
}

function sentUpdate(fetchSpy: ReturnType<typeof stubPlatform>): unknown {
  const call = fetchSpy.mock.calls.find(([, init]) => init?.method === "PUT");
  return sentJson(call?.[1]);
}

/** « Appliquer », puis la fenêtre de confirmation : la liste des changements qu'elle annonce. */
async function applyAndReview(user: ReturnType<typeof userEvent.setup>, scope?: HTMLElement) {
  const root = scope === undefined ? screen : within(scope);
  await user.click(root.getByRole("button", { name: "Appliquer" }));
  return screen.findByRole("list", { name: "Changements à confirmer" });
}

const AUDIT_ENTRY = {
  occurredAt: "2026-11-02T09:15:00Z",
  actorId: "11111111-2222-3333-4444-555555555555",
  actorDisplayName: "Admin (démo)",
  actorRoles: ["ADMIN"],
  targetDisplayName: null,
  correlationId: "trace-1",
  previousHash: "0".repeat(64),
  hash: "ab".repeat(32),
};

describe("Paramètres de simulation : mode et rejeu (ADM-06)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("montre le mode actif, les trois modes possibles et celui par défaut", async () => {
    await openSettings();

    expect(
      await screen.findByRole("heading", { name: "Paramètres de simulation" }),
    ).toBeInTheDocument();
    expect(await screen.findByRole("radio", { name: /^Simulé/ })).toBeChecked();
    expect(screen.getByRole("radio", { name: /Rejeu historique/ })).toBeEnabled();
    const realDelayed = screen.getByRole("radio", { name: /Réel différé/ });
    expect(realDelayed.closest("label")).toHaveTextContent(
      /Réel différé · par défaut.*Vrais cours publics/,
    );
    // Le détail des sources est dans le panneau voisin, à côté du choix
    // Les obligations y sont calculées sur les courbes officielles, pas simulées (EXT-241, V-38)
    expect(screen.getByRole("list", { name: "D'où viennent les prix" })).toHaveTextContent(
      /Yahoo Finance et BCT ; obligations calculées sur les courbes officielles ; BTA et TUNINDEX simulés. Une source muette repasse au Simulé/,
    );
    expect(screen.queryByLabelText("Vitesse du rejeu")).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Mode et rejeu" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("passe en Réel différé après confirmation : aucun réglage de rejeu, la version lue", async () => {
    const user = userEvent.setup();
    const fetchSpy = await openSettings();

    await user.click(await screen.findByRole("radio", { name: /Réel différé/ }));
    const changes = await applyAndReview(user);
    expect(changes).toHaveTextContent("Mode des données : Simulé → devient Réel différé");
    expect(sentUpdate(fetchSpy)).toBeNull();
    await user.click(screen.getByRole("button", { name: "Confirmer" }));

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

  it("« Revenir » ferme la confirmation sans rien envoyer", async () => {
    const user = userEvent.setup();
    const fetchSpy = await openSettings();

    await user.click(await screen.findByRole("radio", { name: /Réel différé/ }));
    await applyAndReview(user);
    await user.click(screen.getByRole("button", { name: "Revenir" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Réel différé/ })).toBeChecked();
    expect(sentUpdate(fetchSpy)).toBeNull();
  });

  it("dit qu'aucun réglage ne change, sans rien envoyer", async () => {
    const user = userEvent.setup();
    const fetchSpy = await openSettings();

    await user.click(await screen.findByRole("button", { name: "Appliquer" }));

    expect(
      await screen.findByText("Aucun changement : ces réglages sont déjà en vigueur."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(sentUpdate(fetchSpy)).toBeNull();
  });

  it("« Réinitialiser » remet le mode et la vitesse par défaut, à confirmer", async () => {
    const user = userEvent.setup();
    const fetchSpy = await openSettings(
      engineSettingsHandlers(
        fakeEngineSettings({
          mode: "HISTORICAL_REPLAY",
          replaySpeed: 1000,
          replayStartDate: "2020-03-02",
        }),
      ),
    );

    await user.click(await screen.findByRole("button", { name: "Réinitialiser" }));
    expect(screen.getByRole("radio", { name: /Réel différé/ })).toBeChecked();
    expect(screen.getByRole("button", { name: "Réinitialiser" })).toBeDisabled();
    const changes = await applyAndReview(user);
    expect(changes).toHaveTextContent("Mode des données : Rejeu historique → devient Réel différé");
    expect(changes).toHaveTextContent("Vitesse du rejeu : ×1000 → devient ×60");
    await user.click(screen.getByRole("button", { name: "Confirmer" }));

    await waitFor(() => {
      expect(sentUpdate(fetchSpy)).toEqual({
        mode: "REAL_DELAYED",
        replaySpeed: 60,
        replayStartDate: "2020-03-02",
        version: 4,
      });
    });
  });

  it("donne l'état du fournisseur et explique un fil interrompu (EXT-56)", async () => {
    stubPlatform({
      ...sessionHandlers(ADMIN),
      ...marketHandlers(),
      ...quoteHandlers(
        undefined,
        fakeMarketStatus({
          mode: "REAL_DELAYED",
          source: "REAL_DELAYED",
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
    await renderAppAt(PAGE);

    const providers = await screen.findByRole("list", {
      name: "Fournisseurs des cotations réelles",
    });
    const [bct, yahoo] = within(providers).getAllByRole("listitem");
    // 14:00 UTC = 15:00 à Tunis (fuseau des préférences de test)
    expect(yahoo).toHaveTextContent("Yahoo Finance : dernière réponse le 27/10/2026 à 15:00");
    expect(yahoo).toHaveTextContent(
      "fil interrompu, ses instruments gardent leur dernier vrai cours, prochain essai à 15:15:12",
    );
    expect(bct).toHaveTextContent("Banque centrale de Tunisie : aucune réponse pour l'instant");
    // Les deux se taisent : fil interrompu partout, derniers vrais cours, premier essai à 15:15:10
    expect(providers.parentElement).toHaveTextContent(
      /Fil interrompu : Banque centrale de Tunisie refuse de nouvelles questions \(quota atteint\) ; Yahoo Finance refuse de nouvelles questions \(quota atteint\)\. Chaque instrument garde son dernier vrai cours, avec son heure ; aucun prix simulé ne le remplace\..*Prochain essai à 15:15:10\./,
    );
  });

  it("passe en rejeu historique : date, vitesse et aperçu de la séance rejouée", async () => {
    const user = userEvent.setup();
    const fetchSpy = await openSettings();

    await user.click(await screen.findByRole("radio", { name: /Rejeu historique/ }));
    const date = screen.getByLabelText("Date de départ");
    // Les bornes de l'historique : une date hors de lui est signalée (champ jj/mm/aaaa, EXT-243)
    await user.clear(date);
    await user.type(date, "02012007");
    await user.tab();
    expect(date).toHaveAccessibleDescription(/Au plus tôt le 03\/01\/2007\./);
    await user.clear(date);
    await user.type(date, "27102026");
    await user.tab();
    expect(date).toHaveAccessibleDescription(/Au plus tard le 26\/10\/2026\./);
    expect(
      screen.getByText(/Historique de tous les instruments du 03\/01\/2007 au 26\/10\/2026/),
    ).toBeInTheDocument();
    expect(screen.getByText(/de 1 \(temps réel\) à 1 000 ; par défaut : 60\./)).toBeInTheDocument();
    expect(screen.getByText(/rejouée en 6 min 30 s\./)).toBeInTheDocument();
    await user.clear(date);
    await user.type(date, "02032020");
    const speed = screen.getByLabelText("Vitesse du rejeu");
    await user.clear(speed);
    await user.type(speed, "1000");
    expect(screen.getByText(/rejouée en 23 s\./)).toBeInTheDocument();
    const changes = await applyAndReview(user);
    expect(changes).toHaveTextContent("Date de départ du rejeu : aucune → devient 02/03/2020");
    await user.click(screen.getByRole("button", { name: "Confirmer" }));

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

    expect(screen.getByLabelText("Date de départ")).toHaveValue("04/01/2007");
  });

  it("explique une vitesse hors limites ou une date manquante, sans rien envoyer", async () => {
    const user = userEvent.setup();
    const fetchSpy = await openSettings();

    await user.click(await screen.findByRole("radio", { name: /Rejeu historique/ }));
    await user.clear(screen.getByLabelText("Date de départ"));
    await user.clear(screen.getByLabelText("Vitesse du rejeu"));
    await user.type(screen.getByLabelText("Vitesse du rejeu"), "5000");
    await user.click(screen.getByRole("button", { name: "Appliquer" }));

    expect(await screen.findByText("1 000 au plus.")).toBeInTheDocument();
    expect(screen.getByText("Choisissez la date de départ du rejeu.")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(sentUpdate(fetchSpy)).toBeNull();
  });

  it("signale, dans la confirmation, des réglages modifiés entre-temps", async () => {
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
    await applyAndReview(user);
    await user.click(screen.getByRole("button", { name: "Confirmer" }));

    const dialog = screen.getByRole("dialog", { name: "Appliquer ces réglages ?" });
    const alert = await within(dialog).findByRole("alert");
    expect(within(alert).getByText(/modifiés entre-temps/)).toBeInTheDocument();
  });

  it("ouvre chacun de ses onglets au clic", async () => {
    const user = userEvent.setup();
    await openSettings({
      ...engineSettingsHandlers(),
      [ISLAMIC_THRESHOLDS]: () =>
        jsonResponse(200, {
          maxDebtShare: "0.30",
          maxCashShare: "0.30",
          maxNonCompliantRevenueShare: "0.05",
        }),
    });

    const tabs = within(await screen.findByRole("tablist")).getAllByRole("tab");
    for (const tab of tabs) {
      await user.click(tab);
      expect(tab).toHaveAttribute("aria-selected", "true");
    }
  });

  it("règle les trois seuils du filtre islamique, avec la mention à valider (EXT-17)", async () => {
    const user = userEvent.setup();
    const fetchSpy = await openSettings(
      {
        ...engineSettingsHandlers(),
        [ISLAMIC_THRESHOLDS]: () =>
          jsonResponse(200, {
            maxDebtShare: "0.30",
            maxCashShare: "0.30",
            maxNonCompliantRevenueShare: "0.05",
          }),
        [`PUT ${ISLAMIC_THRESHOLDS_PATH}`]: () => new Response(null, { status: 204 }),
      },
      `${PAGE}?onglet=conformite`,
    );

    expect(
      await screen.findByRole("heading", { name: "Filtre de conformité islamique" }),
    ).toBeVisible();
    expect(await screen.findByText("Hypothèse à valider par l'encadrant")).toBeVisible();
    expect(screen.getByLabelText(/Revenus non conformes/)).toHaveValue("0.05");

    await user.click(screen.getByRole("button", { name: "Enregistrer les seuils" }));

    expect(await screen.findByText("Seuils enregistrés")).toBeVisible();
    expect(bodiesSentTo(fetchSpy, "PUT", ISLAMIC_THRESHOLDS_PATH)).toEqual([
      { maxDebtShare: "0.30", maxCashShare: "0.30", maxNonCompliantRevenueShare: "0.05" },
    ]);
  });

  it("garde l'onglet ouvert dans l'adresse", async () => {
    const user = userEvent.setup();
    stubPlatform({
      ...sessionHandlers(ADMIN),
      ...marketHandlers(),
      ...quoteHandlers(),
      ...modelParametersHandlers(),
      ...executionParametersHandlers(),
      ...engineSettingsHandlers(),
    });
    const { router } = await renderAppAt(`${PAGE}?onglet=courbes`);

    expect(await screen.findByRole("tab", { name: "Courbes des taux" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(
      await screen.findByRole("table", { name: "Dynamique des courbes des taux" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Exécution" }));
    expect(router.state.location.search).toBe("?onglet=execution");
    expect(
      await screen.findByRole("table", { name: "Coûts d'exécution par classe d'actifs" }),
    ).toBeInTheDocument();
  });
});

describe("Paramètres de simulation : modèles de prix (ADM-06)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const MODELS = `${PAGE}?onglet=modeles`;

  it("règle la volatilité de Coca-Cola : explication, bornes, défaut, aperçu, confirmation", async () => {
    const user = userEvent.setup();
    const fetchSpy = await openSettings(engineSettingsHandlers(), MODELS);

    // Un onglet par classe d'actifs, une colonne par paramètre de son modèle
    const table = await screen.findByRole("table", {
      name: "Paramètres des modèles de prix : Actions",
    });
    expect(within(table).getByRole("columnheader", { name: "Volatilité annuelle" })).toBeVisible();
    expect(screen.getByText("Modèle : Merton (avec sauts)")).toBeVisible();
    const coca = within(table).getByText("Coca-Cola").closest("tr");
    expect(coca).toHaveTextContent("19,00 %");
    expect(coca).not.toHaveTextContent("réglé");
    await user.click(within(table).getByRole("button", { name: "Régler Coca-Cola" }));
    const dialog = await screen.findByRole("dialog", { name: "Coca-Cola (KO)" });
    const volatility = within(dialog).getByLabelText("Volatilité annuelle (%)");
    expect(volatility).toHaveValue(19);
    expect(
      within(dialog).getByText(
        "Ampleur des variations au hasard : plus elle est haute, plus le prix bouge. Entre 1 et 200 %. Par défaut : 19 %.",
      ),
    ).toBeInTheDocument();
    expect(within(dialog).getByText(/Une séance typique : ±1,20 %/)).toBeInTheDocument();
    expect(within(dialog).getByText(/Saut moyen du prix : -3,7 %/)).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Réinitialiser" })).toBeDisabled();
    await user.clear(volatility);
    await user.type(volatility, "25");
    expect(within(dialog).getByText(/Une séance typique : ±1,57 %/)).toBeInTheDocument();
    const changes = await applyAndReview(user, dialog);
    expect(changes).toHaveTextContent("Volatilité annuelle : 19,00 % → devient 25,00 %");
    expect(fetchSpy.mock.calls.some(([url]) => url.includes("/instruments/KO"))).toBe(false);
    await user.click(within(dialog).getByRole("button", { name: "Confirmer" }));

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

  it("signale un instrument réglé et « Réinitialiser » rend ses valeurs par défaut", async () => {
    const user = userEvent.setup();
    const [cocaCola, ...others] = FAKE_MODEL_PARAMETERS.instruments;
    if (cocaCola === undefined) {
      throw new Error("Coca-Cola manque aux paramètres de test");
    }
    const adjusted = {
      ...FAKE_MODEL_PARAMETERS,
      instruments: [
        {
          ...cocaCola,
          parameters: cocaCola.parameters.map((parameter) =>
            parameter.name === "volatility" ? { ...parameter, value: 0.25 } : parameter,
          ),
        },
        ...others,
      ],
    };
    const fetchSpy = await openSettings(
      { ...engineSettingsHandlers(), ...modelParametersHandlers(adjusted) },
      MODELS,
    );

    const table = await screen.findByRole("table", {
      name: "Paramètres des modèles de prix : Actions",
    });
    expect(within(table).getByText("Coca-Cola").closest("tr")).toHaveTextContent("KO · réglé");
    await user.click(within(table).getByRole("button", { name: "Régler Coca-Cola" }));
    const dialog = await screen.findByRole("dialog", { name: "Coca-Cola (KO)" });
    await user.click(within(dialog).getByRole("button", { name: "Réinitialiser" }));
    expect(within(dialog).getByLabelText("Volatilité annuelle (%)")).toHaveValue(19);
    const changes = await applyAndReview(user, dialog);
    expect(changes).toHaveTextContent("Volatilité annuelle : 25,00 % → devient 19,00 %");
    await user.click(within(dialog).getByRole("button", { name: "Confirmer" }));

    await waitFor(() => {
      const call = fetchSpy.mock.calls.find(([url]) => url.endsWith("/instruments/KO"));
      expect(sentJson(call?.[1])).toMatchObject({
        parameters: expect.arrayContaining([{ name: "volatility", value: 0.19 }]) as unknown,
      });
    });
  });

  it("dit qu'aucune valeur ne change, et refuse une valeur hors des bornes, sans rien envoyer", async () => {
    const user = userEvent.setup();
    const fetchSpy = await openSettings(engineSettingsHandlers(), MODELS);

    await user.click(await screen.findByRole("button", { name: "Régler Coca-Cola" }));
    const dialog = await screen.findByRole("dialog", { name: "Coca-Cola (KO)" });
    await user.click(within(dialog).getByRole("button", { name: "Appliquer" }));
    expect(
      await within(dialog).findByText("Aucun changement : ces valeurs sont déjà en vigueur."),
    ).toBeInTheDocument();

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
    await openSettings(
      {
        ...engineSettingsHandlers(),
        ...modelParametersHandlers(undefined, () =>
          jsonResponse(409, {
            status: 409,
            code: "PARAMETERS_CHANGED",
            detail:
              "Les paramètres ont été modifiés entre-temps : rechargez la page, puis recommencez.",
          }),
        ),
      },
      MODELS,
    );

    await user.click(await screen.findByRole("button", { name: "Régler Coca-Cola" }));
    const dialog = await screen.findByRole("dialog", { name: "Coca-Cola (KO)" });
    const volatility = within(dialog).getByLabelText("Volatilité annuelle (%)");
    await user.clear(volatility);
    await user.type(volatility, "25");
    await applyAndReview(user, dialog);
    await user.click(within(dialog).getByRole("button", { name: "Confirmer" }));

    expect(await within(dialog).findByText(/modifiés entre-temps/)).toBeInTheDocument();
  });

  it("une obligation suit la courbe de sa devise, réglée dans son onglet", async () => {
    const user = userEvent.setup();
    await openSettings(engineSettingsHandlers(), MODELS);

    await user.click(await screen.findByRole("tab", { name: "Obligations (1)" }));
    const table = screen.getByRole("table", {
      name: "Paramètres des modèles de prix : Obligations",
    });
    const bond = within(table).getByText("Trésor US 3,75 % 2028").closest("tr");
    expect(bond).toHaveTextContent(
      "Suit la courbe des taux en USD : réglez-la dans « Courbes des taux »",
    );
    expect(within(bond as HTMLElement).queryByRole("button")).not.toBeInTheDocument();
  });

  it("retrouve un instrument par la recherche, et dit quand aucun ne correspond", async () => {
    const user = userEvent.setup();
    await openSettings(engineSettingsHandlers(), MODELS);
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
    await openSettings(engineSettingsHandlers(), MODELS);

    await user.click(await screen.findByRole("tab", { name: "Matières premières (1)" }));
    await user.click(screen.getByRole("button", { name: "Régler Pétrole WTI" }));
    const dialog = await screen.findByRole("dialog", { name: "Pétrole WTI (CL)" });

    expect(within(dialog).getByLabelText("Prix d'équilibre (USD)")).toHaveValue(100.15);
    expect(within(dialog).getByText(/Le prix est attiré vers 100,15 USD\./)).toBeInTheDocument();
    expect(
      within(dialog).getByText(/La moitié d'un écart à l'équilibre se résorbe en 175 séances\./),
    ).toBeInTheDocument();
  });
});

describe("Paramètres de simulation : courbes des taux (ADM-06)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("règle la courbe en points de taux, avec l'aperçu du mouvement d'une séance", async () => {
    const user = userEvent.setup();
    await openSettings(engineSettingsHandlers(), `${PAGE}?onglet=courbes`);

    const curves = await screen.findByRole("table", { name: "Dynamique des courbes des taux" });
    expect(curves).toHaveTextContent("Volatilité du niveau : 0,80 pt");
    await user.click(within(curves).getByRole("button", { name: "Régler la courbe en USD" }));
    const dialog = await screen.findByRole("dialog", { name: "Courbe des taux en USD" });
    expect(within(dialog).getByLabelText("Volatilité du niveau (points)")).toHaveValue(0.8);
    expect(within(dialog).getByLabelText("Vitesse de retour (par an)")).toHaveValue(0.5);
    expect(within(dialog).getAllByText(/Une séance typique : ±5,0 points de base\./)).toHaveLength(
      1,
    );
  });
});

describe("Paramètres de simulation : coûts d'exécution (TRD-02, ADM-06)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("affiche les coûts de chaque classe, l'aperçu d'un ordre type, et règle ceux des actions", async () => {
    const update = vi.fn<FakeHandler>((init) => {
      const body = sentJson(init) as { version: number };
      return jsonResponse(200, {
        ...FAKE_EXECUTION_MODEL.assetClasses[0],
        spreadBps: "6",
        version: body.version + 1,
      });
    });
    await openSettings(
      {
        ...engineSettingsHandlers(),
        "PUT /api/v1/market/execution-parameters/EQUITY": update,
      },
      `${PAGE}?onglet=execution`,
    );
    const user = userEvent.setup();

    const table = await screen.findByRole("table", {
      name: "Coûts d'exécution par classe d'actifs",
    });
    expect(table).toHaveTextContent("Actions");
    expect(table).toHaveTextContent("Devises");
    await user.click(within(table).getByRole("button", { name: "Régler les coûts : Actions" }));
    const dialog = await screen.findByRole("dialog", { name: "Coûts d'exécution : Actions" });
    expect(
      within(dialog).getByText(/Points de base ; entre 0 et 500 ; par défaut : 5\./),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        /coûte environ 20,4 points de base : fourchette 2,5, frais 10,0, glissement 7,9/,
      ),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Réinitialiser" })).toBeDisabled();
    const spread = within(dialog).getByLabelText("Fourchette");
    await user.clear(spread);
    await user.type(spread, "6");
    expect(within(dialog).getByText(/coûte environ 20,9 points de base/)).toBeInTheDocument();
    const changes = await applyAndReview(user, dialog);
    expect(changes).toHaveTextContent("Fourchette : 5 → devient 6");
    expect(update).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: "Confirmer" }));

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

describe("Paramètres de simulation : historique des modifications (ADM-06)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const HISTORY = `${PAGE}?onglet=historique`;
  /**
   * L'historique lit le journal d'audit après l'ouverture de l'écran (onglet, puis requête) : quand
   * toute la suite tourne en parallèle, cela dépasse parfois l'attente d'une seconde par défaut.
   */
  const HISTORY_LOADED = { timeout: 3000 };

  it("lit les modifications dans le journal d'audit, rendues lisibles", async () => {
    const entries = [
      {
        ...AUDIT_ENTRY,
        id: 3,
        action: "SIMULATION_PARAMETERS_CHANGED",
        actionLabel: "Paramètres des modèles modifiés",
        targetType: "INSTRUMENT",
        targetId: "KO",
        details: { volatility: "0.19 → 0.25" },
      },
      {
        ...AUDIT_ENTRY,
        id: 2,
        action: "SIMULATION_SETTINGS_CHANGED",
        actionLabel: "Paramètres de simulation modifiés",
        targetType: "ENGINE_SETTINGS",
        targetId: "market-engine",
        details: { mode: "SIMULATED → REAL_DELAYED", replayStartDate: "— → 2020-03-02" },
      },
      {
        ...AUDIT_ENTRY,
        id: 1,
        action: "EXECUTION_PARAMETERS_CHANGED",
        actionLabel: "Paramètres d'exécution modifiés",
        targetType: "ASSET_CLASS",
        targetId: "EQUITY",
        details: { spreadBps: "5 → 6" },
      },
    ];
    const fetchSpy = await openSettings(
      {
        ...engineSettingsHandlers(),
        "GET /api/v1/admin/audit-logs": () =>
          jsonResponse(200, { items: entries, page: 0, size: 20, totalCount: 3 }),
      },
      HISTORY,
    );

    const table = await screen.findByRole(
      "table",
      { name: "Historique des modifications des paramètres" },
      HISTORY_LOADED,
    );
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows[0]).toHaveTextContent("Modèle de prix : KO");
    expect(rows[0]).toHaveTextContent("Volatilité annuelle : 19,00 % → devient 25,00 %");
    expect(rows[0]).toHaveTextContent("Admin (démo) (Administrateur)");
    expect(rows[1]).toHaveTextContent("Mode des données : Simulé → devient Réel différé");
    expect(rows[1]).toHaveTextContent("Date de départ du rejeu : aucune → devient 02/03/2020");
    expect(rows[2]).toHaveTextContent("Coûts d'exécution : Actions");
    expect(rows[2]).toHaveTextContent("Fourchette : 5 → devient 6");
    // Les trois actions des paramètres de simulation, les plus récentes d'abord
    const call = fetchSpy.mock.calls.find(([url]) => url.includes("/admin/audit-logs?"));
    const query = new URL(call?.[0] ?? "", "https://floorlight.test").searchParams;
    expect(query.getAll("action")).toEqual([
      "SIMULATION_SETTINGS_CHANGED",
      "SIMULATION_PARAMETERS_CHANGED",
      "EXECUTION_PARAMETERS_CHANGED",
    ]);
    expect(query.get("direction")).toBe("DESC");
  });

  it("dit quand aucun administrateur n'a rien changé", async () => {
    await openSettings(
      {
        ...engineSettingsHandlers(),
        "GET /api/v1/admin/audit-logs": () =>
          jsonResponse(200, { items: [], page: 0, size: 20, totalCount: 0 }),
      },
      HISTORY,
    );

    expect(await screen.findByText("Aucune modification", {}, HISTORY_LOADED)).toBeInTheDocument();
  });

  it("explique un journal illisible et propose de réessayer", async () => {
    await openSettings(
      {
        ...engineSettingsHandlers(),
        "GET /api/v1/admin/audit-logs": () =>
          jsonResponse(503, {
            status: 503,
            code: "SERVICE_UNAVAILABLE",
            detail: "Le journal d'audit ne répond pas : réessayez dans un instant.",
          }),
      },
      HISTORY,
    );

    expect(
      await screen.findByText(
        "Le journal d'audit ne répond pas : réessayez dans un instant.",
        {},
        HISTORY_LOADED,
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Réessayer/ })).toBeInTheDocument();
  });
});
