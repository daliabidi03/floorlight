import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { stubPlatform } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/render";

import { ExplainCard } from "./ExplainCard";

const POINTS = (value: number) => `${(value * 100).toFixed(2)} pts`;

function renderCard(checkTop: string) {
  return renderWithQueryClient(
    <ExplainCard
      sentence="Le rendement des 5 dernières séances tire la prévision vers le haut."
      method="SHAP exact sur les arbres"
      outputLabel="Rendement prévu"
      outputGlossaryCode="log-return"
      baseValue={0.002}
      output={0.0098}
      formatOutput={POINTS}
      contributions={[
        { key: "r5", label: "Rendement 5 séances", valueText: "+1,80 %", contribution: 0.0081 },
        { key: "vol", label: "Volatilité", valueText: "1,10 %", contribution: -0.0003 },
      ]}
      globalImportance={[
        { key: "r5", label: "Rendement 5 séances", importance: 0.002 },
        { key: "vol", label: "Volatilité", importance: 0.004 },
      ]}
      checkWeights={[
        { key: "r5", label: "Rendement 5 séances", weight: checkTop === "r5" ? 0.01 : 0.001 },
        { key: "vol", label: "Volatilité", weight: checkTop === "vol" ? -0.02 : 0.0001 },
      ]}
    />,
  );
}

describe("ExplainCard (XAI-INT, XAI-VIS)", () => {
  // Les bulles « C'est quoi ? » lisent le glossaire central
  beforeEach(() => {
    stubPlatform({});
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("détaille cette prédiction : phrase, valeur de base, contributions signées en graphique et en tableau", () => {
    renderCard("r5");

    expect(screen.getByText(/tire la prévision vers le haut/)).toBeInTheDocument();
    expect(screen.getByText(/valeur de base/)).toHaveTextContent("0.20 pts");
    const bars = screen.getByRole("list", {
      name: "Contribution de chaque variable à cette prédiction",
    });
    // Toujours signée, positive comprise (EXT-241, partie D)
    expect(bars).toHaveTextContent("▲ +0.81 pts");
    expect(bars).toHaveTextContent("▼ -0.03 pts");
    expect(screen.getByRole("row", { name: /Volatilité 1,10 %/ })).toBeInTheDocument();
    expect(screen.getByText(/désigne la même variable principale que SHAP/)).toBeInTheDocument();
  });

  it("ne dessine aucune barre pour une contribution écrite 0,00", () => {
    renderWithQueryClient(
      <ExplainCard
        sentence="Aucune variable ne déplace la prévision."
        method="SHAP exact"
        outputLabel="Rendement prévu"
        outputGlossaryCode="log-return"
        baseValue={0.002}
        output={0.002}
        formatOutput={POINTS}
        contributions={[
          { key: "r1", label: "Rendement 1 séance", valueText: "+0,10 %", contribution: 0.00001 },
        ]}
        globalImportance={[]}
        checkWeights={[]}
      />,
    );

    const line = screen.getByRole("list", {
      name: "Contribution de chaque variable à cette prédiction",
    });
    expect(within(line).getByRole("listitem")).toHaveTextContent("0.00 pts");
    expect(line.querySelector("[style]")).toBeNull();
  });

  it("prévient quand LIME désigne une autre variable que SHAP", () => {
    renderCard("vol");

    expect(screen.getByText(/met plutôt en avant « Volatilité »/)).toBeInTheDocument();
  });

  it("bascule sur le modèle en général : importance moyenne, la plus forte d'abord", async () => {
    const user = userEvent.setup();
    renderCard("r5");

    await user.click(screen.getByRole("radio", { name: "Le modèle en général" }));

    const bars = screen.getByRole("list", {
      name: "Importance moyenne de chaque variable pour le modèle",
    });
    expect(bars.querySelectorAll("li")[0]).toHaveTextContent("Volatilité");
    expect(
      screen.getByText(/regarde surtout « Volatilité », puis « Rendement 5 séances »/),
    ).toBeInTheDocument();
  });

  it("dit qu'un modèle sans variables n'a pas d'importance à montrer", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(
      <ExplainCard
        sentence="Aucune variable ne déplace la prévision."
        method="Référence"
        outputLabel="Rendement prévu"
        outputGlossaryCode="log-return"
        baseValue={0.001}
        output={0.001}
        formatOutput={POINTS}
        contributions={[]}
        globalImportance={[{ key: "r5", label: "Rendement 5 séances", importance: 0 }]}
      />,
    );

    await user.click(screen.getByRole("radio", { name: "Le modèle en général" }));

    expect(screen.getByText(/n'a pas d'importance à montrer/)).toBeInTheDocument();
  });
});
