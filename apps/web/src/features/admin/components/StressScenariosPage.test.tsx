import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type {
  ManagedScenarioResponse,
  ShockBoundsResponse,
  ThresholdResponse,
} from "@/shared/lib/api/generated/risk-lab";
import {
  fakeAccount,
  type FakeHandler,
  sentJson,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import { jsonResponse, renderAppAt } from "@/test/render";

const ADMIN = fakeAccount({ roles: ["ADMIN"], permissions: ["stress_scenario:manage"] });
const ANALYST = fakeAccount({ roles: ["ANALYST"], permissions: ["stress_test:run"] });
const ROUTE = "/api/v1/risk-lab/admin";
const RECESSION: ManagedScenarioResponse = {
  code: "RECESSION",
  kind: "PREDEFINED",
  name: "Récession",
  description: "Le PIB recule.",
  horizon: 3,
  years: [2025, 2026, 2027],
  shocks: [
    { variable: "GDP_GROWTH", label: "Croissance du PIB", unit: "points", values: [-3, -2, -1] },
  ],
  isArchived: false,
  rationale: "Une récession sévère mais plausible.",
};
const SHARED: ManagedScenarioResponse = {
  ...RECESSION,
  code: "9a1d2c3e-0000-4000-8000-000000000001",
  kind: "SHARED",
  name: "Choc partagé",
  horizon: 2,
  years: [2025, 2026],
  rationale: "Publié par un administrateur : ses valeurs sont les siennes.",
};
const SOLVENCY: ThresholdResponse = {
  code: "SOLVENCY_RATIO",
  label: "Ratio de solvabilité",
  orange: 0.12,
  red: 0.1,
  defaultOrange: 0.12,
  defaultRed: 0.1,
  isLowBad: true,
  changedAt: null,
  basis: "REGULATORY",
  basisText: "Rouge : le minimum réglementaire de 10 % (BCT, circulaire 2018-06).",
  sourceName: "Banque centrale de Tunisie, Rapport annuel sur la supervision bancaire 2024",
  sourceUrl: "https://www.bct.gov.tn/bct/siteprod/documents/sup_bc_fr_2024.pdf",
  baseYear: 2024,
  conventionalValue: 0.139,
  islamicValue: 0.134,
};
const BOUNDS: ShockBoundsResponse[] = [
  {
    variable: "GDP_GROWTH",
    label: "Croissance du PIB",
    minimum: -10,
    maximum: 5,
    unit: "points",
    years: [2025, 2026, 2027],
  },
];

function stubAdmin(handlers: Record<string, FakeHandler> = {}, account = ADMIN) {
  return stubPlatform({
    ...sessionHandlers(account),
    [`GET ${ROUTE}/stress-scenarios`]: () => jsonResponse(200, [RECESSION, SHARED]),
    [`GET ${ROUTE}/stress-thresholds`]: () => jsonResponse(200, [SOLVENCY]),
    "GET /api/v1/risk-lab/scenarios/bounds": () => jsonResponse(200, BOUNDS),
    ...handlers,
  });
}

describe("Scénarios de stress et seuils (ADM-05)", () => {
  it("liste les scénarios : on part d'un modèle, on modifie un scénario partagé", async () => {
    stubAdmin();
    await renderAppAt("/stress-testing/scenarios-and-thresholds");

    const table = await screen.findByRole("table", { name: "Scénarios de stress" });
    const model = within(table).getByRole("row", { name: /Récession/ });
    expect(model).toHaveTextContent("Modèle");
    expect(within(model).getByRole("button", { name: "En partir : Récession" })).toBeEnabled();
    expect(
      within(model).queryByRole("button", { name: "Modifier Récession" }),
    ).not.toBeInTheDocument();
    const shared = within(table).getByRole("row", { name: /Choc partagé/ });
    expect(shared).toHaveTextContent("Partagé");
    expect(within(shared).getByRole("button", { name: "Modifier Choc partagé" })).toBeEnabled();
  });

  it("dit pourquoi, comment, ce qu'il change et d'où vient chaque valeur (EXT-71)", async () => {
    stubAdmin();
    await renderAppAt("/stress-testing/scenarios-and-thresholds");

    await userEvent.click(await screen.findByText("Comprendre cet écran"));
    const guide = await screen.findByRole("region", { name: "Comprendre cet écran" });
    for (const question of [
      "Pourquoi cet écran ?",
      "Comment ?",
      "Ce qu'il change",
      "D'où vient chaque valeur ?",
    ]) {
      expect(within(guide).getByText(question)).toBeVisible();
    }
    // Un seuil : sa règle, sa source, et les banques au départ
    const thresholds = await screen.findByRole("table", { name: "Seuils des zones" });
    const solvency = within(thresholds).getByRole("row", { name: /Ratio de solvabilité/ });
    expect(solvency).toHaveTextContent("Règle de la BCT");
    expect(within(solvency).getByRole("link", { name: /La source/ })).toHaveAttribute(
      "href",
      "https://www.bct.gov.tn/bct/siteprod/documents/sup_bc_fr_2024.pdf",
    );
    expect(solvency).toHaveTextContent(/13,9\s%/);
    expect(
      within(thresholds).getByRole("columnheader", { name: "Conventionnelles fin 2024" }),
    ).toBeInTheDocument();
    // Un scénario : ses années et d'où viennent ses chiffres
    const scenarios = await screen.findByRole("table", { name: "Scénarios de stress" });
    const model = within(scenarios).getByRole("row", { name: /Récession/ });
    expect(model).toHaveTextContent("2025 à 2027");
    expect(model).toHaveTextContent("Une récession sévère mais plausible.");
  });

  it("l'ancienne adresse de l'administration mène à l'écran, dans la section Stress testing", async () => {
    stubAdmin();
    await renderAppAt("/admin/stress-scenarios");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Scénarios et seuils" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: /Stress testing/ })).toHaveAttribute(
      "href",
      "/stress-testing",
    );
  });

  it("archive un scénario", async () => {
    const user = userEvent.setup();
    let sent: unknown = null;
    stubAdmin({
      [`PUT ${ROUTE}/stress-scenarios/RECESSION/status`]: (init) => {
        sent = sentJson(init);
        return jsonResponse(200, { ...RECESSION, isArchived: true });
      },
    });
    await renderAppAt("/stress-testing/scenarios-and-thresholds");

    await user.click(await screen.findByRole("button", { name: "Archiver Récession" }));

    await waitFor(() => {
      expect(sent).toEqual({ isArchived: true });
    });
  });

  it("publie un scénario : il faut un nom et au moins un choc", async () => {
    const user = userEvent.setup();
    let sent: unknown = null;
    stubAdmin({
      [`POST ${ROUTE}/stress-scenarios`]: (init) => {
        sent = sentJson(init);
        return jsonResponse(201, SHARED);
      },
    });
    await renderAppAt("/stress-testing/scenarios-and-thresholds");

    await user.click(await screen.findByRole("button", { name: "En partir : Récession" }));
    const dialog = await screen.findByRole("dialog", { name: "Publier un scénario" });
    const save = within(dialog).getByRole("button", { name: "Enregistrer le scénario" });
    expect(save).toBeDisabled();
    await user.type(within(dialog).getByLabelText("Nom du scénario"), "Récession longue");
    await user.click(save);

    await waitFor(() => {
      expect(sent).toMatchObject({
        name: "Récession longue",
        horizon: 3,
        shocks: [{ variable: "GDP_GROWTH", values: [-3, -2, -1] }],
      });
    });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("dit pourquoi le serveur refuse un scénario", async () => {
    const user = userEvent.setup();
    stubAdmin({
      [`PUT ${ROUTE}/stress-scenarios/${SHARED.code}`]: () =>
        jsonResponse(400, { detail: "Écart hors bornes pour : GDP_GROWTH." }),
    });
    await renderAppAt("/stress-testing/scenarios-and-thresholds");

    await user.click(await screen.findByRole("button", { name: "Modifier Choc partagé" }));
    const dialog = await screen.findByRole("dialog", { name: "Modifier Choc partagé" });
    await user.click(within(dialog).getByRole("button", { name: "Enregistrer le scénario" }));

    expect(await within(dialog).findByText(/Écart hors bornes/)).toBeVisible();
  });

  it("règle les seuils, et bloque un mauvais ordre avant de l'envoyer (ST-MDL-04)", async () => {
    const user = userEvent.setup();
    let sent: unknown = null;
    stubAdmin({
      [`PUT ${ROUTE}/stress-thresholds/SOLVENCY_RATIO`]: (init) => {
        sent = sentJson(init);
        return jsonResponse(200, { ...SOLVENCY, orange: 0.13 });
      },
    });
    await renderAppAt("/stress-testing/scenarios-and-thresholds");

    expect(await screen.findByRole("table", { name: "Seuils des zones" })).toHaveTextContent(
      /12,0\s%/,
    );
    await user.click(screen.getByRole("button", { name: "Régler Ratio de solvabilité" }));
    const dialog = await screen.findByRole("dialog");
    const orange = within(dialog).getByLabelText("Seuil orange (%)");
    const save = within(dialog).getByRole("button", { name: "Enregistrer les seuils" });

    await user.clear(orange);
    await user.type(orange, "8");
    expect(within(dialog).getByText("Seuils dans le mauvais ordre")).toBeVisible();
    expect(save).toBeDisabled();

    await user.clear(orange);
    await user.type(orange, "13");
    await user.click(save);

    await waitFor(() => {
      expect(sent).toMatchObject({ orange: 0.13, red: 0.1 });
    });
  });

  it("dit ce qui ne se charge pas, et propose de réessayer", async () => {
    stubAdmin({
      [`GET ${ROUTE}/stress-scenarios`]: () => jsonResponse(503, { detail: "Indisponible." }),
    });
    await renderAppAt("/stress-testing/scenarios-and-thresholds");

    expect(await screen.findByRole("button", { name: /Réessayer/ })).toBeVisible();
    expect(await screen.findByRole("table", { name: "Seuils des zones" })).toBeVisible();
  });

  it("se lit par l'analyste, sans rien qui écrive (EXT-123)", async () => {
    stubAdmin({}, ANALYST);
    await renderAppAt("/stress-testing/scenarios-and-thresholds");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Scénarios et seuils" }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Lecture seule")).toBeInTheDocument();
    expect(await screen.findAllByRole("table")).not.toHaveLength(0);
    expect(screen.queryByRole("button", { name: "Publier un scénario" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Régler / })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^Modifier |^En partir|^Archiver|^Réactiver/ }),
    ).not.toBeInTheDocument();
  });

  it("ne s'ouvre pas sans lecture du stress testing", async () => {
    stubAdmin({}, fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS }));
    await renderAppAt("/stress-testing/scenarios-and-thresholds");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Accès non autorisé" }),
    ).toBeInTheDocument();
  });
});
