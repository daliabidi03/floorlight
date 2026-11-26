import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type {
  AdminScenarioResponse,
  AdminScenarioSummaryResponse,
  ScenarioDefinitionSchemaInput,
} from "@/shared/lib/api/generated/market-engine";
import { fakeAccount, sentJson, sessionHandlers, stubPlatform } from "@/test/fake-api";
import scenarios from "@/test/fixtures/admin-scenarios.json" with { type: "json" };
import { jsonResponse, renderAppAt } from "@/test/render";

/** Réponses réelles de la console (moteur de marché du 03/11/2026, compte administrateur). */
const LIST = scenarios.list as AdminScenarioSummaryResponse[];
const KRACH = scenarios.krach as AdminScenarioResponse;
const ROUTE = "/api/v1/market/admin/market-scenarios";
const ADMIN = fakeAccount();

interface Sent {
  updates: ScenarioDefinitionSchemaInput[];
  creations: ScenarioDefinitionSchemaInput[];
  statuses: unknown[];
  queries: (string | null)[];
}

function openConsole(sent: Sent) {
  stubPlatform({
    ...sessionHandlers(ADMIN),
    [`GET ${ROUTE}`]: (_init, url) => {
      const query = url.searchParams.get("query");
      sent.queries.push(query);
      return jsonResponse(
        200,
        query === null ? LIST : LIST.filter((item) => item.code.includes("liquidite")),
      );
    },
    [`GET ${ROUTE}/krach`]: () => jsonResponse(200, KRACH),
    [`PUT ${ROUTE}/krach`]: (init) => {
      const definition = sentJson(init) as ScenarioDefinitionSchemaInput;
      sent.updates.push(definition);
      return jsonResponse(200, { ...KRACH, title: definition.title });
    },
    [`POST ${ROUTE}`]: (init) => {
      sent.creations.push(sentJson(init) as ScenarioDefinitionSchemaInput);
      return jsonResponse(409, scenarios.refused);
    },
    [`PATCH ${ROUTE}/krach/status`]: (init) => {
      sent.statuses.push(sentJson(init));
      return jsonResponse(200, { ...KRACH, isArchived: true });
    },
  });
  return renderAppAt("/admin/market-scenarios");
}

function nothingSent(): Sent {
  return { updates: [], creations: [], statuses: [], queries: [] };
}

describe("Administration des scénarios de marché (ADM-10)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("liste les scénarios avec leur objectif et leurs parties, et cherche sans accents", async () => {
    const user = userEvent.setup();
    const sent = nothingSent();
    await openConsole(sent);

    const table = await screen.findByRole("table", { name: "Scénarios de marché" });
    expect(within(table).getAllByRole("row")).toHaveLength(LIST.length + 1);
    const krach = within(table).getByRole("row", { name: /Le krach/ });
    expect(within(krach).getByText("Jouable")).toBeVisible();
    expect(within(krach).getByText(String(KRACH.runCount))).toBeVisible();

    await user.type(screen.getByRole("textbox", { name: "Chercher un scénario" }), "liquidite");
    await waitFor(() => {
      expect(sent.queries).toContain("liquidite");
    });
    await waitFor(() => {
      expect(within(table).getAllByRole("row")).toHaveLength(2);
    });
  });

  it("modifie un scénario depuis sa définition complète", async () => {
    const user = userEvent.setup();
    const sent = nothingSent();
    await openConsole(sent);

    await user.click(await screen.findByRole("button", { name: "Modifier Le krach" }));
    const dialog = await screen.findByRole("dialog", { name: "Modifier « Le krach »" });
    expect(within(dialog).getByRole("textbox", { name: /Code/ })).toBeDisabled();
    expect(within(dialog).getByRole("textbox", { name: /Ce qu'il fallait retenir/ })).toHaveValue(
      KRACH.definition.lesson,
    );
    const title = within(dialog).getByRole("textbox", { name: "Titre" });
    await user.clear(title);
    await user.type(title, "Le krach de 1987");
    await user.click(within(dialog).getByRole("button", { name: "Enregistrer le scénario" }));

    await waitFor(() => {
      expect(sent.updates).toHaveLength(1);
    });
    const [update] = sent.updates;
    expect(update?.title).toBe("Le krach de 1987");
    // Les pourcentages saisis repartent en fractions : -22 % pendant la semaine noire
    expect(update?.phases[1]?.moves.ACTIONS?.totalReturn).toBe(-0.22);
    expect(update?.allocation).toEqual({ ACTIONS: 0.6, OBLIGATIONS: 0.3, OR: 0.1 });
    expect(update?.objective).toEqual({ kind: "MAX_DRAWDOWN", threshold: 0.1 });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });

  it("un nouveau scénario part d'un existant ; un code pris est expliqué par le serveur", async () => {
    const user = userEvent.setup();
    const sent = nothingSent();
    await openConsole(sent);

    await user.click(await screen.findByRole("button", { name: "Nouveau scénario" }));
    const dialog = await screen.findByRole("dialog", { name: "Nouveau scénario" });
    await user.click(within(dialog).getByRole("button", { name: "Enregistrer le scénario" }));
    expect(
      await within(dialog).findByText("Lettres minuscules, chiffres et tirets : krach-de-1987."),
    ).toBeVisible();
    expect(sent.creations).toEqual([]);

    await user.type(within(dialog).getByRole("textbox", { name: /Code/ }), "krach");
    await user.type(within(dialog).getByRole("textbox", { name: "Titre" }), "Un autre krach");
    await user.click(within(dialog).getByRole("button", { name: "Enregistrer le scénario" }));

    expect(await within(dialog).findByText("Scénario refusé")).toBeVisible();
    expect(within(dialog).getByText(/déjà pris/)).toBeVisible();
    expect(sent.creations[0]?.code).toBe("krach");
  });

  it("montre le titre sans le code interne, et dit ce qu'archiver fait (EXT-242)", async () => {
    await openConsole(nothingSent());

    const table = await screen.findByRole("table", { name: "Scénarios de marché" });
    const krach = within(table).getByRole("row", { name: /Le krach/ });
    expect(within(krach).queryByText(KRACH.code, { exact: true })).not.toBeInTheDocument();
    expect(
      screen.getByText("Un scénario archivé n'est plus proposé aux joueurs ; ses parties restent."),
    ).toBeVisible();
  });

  it("archive un scénario", async () => {
    const user = userEvent.setup();
    const sent = nothingSent();
    await openConsole(sent);

    await user.click(await screen.findByRole("button", { name: "Archiver Le krach" }));

    await waitFor(() => {
      expect(sent.statuses).toEqual([{ isArchived: true }]);
    });
  });
});
