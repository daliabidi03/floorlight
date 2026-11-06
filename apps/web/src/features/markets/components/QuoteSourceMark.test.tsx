import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { stubPlatform } from "@/test/fake-api";
import { renderWithQueryClient } from "@/test/render";

import { QuoteSourceMark } from "./QuoteSourceMark";

describe("Marque de l'origine d'un prix (règle d'or 6)", () => {
  beforeEach(() => {
    stubPlatform({});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("dans le bandeau, garde une place de taille fixe même sans marque", () => {
    const { container } = renderWithQueryClient(
      <QuoteSourceMark source="REAL_DELAYED" platformSource="REAL_DELAYED" isCompact />,
    );

    expect(container.firstElementChild).toHaveClass("size-5");
    expect(container.firstElementChild).toBeEmptyDOMElement();
  });

  it("dans le bandeau, la marque d'un repli apparaît dans cette même place", () => {
    const { container } = renderWithQueryClient(
      <QuoteSourceMark source="SIMULATED" platformSource="REAL_DELAYED" isCompact />,
    );

    expect(container.firstElementChild).toHaveClass("size-5");
    expect(screen.getByText("Simulé")).toHaveClass("sr-only");
  });

  it("le cours de la BCT est officiel, même quand la plateforme est en Réel différé", () => {
    renderWithQueryClient(
      <QuoteSourceMark source="REAL_DELAYED" provider="BCT" platformSource="REAL_DELAYED" />,
    );

    expect(screen.getByText("Statistique officielle")).toBeInTheDocument();
  });

  it("ailleurs, montre le badge complet seulement quand l'origine diffère", () => {
    renderWithQueryClient(<QuoteSourceMark source="SIMULATED" platformSource="REAL_DELAYED" />);
    expect(screen.getByText("Simulé")).not.toHaveClass("sr-only");
  });

  it("ailleurs, ne montre rien quand l'origine est celle de la plateforme", () => {
    const { container } = renderWithQueryClient(
      <QuoteSourceMark source="REAL_DELAYED" platformSource="REAL_DELAYED" />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
