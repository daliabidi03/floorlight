import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { StrategyRulesSchemaInput } from "@/shared/lib/api/generated/market-engine";
import {
  fakeAccount,
  type FakeHandler,
  sentJson,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import { catalogueHandlers } from "@/test/fake-market";
import { FAKE_TEMPLATES, fakeJob, KO_RANGE } from "@/test/fake-strategies";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });

/** Le serveur vérifie les règles : il les décrit, ou refuse une période trop courte. */
const checkRules = vi.fn<FakeHandler>((init) => {
  const rules = sentJson(init) as StrategyRulesSchemaInput;
  const periods = [...rules.entry, ...rules.exit].flatMap((condition) => [
    condition.left.period,
    condition.right.period,
  ]);
  if (periods.some((period) => period !== null && period !== undefined && period < 2)) {
    return jsonResponse(200, {
      isValid: false,
      problem: "Moyenne mobile simple : période entre 2 et 250 séances.",
      rulesText: [],
    });
  }
  return jsonResponse(200, {
    isValid: true,
    problem: null,
    rulesText: [
      `Acheter quand ${String(rules.entry.length)} condition(s) sont remplies.`,
      ...(rules.stopLoss === null || rules.stopLoss === undefined
        ? []
        : [`Stop-loss : ${String(rules.stopLoss)}.`]),
    ],
  });
});

/** Les paramètres (période, capital) sont repliés à l'ouverture : un clic les montre. */
async function openParameters() {
  await userEvent.click(await screen.findByRole("button", { name: /^3 Paramètres du backtest/ }));
}

async function openBuilder(handlers: Record<string, FakeHandler> = {}) {
  const user = userEvent.setup();
  stubPlatform({
    ...sessionHandlers(TRADER),
    ...catalogueHandlers(),
    "GET /api/v1/market/strategy-templates": () => jsonResponse(200, FAKE_TEMPLATES),
    "GET /api/v1/market/instruments/KO/history-range": () => jsonResponse(200, KO_RANGE),
    "POST /api/v1/market/strategy-rules/check": checkRules,
    ...handlers,
  });
  await renderAppAt("/strategies");
  await openParameters();
  await screen.findByLabelText("Début");
  await user.click(screen.getByRole("button", { name: /^2 Stratégies/ }));
  await user.click(screen.getByRole("button", { name: "Construire une stratégie" }));
  const builder = await screen.findByRole("dialog", { name: "Construire une stratégie" });
  return { user, builder };
}

describe("constructeur de stratégie sans code (ANA-04)", () => {
  it("décrit les règles en français pendant la saisie, puis ajoute la stratégie", async () => {
    const start = vi.fn<FakeHandler>(() => jsonResponse(202, fakeJob()));
    const { user, builder } = await openBuilder({ "POST /api/v1/market/backtests": start });

    const entry = within(builder).getByRole("region", { name: "Acheter quand" });
    expect(within(entry).getByLabelText("Indicateur")).toHaveValue("PRICE");
    expect(within(entry).getByLabelText("Comparaison")).toHaveValue("CROSSES_ABOVE");
    await user.click(within(entry).getByRole("button", { name: "Ajouter une condition" }));
    await user.type(within(builder).getByLabelText("Stop-loss (%)"), "7,5");

    expect(
      await within(builder).findByText("Acheter quand 2 condition(s) sont remplies."),
    ).toBeInTheDocument();
    expect(await within(builder).findByText("Stop-loss : 0.075.")).toBeInTheDocument();
    await user.clear(within(builder).getByLabelText("Nom"));
    await user.type(within(builder).getByLabelText("Nom"), "Ma tendance");
    await waitFor(() => {
      expect(
        within(builder).getByRole("button", { name: "Ajouter à la comparaison" }),
      ).toBeEnabled();
    });
    await user.click(within(builder).getByRole("button", { name: "Ajouter à la comparaison" }));

    const chosen = screen.getByRole("list", { name: "Stratégies choisies" });
    expect(within(chosen).getByText("5. Ma tendance")).toBeInTheDocument();
    expect(
      within(chosen).getByText("Acheter quand 2 condition(s) sont remplies."),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Lancer le backtest" }));
    await waitFor(() => {
      expect(start).toHaveBeenCalled();
    });
    const body = sentJson(start.mock.calls.at(-1)?.[0]) as {
      strategies: { name?: string; rules?: StrategyRulesSchemaInput }[];
    };
    const built = body.strategies[4];
    expect(built?.name).toBe("Ma tendance");
    expect(built?.rules?.entry).toHaveLength(2);
    expect(built?.rules?.stopLoss).toBe("0.075");
    expect(built?.rules?.entry[0]).toEqual({
      left: { kind: "PRICE", period: null, width: null, value: null },
      comparison: "CROSSES_ABOVE",
      right: { kind: "SMA", period: 20, width: null, value: null },
    });
  });

  it("explique des règles refusées et n'ajoute pas la stratégie", async () => {
    const { user, builder } = await openBuilder();
    const entry = within(builder).getByRole("region", { name: "Acheter quand" });
    const comparedTo = within(entry).getAllByLabelText("Période (séances)")[0];
    expect(comparedTo).toBeDefined();
    if (comparedTo === undefined) {
      return;
    }

    await user.clear(comparedTo);
    await user.type(comparedTo, "1");

    expect(
      await within(builder).findByText("Moyenne mobile simple : période entre 2 et 250 séances."),
    ).toBeInTheDocument();
    expect(
      within(builder).getByRole("button", { name: "Ajouter à la comparaison" }),
    ).toBeDisabled();
  });

  it("refuse une protection qui n'est pas un pourcentage", async () => {
    const { user, builder } = await openBuilder();

    await user.type(within(builder).getByLabelText("Take-profit (%)"), "beaucoup");

    expect(within(builder).getByText("Un pourcentage en chiffres, ou rien.")).toBeInTheDocument();
    expect(
      within(builder).getByRole("button", { name: "Ajouter à la comparaison" }),
    ).toBeDisabled();
  });

  it("part d'une stratégie de la bibliothèque, puis se modifie après l'ajout", async () => {
    const { user, builder } = await openBuilder();

    await user.selectOptions(
      within(builder).getByLabelText("Partir d'une stratégie de la bibliothèque"),
      "rsi-reversal",
    );

    const entry = within(builder).getByRole("region", { name: "Acheter quand" });
    expect(within(entry).getByLabelText("Indicateur")).toHaveValue("RSI");
    expect(within(entry).getByLabelText("Valeur")).toHaveValue("30");
    expect(within(builder).getByLabelText("Nom")).toHaveValue(
      "RSI : survente et surachat (modifiée)",
    );
    await waitFor(() => {
      expect(
        within(builder).getByRole("button", { name: "Ajouter à la comparaison" }),
      ).toBeEnabled();
    });
    await user.click(within(builder).getByRole("button", { name: "Ajouter à la comparaison" }));

    await user.click(
      screen.getByRole("button", { name: "Modifier RSI : survente et surachat (modifiée)" }),
    );
    const editing = await screen.findByRole("dialog", { name: "Modifier la stratégie" });
    expect(within(editing).getByLabelText("Nom")).toHaveValue(
      "RSI : survente et surachat (modifiée)",
    );
    expect(
      within(within(editing).getByRole("region", { name: "Acheter quand" })).getByLabelText(
        "Indicateur",
      ),
    ).toHaveValue("RSI");
  });
});
