import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import type { ExecutionProvenanceResponse } from "@/shared/lib/api/generated/core-api";
import { fakePortfolio } from "@/test/fake-portfolios";

import { ExecutionProvenanceLine } from "./ExecutionProvenanceLine";

function renderLine(provenance: ExecutionProvenanceResponse) {
  return render(
    <MemoryRouter>
      <ExecutionProvenanceLine portfolio={fakePortfolio({ executionProvenance: provenance })} />
    </MemoryRouter>,
  );
}

describe("provenance des prix exécutés d'un portefeuille (ADR-107 D3, AUD-01)", () => {
  it("dit « provenance mixte » quand le portefeuille mêle le réel et un rejeu", () => {
    renderLine({ modes: ["REAL_DELAYED", "HISTORICAL_REPLAY"], unrecordedCount: 0, isMixed: true });

    expect(
      screen.getByText(/Provenance mixte : des exécutions en Réel différé et Rejeu historique/),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voir l'historique" })).toHaveAttribute(
      "href",
      "/transactions?portfolio=aaaaaaaa-0000-0000-0000-000000000001",
    );
  });

  it("dit le mode d'un portefeuille exécuté en réel seulement", () => {
    renderLine({ modes: ["REAL_DELAYED"], unrecordedCount: 0, isMixed: false });

    expect(screen.getByText(/Prix exécutés : Réel différé\./)).toBeInTheDocument();
    expect(screen.queryByText(/Provenance mixte/)).not.toBeInTheDocument();
  });

  it("compte les exécutions dont la source n'a pas été enregistrée, sans la deviner", () => {
    renderLine({ modes: ["REAL_DELAYED"], unrecordedCount: 12, isMixed: false });

    expect(
      screen.getByText(/12 exécutions n'ont pas de source enregistrée \(avant le 18\/11\/2026\)/),
    ).toBeInTheDocument();
  });

  it("ne dit rien d'un portefeuille sans exécution", () => {
    const { container } = renderLine({ modes: [], unrecordedCount: 0, isMixed: false });

    expect(container).toBeEmptyDOMElement();
  });
});
